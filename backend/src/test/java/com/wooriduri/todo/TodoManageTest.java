package com.wooriduri.todo;

import static com.wooriduri.support.TodoFixture.find;
import static com.wooriduri.support.TodoFixture.ids;
import static com.wooriduri.support.TodoFixture.titles;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.TodoFixture;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** 할 일 완료, 정렬, 수정, 삭제, 권한(할 일 AC-5~10). 지금은 2026년 12월 14일 월요일 정오(서울)다. */
class TodoManageTest extends IntegrationTest {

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

    private static void assertForbidden(Response response, String what) {
        assertThat(response.status()).as(what).isEqualTo(403);
        assertThat(response.text("code")).as(what).isEqualTo("FORBIDDEN");
    }

    private JsonNode row(Guest who, long todoId) {
        return find(todos.listOk(who), todoId);
    }

    @Test
    @DisplayName("[todo AC-5] 완료로 표시하면 완료 영역(아래)으로 내려가고, 미완료로 되돌리면 미완료 영역으로 돌아온다")
    void completeAndUncomplete() {
        long gift = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");
        long card = todos.created(minji, "PERSONAL", "크리스마스 카드 쓰기", "2026-12-25");

        clock.advance(Duration.ofMinutes(5));
        Response done = todos.complete(minji, gift);

        assertThat(done.status()).isEqualTo(200);
        assertThat(done.text("doneAt")).isEqualTo("2026-12-14T03:05:00Z");
        assertThat(done.node("doneBy", "id").asLong()).isEqualTo(minji.id());
        assertThat(ids(todos.listOk(minji))).containsExactly(card, gift);

        Response undone = todos.uncomplete(minji, gift);

        assertThat(undone.status()).isEqualTo(200);
        assertThat(undone.node("doneAt").isNull()).isTrue();
        assertThat(undone.node("doneBy").isNull()).isTrue();
        assertThat(ids(todos.listOk(minji))).containsExactly(gift, card);
    }

    @Test
    @DisplayName("[todo AC-5] 이미 미완료인 할 일을 미완료로 되돌려도 성공하고 그대로다")
    void uncompleteIsIdempotent() {
        long gift = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", null);

        Response response = todos.uncomplete(minji, gift);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.node("doneAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[todo AC-6] 준호가 우리 할 일을 완료하면 두 사람 모두 완료 상태와 \"준호가 완료\"를 본다")
    void partnerCompletesCoupleTodo() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", "2026-12-24");

        assertThat(todos.complete(junho, hotel).status()).isEqualTo(200);

        for (Guest who : List.of(minji, junho)) {
            JsonNode seen = row(who, hotel);
            assertThat(seen.get("doneAt").isNull()).as(who.nickname() + "가 본 완료 상태").isFalse();
            assertThat(seen.get("doneBy").get("id").asLong()).as(who.nickname() + "가 본 완료한 사람").isEqualTo(junho.id());
            assertThat(seen.get("doneBy").get("nickname").asString()).isEqualTo("준호");
            assertThat(seen.get("owner").get("id").asLong()).as("만든 사람은 그대로 민지").isEqualTo(minji.id());
        }
    }

    @Test
    @DisplayName("[todo AC-7] 완료 요청이 두 번 들어와도 미완료로 돌아가지 않고, 처음 완료한 사람과 시각이 남는다")
    void completeTwiceStaysDone() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", null);

        Response first = todos.complete(minji, hotel);
        clock.advance(Duration.ofSeconds(1));
        Response second = todos.complete(junho, hotel);

