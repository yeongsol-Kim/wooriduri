package com.wooriduri.todo;

import static com.wooriduri.support.TodoFixture.ids;
import static com.wooriduri.support.TodoFixture.todo;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.TodoFixture;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 할 일 만들기(할 일 AC-1~4, 13). 지금은 2026년 12월 14일 월요일 정오(서울)다. */
class TodoCreateTest extends IntegrationTest {

    private CoupleFixture couples;
    private TodoFixture todos;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpCouple() {
        couples = new CoupleFixture(api, jdbc);
        todos = new TodoFixture(api);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    /** 이 테스트의 두 사람이 만든 할 일 수. 테스트끼리 DB를 비우지 않으므로 두 사람 것만 센다. */
    private int rows() {
        return jdbc.queryForObject("SELECT count(*) FROM todo WHERE owner_id IN (?, ?)",
                Integer.class, minji.id(), junho.id());
    }

    private static void assertTitleRejected(Response response, String what) {
        assertThat(response.status()).as(what).isEqualTo(400);
        assertThat(response.text("code")).as(what).isEqualTo("VALIDATION_FAILED");
        assertThat(response.node("fieldErrors").get(0).get("field").asString()).as(what).isEqualTo("title");
    }

    @Test
    @DisplayName("[todo AC-1] 민지가 마감일 12월 20일로 만든 개인 할 일은 민지의 목록에 보이고 준호에게는 보이지 않는다")
    void personalTodoIsMineOnly() {
        Response created = todos.create(minji, todo("PERSONAL", "준호 생일 선물 사기", "2026-12-20"));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("kind")).isEqualTo("PERSONAL");
        assertThat(created.text("title")).isEqualTo("준호 생일 선물 사기");
        assertThat(created.text("dueDate")).isEqualTo("2026-12-20");
        assertThat(created.node("owner", "id").asLong()).isEqualTo(minji.id());
        assertThat(created.node("owner", "nickname").asString()).isEqualTo("민지");
        assertThat(created.node("doneAt").isNull()).as("처음에는 미완료").isTrue();
        assertThat(created.node("doneBy").isNull()).isTrue();
        assertThat(created.text("createdAt")).isEqualTo("2026-12-14T03:00:00Z");

        long id = created.node("id").asLong();
        assertThat(ids(todos.listOk(minji))).containsExactly(id);
        assertThat(ids(todos.listOk(junho))).isEmpty();
    }

