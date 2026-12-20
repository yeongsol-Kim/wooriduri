package com.wooriduri.todo;

import static com.wooriduri.support.TodoFixture.ids;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.account.IdleGuestCleanup;
import com.wooriduri.couple.CoupleArchiveCleanup;
import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.TodoFixture;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** 커플 해제, 다시 연결, 탈퇴, 정리 작업에서 할 일(할 일 AC-14, 계정 AC-19~21, 27, 28, 데이터 소유 표). */
class TodoRetentionTest extends IntegrationTest {

    @Autowired
    private CoupleArchiveCleanup archiveCleanup;

    @Autowired
    private IdleGuestCleanup idleGuestCleanup;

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

    private boolean exists(long todoId) {
        return jdbc.queryForObject("SELECT count(*) FROM todo WHERE id = ?", Integer.class, todoId) == 1;
    }

    private static void assertForbidden(Response response, String what) {
        assertThat(response.status()).as(what).isEqualTo(403);
        assertThat(response.text("code")).as(what).isEqualTo("FORBIDDEN");
    }

    @Test
    @DisplayName("[todo AC-14] 커플을 해제하면 민지의 개인 할 일은 그대로 있고, 우리 할 일은 보이지 않지만 보관된다")
    void afterDissolve() {
        long mine = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");
        long ours = todos.created(junho, "COUPLE", "여행 숙소 예약", "2026-12-24");

        assertThat(api.delete("/couple", junho.token()).status()).isEqualTo(204);

        assertThat(ids(todos.listOk(minji))).containsExactly(mine);
        assertThat(ids(todos.listOk(junho))).isEmpty();
        assertThat(exists(ours)).as("우리 할 일은 30일 보관").isTrue();
    }

    @Test
    @DisplayName("[todo AC-14] 해제 뒤 예전 우리 할 일을 고치거나 완료하거나 지우면 403이다")
    void afterDissolveCoupleTodoIsForbidden() {
        long ours = todos.created(minji, "COUPLE", "여행 숙소 예약", null);
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        assertForbidden(todos.update(minji, ours, "바꿈", null), "내가 만든 예전 우리 할 일 수정");
        assertForbidden(todos.complete(junho, ours), "상대가 만든 예전 우리 할 일 완료");
        assertForbidden(todos.uncomplete(minji, ours), "완료 취소");
        assertForbidden(todos.delete(minji, ours), "삭제");
        assertThat(exists(ours)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-20] 해제한 지 30일이 안 돼 같은 두 사람이 다시 연결하면 우리 할 일이 그대로 돌아온다")
    void reconnectRestoresCoupleTodos() {
        long ours = todos.created(junho, "COUPLE", "여행 숙소 예약", "2026-12-24");
        todos.complete(minji, ours);
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        couples.couple(junho, minji);

        Response list = todos.listOk(minji);
        assertThat(ids(list)).containsExactly(ours);
        assertThat(TodoFixture.find(list, ours).get("doneBy").get("id").asLong()).isEqualTo(minji.id());
    }

    @Test
    @DisplayName("[account-couple AC-21] 해제한 지 30일이 지나면 정리 작업이 우리 할 일을 지우고 개인 할 일은 남긴다")
    void archiveCleanupDeletesCoupleTodos() {
        long mine = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", null);
        long ours = todos.created(junho, "COUPLE", "여행 숙소 예약", null);
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        clock.advance(Duration.ofDays(30).minusSeconds(1));
        archiveCleanup.run();
        assertThat(exists(ours)).as("30일이 안 됐으면 보관").isTrue();

        clock.advance(Duration.ofSeconds(2));
        archiveCleanup.run();
        assertThat(exists(ours)).as("30일이 지나면 삭제").isFalse();
        assertThat(exists(mine)).as("개인 할 일은 남는다").isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-27] 탈퇴하면 개인 할 일과 내가 만든 우리 할 일은 즉시 지워지고, 상대가 만든 우리 할 일은 30일 보관한다")
    void withdrawalDeletesOwnTodos() {
        long minjiPersonal = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", null);
        long minjiCouple = todos.created(minji, "COUPLE", "케이크 예약", null);
        long junhoPersonal = todos.created(junho, "PERSONAL", "민지 선물 사기", null);
        long junhoCouple = todos.created(junho, "COUPLE", "여행 숙소 예약", null);
        todos.complete(minji, junhoCouple);

        assertThat(api.delete("/me", minji.token()).status()).isEqualTo(204);

        assertThat(exists(minjiPersonal)).as("민지 개인 할 일").isFalse();
        assertThat(exists(minjiCouple)).as("민지가 만든 우리 할 일").isFalse();
        assertThat(exists(junhoCouple)).as("준호가 만든 우리 할 일은 보관").isTrue();
        assertThat(ids(todos.listOk(junho))).as("준호에게는 개인 할 일만 보인다").containsExactly(junhoPersonal);

        clock.advance(Duration.ofDays(30).plusSeconds(1));
        archiveCleanup.run();

        assertThat(exists(junhoCouple)).as("30일 뒤 정리").isFalse();
        assertThat(exists(junhoPersonal)).as("준호 개인 할 일은 남는다").isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-28] 정리 작업이 방치 게스트를 지우면 그 게스트의 할 일도 지워진다")
    void idleGuestCleanupDeletesTodos() {
        Guest idle = couples.guest("방치");
        long id = todos.created(idle, "PERSONAL", "운동화 빨기", null);

        clock.advance(Duration.ofDays(7).plusSeconds(1));
        idleGuestCleanup.run();

        assertThat(exists(id)).isFalse();
    }
}