        assertThat(second.status()).isEqualTo(200);
        assertThat(second.text("doneAt")).isEqualTo(first.text("doneAt"));
        assertThat(second.node("doneBy", "id").asLong()).isEqualTo(minji.id());
        assertThat(row(junho, hotel).get("doneAt").isNull()).isFalse();
    }

    @Test
    @DisplayName("[todo AC-7] 민지와 준호가 거의 동시에 완료를 눌러도 완료 상태 하나로 저장된다")
    void concurrentCompleteStaysDone() throws Exception {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", null);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Callable<Response>> calls = List.of(
                    () -> {
                        start.await();
                        return todos.complete(minji, hotel);
                    },
                    () -> {
                        start.await();
                        return todos.complete(junho, hotel);
                    });
            List<Future<Response>> futures = calls.stream().map(pool::submit).toList();
            start.countDown();
            for (Future<Response> future : futures) {
                assertThat(future.get().status()).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }

        JsonNode seen = row(minji, hotel);
        assertThat(seen.get("doneAt").isNull()).isFalse();
        assertThat(seen.get("doneBy").isNull()).isFalse();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM todo WHERE id = ? AND done_at IS NOT NULL",
                Integer.class, hotel)).isEqualTo(1);
    }

    @Test
    @DisplayName("[todo AC-8] 마감일 12월 25일, 12월 20일, 마감일 없음, 완료된 할 일은 12월 20일, 12월 25일, 마감일 없음, 완료 순서로 나온다")
    void listOrder() {
        todos.created(minji, "PERSONAL", "카드 쓰기", "2026-12-25");
        long done = todos.created(minji, "PERSONAL", "책 반납", "2026-12-10");
        todos.created(minji, "PERSONAL", "선물 사기", "2026-12-20");
        todos.created(minji, "PERSONAL", "운동화 빨기", null);
        todos.complete(minji, done);

        assertThat(titles(todos.listOk(minji))).containsExactly("선물 사기", "카드 쓰기", "운동화 빨기", "책 반납");
    }

    @Test
    @DisplayName("[todo AC-8] 마감일이 없는 것은 만든 순, 완료는 최근에 완료한 순이고, 개인 할 일과 우리 할 일을 함께 정렬한다")
    void listOrderTieBreaks() {
        long first = todos.created(minji, "PERSONAL", "먼저 만든 것", null);
        clock.advance(Duration.ofMinutes(1));
        long second = todos.created(junho, "COUPLE", "나중에 만든 우리 할 일", null);
        clock.advance(Duration.ofMinutes(1));
        long due = todos.created(minji, "COUPLE", "마감 있는 우리 할 일", "2026-12-31");
        long doneEarly = todos.created(minji, "PERSONAL", "먼저 완료", null);
        long doneLate = todos.created(minji, "PERSONAL", "나중에 완료", null);
        todos.complete(minji, doneEarly);
        clock.advance(Duration.ofMinutes(1));
        todos.complete(minji, doneLate);

        assertThat(ids(todos.listOk(minji))).containsExactly(due, first, second, doneLate, doneEarly);
    }

    @Test
    @DisplayName("[todo AC-9] 준호의 개인 할 일은 민지의 목록에 나오지 않고, 민지가 수정·완료·완료 취소·삭제하면 403이다")
    void partnerPersonalTodoIsForbidden() {
        long secret = todos.created(junho, "PERSONAL", "민지 선물 사기", "2026-12-24");

        assertThat(ids(todos.listOk(minji))).isEmpty();
        assertForbidden(todos.update(minji, secret, "바꿈", null), "수정");
        assertForbidden(todos.complete(minji, secret), "완료");
        assertForbidden(todos.uncomplete(minji, secret), "완료 취소");
        assertForbidden(todos.delete(minji, secret), "삭제");

        JsonNode unchanged = row(junho, secret);
        assertThat(unchanged.get("title").asString()).isEqualTo("민지 선물 사기");
        assertThat(unchanged.get("dueDate").asString()).isEqualTo("2026-12-24");
        assertThat(unchanged.get("doneAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[todo AC-10] 준호가 민지가 만든 우리 할 일의 제목과 마감일을 바꾸면 민지도 바뀐 내용을 본다")
    void partnerEditsCoupleTodo() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", "2026-12-24");

        Response updated = todos.update(junho, hotel, "  부산 숙소 예약  ", "2026-12-22");

        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.text("title")).isEqualTo("부산 숙소 예약");
        assertThat(updated.text("dueDate")).isEqualTo("2026-12-22");
        assertThat(updated.text("kind")).as("종류는 바뀌지 않는다").isEqualTo("COUPLE");
        JsonNode seen = row(minji, hotel);
        assertThat(seen.get("title").asString()).isEqualTo("부산 숙소 예약");
        assertThat(seen.get("dueDate").asString()).isEqualTo("2026-12-22");
        assertThat(seen.get("owner").get("id").asLong()).isEqualTo(minji.id());
    }

    @Test
    @DisplayName("[todo AC-10] 마감일을 null로 보내면 마감일이 없어진다")
    void clearDueDate() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", "2026-12-24");

        Response updated = todos.update(junho, hotel, "여행 숙소 예약", null);

        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.node("dueDate").isNull()).isTrue();
    }

    @Test
    @DisplayName("[todo AC-10] 수정할 때도 제목 규칙을 지켜야 하고, 어기면 바뀌지 않는다")
    void updateValidatesTitle() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", null);

        Response response = todos.update(junho, hotel, "가".repeat(51), null);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(row(minji, hotel).get("title").asString()).isEqualTo("여행 숙소 예약");
    }

    @Test
    @DisplayName("[todo AC-10] 준호가 민지가 만든 우리 할 일을 지우면 민지의 목록에서도 사라지고, 지운 할 일은 404다")
    void partnerDeletesCoupleTodo() {
        long hotel = todos.created(minji, "COUPLE", "여행 숙소 예약", null);

        assertThat(todos.delete(junho, hotel).status()).isEqualTo(204);

        assertThat(ids(todos.listOk(minji))).isEmpty();
        for (Response gone : List.of(
                todos.update(minji, hotel, "바꿈", null),
                todos.complete(minji, hotel),
                todos.uncomplete(minji, hotel),
                todos.delete(minji, hotel))) {
            assertThat(gone.status()).isEqualTo(404);
            assertThat(gone.text("code")).isEqualTo("NOT_FOUND");
        }
    }

    @Test
    @DisplayName("[todo AC-9] 내 개인 할 일은 내가 수정하고 지울 수 있다")
    void ownerEditsPersonalTodo() {
        long gift = todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");

        assertThat(todos.update(minji, gift, "준호 선물 포장", "2026-12-19").status()).isEqualTo(200);
        assertThat(row(minji, gift).get("title").asString()).isEqualTo("준호 선물 포장");
        assertThat(todos.delete(minji, gift).status()).isEqualTo(204);
        assertThat(ids(todos.listOk(minji))).isEmpty();
    }
}
