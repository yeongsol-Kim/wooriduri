package com.wooriduri.todo;

import com.wooriduri.account.UserDirectory;
import com.wooriduri.account.UserDirectory.UserView;
import com.wooriduri.account.dto.PersonRole;
import com.wooriduri.account.dto.UserSummary;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.couple.CoupleService;
import com.wooriduri.todo.dto.CreateTodoRequest;
import com.wooriduri.todo.dto.TodoKind;
import com.wooriduri.todo.dto.TodoResponse;
import com.wooriduri.todo.dto.UpdateTodoRequest;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 할 일(할 일 명세). 일정 캘린더는 todo 테이블이 아니라 이 서비스로 마감일을 읽는다(아키텍처 2장).
 *
 * <p>권한 모델(아키텍처 4장): 개인 할 일은 만든 사람만 보고 고친다(상대도 못 본다). 우리 할 일은 그 커플 두 사람이
 * 보고 고친다. 커플은 매 요청마다 DB의 현재 커플로 본다(ADR-0002).
 */
@Service
public class TodoService {

    static final int TITLE_MAX = 50;
    /** 사람마다 미완료 개인 할 일, 커플마다 미완료 우리 할 일의 최대 개수(할 일 정책 값). */
    static final int OPEN_LIMIT = 200;
    /** 캘린더 날짜칸 하나에 찍는 할 일 점의 최대 개수(할 일 AC-11-2). */
    static final int CALENDAR_DOTS_MAX = 3;

    /** 개수를 세고 만드는 동안 같은 사람(커플)의 만들기를 줄 세우는 잠금의 이름표(pg_advisory_xact_lock 첫 값). */
    private static final int LOCK_PERSONAL = 7001;
    private static final int LOCK_COUPLE = 7002;

    /**
     * 목록 순서(할 일 명세 "목록 정렬", AC-8): 미완료가 위, 완료가 아래. 미완료는 마감일이 빠른 순, 마감일이 없는 것은
     * 그 뒤에 만든 순. 완료는 최근에 완료한 순. 같으면 id 순으로 늘 같은 순서를 준다.
     */
    static final Comparator<Todo> ORDER = Comparator
            .comparing(Todo::isDone)
            .thenComparing((a, b) -> a.isDone() ? compareDone(a, b) : compareOpen(a, b));

    private final TodoRepository todos;
    private final CoupleService coupleService;
    private final UserDirectory userDirectory;
    private final EntityManager entityManager;
    private final Clock clock;

    TodoService(TodoRepository todos, CoupleService coupleService, UserDirectory userDirectory,
            EntityManager entityManager, Clock clock) {
        this.todos = todos;
        this.coupleService = coupleService;
        this.userDirectory = userDirectory;
        this.entityManager = entityManager;
        this.clock = clock;
    }

    /** 할 일 AC-1, 2, 8, 9, 14. 내 개인 할 일과 현재 커플의 우리 할 일. */
    @Transactional(readOnly = true)
    public List<TodoResponse> list(long userId) {
        Viewer viewer = viewer(userId);
        List<Todo> found = new ArrayList<>(todos.findPersonal(userId));
        if (viewer.coupleId() != null) {
            found.addAll(todos.findCouple(viewer.coupleId()));
        }
        found.sort(ORDER);
        return found.stream().map(todo -> toResponse(todo, viewer)).toList();
    }

    /** 할 일 AC-1~4, 13. 우리 할 일은 커플만(409 COUPLE_REQUIRED). 미완료가 200개면 409 TODO_LIMIT_EXCEEDED. */
    @Transactional
    public TodoResponse create(long userId, CreateTodoRequest request) {
        List<FieldError> errors = new ArrayList<>();
        String title = checkTitle(request.title(), errors);
        if (request.kind() == null) {
            errors.add(new FieldError("kind", "PERSONAL 또는 COUPLE이어야 합니다"));
        }
        if (!errors.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "입력 규칙에 맞지 않습니다", errors);
        }

        Viewer viewer = viewer(userId);
        Long coupleId = null;
        long open;
        if (request.kind() == TodoKind.COUPLE) {
            if (viewer.coupleId() == null) {
                throw new ApiException(ErrorCode.COUPLE_REQUIRED, "커플 연결이 필요합니다");
            }
            coupleId = viewer.coupleId();
            lock(LOCK_COUPLE, coupleId);
            open = todos.countOpenCouple(coupleId);
        } else {
            lock(LOCK_PERSONAL, userId);
            open = todos.countOpenPersonal(userId);
        }
        if (open >= OPEN_LIMIT) {
            throw new ApiException(ErrorCode.TODO_LIMIT_EXCEEDED, "완료하지 않은 할 일은 " + OPEN_LIMIT + "개까지 만들 수 있습니다");
        }

