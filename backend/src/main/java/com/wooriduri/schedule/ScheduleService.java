package com.wooriduri.schedule;

import com.wooriduri.account.UserDirectory;
import com.wooriduri.account.UserDirectory.UserView;
import com.wooriduri.account.dto.PersonRole;
import com.wooriduri.account.dto.UserSummary;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.Timezones;
import com.wooriduri.couple.CoupleMembers;
import com.wooriduri.couple.CoupleService;
import com.wooriduri.schedule.dto.CalendarMonth;
import com.wooriduri.schedule.dto.ScheduleInput;
import com.wooriduri.schedule.dto.ScheduleKind;
import com.wooriduri.schedule.dto.ScheduleResponse;
import com.wooriduri.schedule.dto.ScheduleVisibility;
import com.wooriduri.schedule.dto.UpdateScheduleRequest;
import com.wooriduri.todo.TodoService;
import com.wooriduri.todo.dto.TodoKind;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 일정 공유(일정 명세). 만날 시간 찾기 등 다른 기능은 schedule 테이블이 아니라 이 서비스로 일정을 읽는다(아키텍처 2장).
 */
@Service
public class ScheduleService {

    private static final Pattern MONTH = Pattern.compile("^\\d{4}-(0[1-9]|1[0-2])$");

    /** 끝 미정 일정의 계산상 길이(일정 정책 값). 만날 시간 찾기에서만 쓴다. */
    static final Duration OPEN_END_LENGTH = Duration.ofHours(4);

    private final ScheduleRepository schedules;
    private final CoupleService coupleService;
    private final UserDirectory userDirectory;
    private final TodoService todoService;
    private final Clock clock;

    ScheduleService(ScheduleRepository schedules, CoupleService coupleService, UserDirectory userDirectory,
            TodoService todoService, Clock clock) {
        this.schedules = schedules;
        this.coupleService = coupleService;
        this.userDirectory = userDirectory;
        this.todoService = todoService;
        this.clock = clock;
    }

    /** 상대의 나만 보기 일정에서 제목 자리에 넣는 값(일정 AC-23). 예전 앱도 그대로 보여 주게 서버가 넣는다. */
    static final String HIDDEN_TITLE = "비공개 일정";

    /**
     * 일정 AC-1~6, 21, 22, 26~28. 우리 일정은 커플만 만든다(409 COUPLE_REQUIRED).
     * 공개 범위를 빼면 같이 보기, 바쁘지 않음을 빼면 바쁜 일정이다.
     */
    @Transactional
    public ScheduleResponse create(long userId, ScheduleInput input) {
        if (input.kind() == null) {
            throw ApiException.invalidField("kind", "PERSONAL 또는 COUPLE이어야 합니다");
        }
        ScheduleValues values = ScheduleRules.check(input);
        ScheduleVisibility visibility = input.visibility() == null ? ScheduleVisibility.SHARED : input.visibility();
        ScheduleRules.checkVisibility(input.kind(), visibility);
        Viewer viewer = viewer(userId);
        Long coupleId = null;
        if (input.kind() == ScheduleKind.COUPLE) {
            if (viewer.coupleId() == null) {
                throw new ApiException(ErrorCode.COUPLE_REQUIRED, "커플 연결이 필요합니다");
            }
            coupleId = viewer.coupleId();
        }
        Schedule schedule = schedules.saveAndFlush(
                new Schedule(input.kind(), visibility, Boolean.TRUE.equals(input.notBusy()), userId, coupleId, values,
                        clock.instant()));
        return toResponse(schedule, viewer);
    }

    /** 일정 AC-10, 19, 20, 23. 볼 수 없는 일정은 403, 없는 일정은 404. 상대의 나만 보기 일정은 시간만 준다. */
    @Transactional(readOnly = true)
    public ScheduleResponse get(long userId, long scheduleId) {
        Schedule schedule = schedules.findById(scheduleId).orElseThrow(ApiException::notFound);
        Viewer viewer = viewer(userId);
        if (!viewer.canSee(schedule)) {
            throw ApiException.forbidden();
        }
        return toResponse(schedule, viewer);
    }