    @Test
    @DisplayName("[todo AC-2] 민지가 만든 우리 할 일은 두 사람의 목록에 모두 보인다")
    void coupleTodoIsShared() {
        Response created = todos.create(minji, todo("COUPLE", "여행 숙소 예약", null));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("kind")).isEqualTo("COUPLE");
        assertThat(created.node("dueDate").isNull()).as("마감일 없음").isTrue();
        long id = created.node("id").asLong();
        assertThat(ids(todos.listOk(minji))).containsExactly(id);
        assertThat(ids(todos.listOk(junho))).containsExactly(id);
        assertThat(TodoFixture.find(todos.listOk(junho), id).get("owner").get("id").asLong()).isEqualTo(minji.id());
    }

    @Test
    @DisplayName("[todo AC-3] 제목이 비었거나 공백뿐이거나 51자면 제목 규칙 에러가 나고 저장되지 않는다")
    void invalidTitleRejected() {
        assertTitleRejected(todos.create(minji, todo("PERSONAL", "", null)), "빈 제목");
        assertTitleRejected(todos.create(minji, todo("PERSONAL", "   ", null)), "공백뿐인 제목");
        assertTitleRejected(todos.create(minji, todo("PERSONAL", "가".repeat(51), null)), "51자 제목");
        Map<String, Object> noTitle = todo("PERSONAL", null, null);
        noTitle.remove("title");
        assertTitleRejected(todos.create(minji, noTitle), "제목 없음");

        assertThat(rows()).isZero();
    }

    @Test
    @DisplayName("[todo AC-3] 앞뒤 공백을 뺀 50자 제목은 저장되고, 공백은 빼고 저장한다")
    void fiftyCharactersAccepted() {
        Response created = todos.create(minji, todo("PERSONAL", "  " + "가".repeat(50) + "  ", null));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("title")).isEqualTo("가".repeat(50));
    }

    @Test
    @DisplayName("[todo AC-3] 종류가 없으면 저장되지 않는다")
    void kindRequired() {
        Map<String, Object> body = todo(null, "운동화 빨기", null);
        body.remove("kind");

        Response response = todos.create(minji, body);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(rows()).isZero();
    }

    @Test
    @DisplayName("[todo AC-4] 커플이 아니어도 개인 할 일은 저장되고, 우리 할 일은 커플 연결이 필요하다는 에러가 난다")
    void soloCanMakePersonalOnly() {
        Guest sujin = couples.guest("수진");

        assertThat(todos.create(sujin, todo("PERSONAL", "운동화 빨기", null)).status()).isEqualTo(201);

        Response couple = todos.create(sujin, todo("COUPLE", "여행 숙소 예약", null));
        assertThat(couple.status()).isEqualTo(409);
        assertThat(couple.text("code")).isEqualTo("COUPLE_REQUIRED");
        assertThat(ids(todos.listOk(sujin))).hasSize(1);
    }

    @Test
    @DisplayName("[todo AC-13] 미완료 개인 할 일이 200개면 하나 더 만들 때 개수 제한 에러가 나고 저장되지 않는다")
    void personalLimit() {
        insertPersonal(minji, 200, false);

        Response response = todos.create(minji, todo("PERSONAL", "201번째", null));

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("TODO_LIMIT_EXCEEDED");
        assertThat(rows()).isEqualTo(200);
        assertThat(todos.create(minji, todo("COUPLE", "우리 할 일은 따로 센다", null)).status())
                .as("우리 할 일은 커플마다 따로 센다").isEqualTo(201);
        assertThat(todos.create(junho, todo("PERSONAL", "준호는 따로 센다", null)).status())
                .as("개인 할 일은 사람마다 센다").isEqualTo(201);
    }

    @Test
    @DisplayName("[todo AC-13] 완료한 할 일은 개수에 넣지 않는다")
    void completedNotCounted() {
        insertPersonal(minji, 199, false);
        insertPersonal(minji, 5, true);

        assertThat(todos.create(minji, todo("PERSONAL", "200번째 미완료", null)).status()).isEqualTo(201);
        assertThat(todos.create(minji, todo("PERSONAL", "201번째 미완료", null)).status()).isEqualTo(409);
    }

    @Test
    @DisplayName("[todo AC-13] 커플마다 미완료 우리 할 일이 200개면 둘 중 누가 만들어도 개수 제한 에러가 난다")
    void coupleLimit() {
        for (int i = 0; i < 100; i++) {
            todos.created(minji, "COUPLE", "민지 " + i, null);
            todos.created(junho, "COUPLE", "준호 " + i, null);
        }

        Response response = todos.create(junho, todo("COUPLE", "201번째", null));

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("TODO_LIMIT_EXCEEDED");
        assertThat(todos.create(minji, todo("PERSONAL", "개인 할 일은 따로 센다", null)).status()).isEqualTo(201);
    }

    /** 개수 제한 준비용으로 개인 할 일을 DB에 바로 넣는다. */
    private void insertPersonal(Guest owner, int count, boolean done) {
        Timestamp now = Timestamp.from(clock.instant());
        List<Object[]> rows = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            rows.add(new Object[] {owner.id(), "할 일 " + i, now, done ? now : null, done ? owner.id() : null});
        }
        jdbc.batchUpdate("INSERT INTO todo (kind, owner_id, title, created_at, done_at, done_by_id) "
                + "VALUES ('PERSONAL', ?, ?, ?, ?, ?)", rows);
    }
}