        Todo todo = todos.saveAndFlush(
                new Todo(request.kind(), userId, coupleId, title, request.dueDate(), clock.instant()));
        return toResponse(todo, viewer);
    }

    /** 할 일 AC-9, 10. 상대의 개인 할 일과 지금 커플이 아닌 우리 할 일은 403, 없는 할 일은 404. */
    @Transactional
    public TodoResponse update(long userId, long todoId, UpdateTodoRequest request) {
        Viewer viewer = viewer(userId);
        Todo todo = editable(viewer, todoId);
        List<FieldError> errors = new ArrayList<>();
        String title = checkTitle(request.title(), errors);
        if (!errors.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "입력 규칙에 맞지 않습니다", errors);
        }
        todo.change(title, request.dueDate());
        todos.flush();
        return toResponse(todo, viewer);
    }

    /** 할 일 AC-9, 10. */
    @Transactional
    public void delete(long userId, long todoId) {
        Todo todo = editable(viewer(userId), todoId);
        todos.delete(todo);
    }

    /** 할 일 AC-5~7. 이미 완료여도 성공하고 처음 완료한 사람과 시각이 그대로다. */
    @Transactional
    public TodoResponse complete(long userId, long todoId) {
        Viewer viewer = viewer(userId);
        Todo todo = editable(viewer, todoId);
        todo.complete(userId, clock.instant());
        todos.flush();
        return toResponse(todo, viewer);
    }

    /** 할 일 AC-5. 이미 미완료여도 성공한다. 개수 제한(AC-13)은 만들 때만 본다(계약에 409가 없다). */
    @Transactional
    public TodoResponse uncomplete(long userId, long todoId) {
        Viewer viewer = viewer(userId);
        Todo todo = editable(viewer, todoId);
        todo.uncomplete();
        todos.flush();
        return toResponse(todo, viewer);
    }

    /**
     * 캘린더 할 일 점(할 일 AC-11, 11-1, 11-2). 기간 안에 마감인 완료하지 않은 할 일을 날짜별로 하나에 점 하나씩:
     * coupleId가 있으면 그 커플의 우리 할 일 먼저, 그다음 그 사람의 개인 할 일. 합쳐 {@value #CALENDAR_DOTS_MAX}개까지.
     * 상대의 개인 할 일은 넣지 않는다. 점이 없는 날은 맵에 없다.
     */
    @Transactional(readOnly = true)
    public Map<LocalDate, List<TodoKind>> openTodoDots(long userId, Long coupleId, LocalDate firstDay, LocalDate lastDay) {
        Map<LocalDate, List<TodoKind>> dots = new HashMap<>();
        if (coupleId != null) {
            todos.findOpenCoupleDueDates(coupleId, firstDay, lastDay).forEach(date -> addDot(dots, date, TodoKind.COUPLE));
        }
        todos.findOpenPersonalDueDates(userId, firstDay, lastDay).forEach(date -> addDot(dots, date, TodoKind.PERSONAL));
        return dots;
    }

    private static void addDot(Map<LocalDate, List<TodoKind>> dots, LocalDate date, TodoKind kind) {
        List<TodoKind> day = dots.computeIfAbsent(date, ignored -> new ArrayList<>());
        if (day.size() < CALENDAR_DOTS_MAX) {
            day.add(kind);
        }
    }

    private Todo editable(Viewer viewer, long todoId) {
        Todo todo = todos.findByIdForUpdate(todoId).orElseThrow(ApiException::notFound);
        if (!viewer.canEdit(todo)) {
            throw ApiException.forbidden();
        }
        return todo;
    }

    private static String checkTitle(String raw, List<FieldError> errors) {
        String title = raw == null ? "" : raw.strip();
        if (title.isEmpty() || title.codePointCount(0, title.length()) > TITLE_MAX) {
            errors.add(new FieldError("title", "앞뒤 공백을 뺀 1~" + TITLE_MAX + "자여야 합니다"));
        }
        return title;
    }

    /** 이 트랜잭션이 끝날 때까지 같은 사람(커플)의 할 일 만들기를 줄 세운다. 개수 제한을 동시에 넘지 않게 한다. */
    private void lock(int space, long id) {
        entityManager.createNativeQuery("select 1 from (select pg_advisory_xact_lock(:space, :key)) as locked")
                .setParameter("space", space)
                .setParameter("key", Long.hashCode(id))
                .getSingleResult();
    }

    private Viewer viewer(long userId) {
        return coupleService.findCurrentMembers(userId)
                .map(members -> new Viewer(members.me(), members.partner(), members.coupleId()))
                .orElseGet(() -> {
                    UserView me = userDirectory.get(userId);
                    // 커플이 아니면 일정과 같이 초대한 사람 역할로 둔다
                    return new Viewer(new UserSummary(me.id(), me.nickname(), me.tag(), PersonRole.INVITER), null, null);
                });
    }

    private static TodoResponse toResponse(Todo todo, Viewer viewer) {
        return new TodoResponse(
                todo.getId(),
                todo.getKind(),
                todo.getTitle(),
                todo.getDueDate(),
                viewer.person(todo.getOwnerId()),
                todo.getDoneAt(),
                todo.getDoneById() == null ? null : viewer.person(todo.getDoneById()),
                todo.getCreatedAt());
    }

    private static int compareOpen(Todo a, Todo b) {
        return Comparator.comparing(Todo::getDueDate, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(Todo::getCreatedAt)
                .thenComparing(Todo::getId)
                .compare(a, b);
    }

    private static int compareDone(Todo a, Todo b) {
        return Comparator.comparing(Todo::getDoneAt, Comparator.reverseOrder())
                .thenComparing(Todo::getId, Comparator.reverseOrder())
                .compare(a, b);
    }

    /** 할 일을 보는 사람과 그 사람의 현재 커플. */
    private record Viewer(UserSummary me, UserSummary partner, Long coupleId) {

        boolean canEdit(Todo todo) {
            if (todo.isCouple()) {
                return coupleId != null && coupleId.equals(todo.getCoupleId());
            }
            return me.id().equals(todo.getOwnerId());
        }

        /** 보이는 할 일에 나오는 사람(만든 사람, 완료한 사람)은 나 아니면 현재 상대다. */
        UserSummary person(long userId) {
            if (me.id() == userId) {
                return me;
            }
            if (partner != null && partner.id() == userId) {
                return partner;
            }
            throw new IllegalStateException("보이는 할 일에 나와 상대가 아닌 사람이 있다: " + userId);
        }
    }
}