    /**
     * 일정 AC-14, 16~18, 25, 26, 31. 상대의 일정은 403, 그 사이 누가 고쳤으면 409 SCHEDULE_CONFLICT.
     * 공개 범위와 바쁘지 않음을 빼면 원래 값을 그대로 둔다.
     */
    @Transactional
    public ScheduleResponse update(long userId, long scheduleId, UpdateScheduleRequest request) {
        Viewer viewer = viewer(userId);
        Schedule schedule = schedules.findByIdForUpdate(scheduleId).orElseThrow(ApiException::notFound);
        if (!viewer.canEdit(schedule)) {
            throw ApiException.forbidden();
        }
        ScheduleValues values = ScheduleRules.check(request);
        if (request.visibility() != null) {
            ScheduleRules.checkVisibility(schedule.getKind(), request.visibility());
        }
        if (request.version() == null) {
            throw ApiException.invalidField("version", "불러올 때 받은 version이 필요합니다");
        }
        if (request.version() != schedule.getVersion()) {
            throw new ApiException(ErrorCode.SCHEDULE_CONFLICT, "그 사이 일정이 바뀌었습니다. 다시 불러와 주세요");
        }
        schedule.change(values);
        if (request.visibility() != null) {
            schedule.changeVisibility(request.visibility());
        }
        if (request.notBusy() != null) {
            schedule.changeNotBusy(request.notBusy());
        }
        schedules.flush();
        return toResponse(schedule, viewer);
    }

    /** 일정 AC-15~17. 상대의 일정은 403. */
    @Transactional
    public void delete(long userId, long scheduleId) {
        Viewer viewer = viewer(userId);
        Schedule schedule = schedules.findByIdForUpdate(scheduleId).orElseThrow(ApiException::notFound);
        if (!viewer.canEdit(schedule)) {
            throw ApiException.forbidden();
        }
        schedules.delete(schedule);
    }

    /**
     * 일정 AC-7~13, 19. 보는 사람의 기기 시간대로 그달 1일 0시부터 말일 24시까지에 걸친 일정과 날짜칸.
     * 현재 커플이 아니면 내 일정만 나온다.
     */
    @Transactional(readOnly = true)
    public CalendarMonth calendar(long userId, String month, String timezone) {
        if (month == null || !MONTH.matcher(month).matches()) {
            throw ApiException.invalidField("month", "YYYY-MM 형식의 있는 달이어야 합니다 (예: 2026-12)");
        }
        YearMonth yearMonth = YearMonth.parse(month);
        ZoneId zone = ZoneId.of(Timezones.require("timezone", timezone));
        Viewer viewer = viewer(userId);

        LocalDate firstDay = yearMonth.atDay(1);
        LocalDate lastDay = yearMonth.atEndOfMonth();
        Instant from = firstDay.atStartOfDay(zone).toInstant();
        Instant to = yearMonth.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();

        List<Schedule> found = new ArrayList<>(
                schedules.findPersonalInRange(viewer.personalOwners(), firstDay, lastDay, from, to));
        if (viewer.coupleId() != null) {
            found.addAll(schedules.findCoupleInRange(viewer.coupleId(), firstDay, lastDay, from, to));
        }
        found.sort(CalendarDays.ORDER);
        // 할 일은 점만 낸다. 날짜칸 색과 그날 일정 목록에는 영향이 없다(할 일 AC-11, 11-1, 11-2)
        Map<LocalDate, List<TodoKind>> todoDots =
                todoService.openTodoDots(viewer.me().id(), viewer.coupleId(), firstDay, lastDay);

        return new CalendarMonth(
                month,
                timezone,
                found.stream().map(schedule -> toResponse(schedule, viewer)).toList(),
                CalendarDays.of(yearMonth, found, zone, schedule -> viewer.owner(schedule).role(), todoDots));
    }

    /**
     * 만날 시간 찾기용 바쁜 시간(만날 시간 찾기 계산 규칙 2). 현재 커플 두 사람의 개인 일정과 우리 일정 중 [from, to)에 걸친 것.
     * 바쁘지 않음 일정은 뺀다(일정 AC-29, 30).
     * 끝 미정 일정은 시작부터 4시간, 종일 일정은 zone 기준 그 날짜들의 0시부터 24시까지다. 커플이 아니면 409(COUPLE_REQUIRED).
     * 구간은 합치거나 자르지 않고 일정마다 하나씩 준다.
     */
    @Transactional(readOnly = true)
    public List<BusyTime> coupleBusyTimes(long userId, Instant from, Instant to, ZoneId zone) {
        CoupleMembers members = coupleService.findCurrentMembers(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.COUPLE_REQUIRED, "커플 연결이 필요합니다"));
        // 끝 미정 일정은 시작 시각으로 찾으므로, from보다 4시간 앞에 시작해서 from까지 이어지는 것도 찾는다
        Instant searchFrom = from.minus(OPEN_END_LENGTH);
        LocalDate firstDay = searchFrom.atZone(zone).toLocalDate();
        LocalDate lastDay = to.atZone(zone).toLocalDate();

        List<Schedule> found = new ArrayList<>(schedules.findPersonalInRange(
                List.of(members.me().id(), members.partner().id()), firstDay, lastDay, searchFrom, to));
        found.addAll(schedules.findCoupleInRange(members.coupleId(), firstDay, lastDay, searchFrom, to));

        List<BusyTime> busy = new ArrayList<>();
        for (Schedule schedule : found) {
            if (schedule.isNotBusy()) {
                continue;
            }
            BusyTime time = busyTime(schedule, zone);
            if (time.start().isBefore(to) && time.end().isAfter(from)) {
                busy.add(time);
            }
        }
        return busy;
    }

    private static BusyTime busyTime(Schedule schedule, ZoneId zone) {
        if (schedule.isAllDay()) {
            return new BusyTime(schedule.getStartDate().atStartOfDay(zone).toInstant(),
                    schedule.getEndDate().plusDays(1).atStartOfDay(zone).toInstant());
        }
        Instant end = schedule.getEndAt() != null ? schedule.getEndAt() : schedule.getStartAt().plus(OPEN_END_LENGTH);
        return new BusyTime(schedule.getStartAt(), end);
    }

    private Viewer viewer(long userId) {
        return coupleService.findCurrentMembers(userId)
                .map(members -> new Viewer(members.me(), members.partner(), members.coupleId()))
                .orElseGet(() -> {
                    UserView me = userDirectory.get(userId);
                    // 커플이 아니면 자기 일정을 초대한 사람 색(주황)으로 칠한다(일정 명세 "캘린더 화면")
                    return new Viewer(new UserSummary(me.id(), me.nickname(), me.tag(), PersonRole.INVITER), null, null);
                });
    }

    /**
     * 일정 응답. 상대의 나만 보기 일정이면 제목·장소·메모를 보내지 않고 시간만 준다(일정 AC-23).
     * 캘린더 날짜칸과 만날 시간 찾기는 이 응답이 아니라 일정 자체로 계산하므로 그대로다(AC-23, 24).
     */
    private static ScheduleResponse toResponse(Schedule schedule, Viewer viewer) {
        boolean hidden = schedule.isPrivate() && !viewer.isOwner(schedule);
        return new ScheduleResponse(
                hidden ? HIDDEN_TITLE : schedule.getTitle(),
                schedule.isAllDay(),
                schedule.getStartAt(),
                schedule.getEndAt(),
                schedule.getStartDate(),
                schedule.getEndDate(),
                hidden ? null : schedule.getLocation(),
                hidden ? null : schedule.getMemo(),
                schedule.getId(),
                schedule.getKind(),
                schedule.getVisibility(),
                schedule.isNotBusy(),
                viewer.owner(schedule),
                viewer.canEdit(schedule),
                schedule.getVersion());
    }
}
