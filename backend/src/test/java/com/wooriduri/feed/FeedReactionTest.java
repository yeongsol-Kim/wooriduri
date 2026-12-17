package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** 리액션(피드 AC-18~21). */
class FeedReactionTest extends IntegrationTest {

    private CoupleFixture couples;
    private FeedFixture feed;
    private Guest minji;
    private Guest junho;
    private long junhosPost;

    @BeforeEach
    void setUp() {
        clock.setNow(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        couples = new CoupleFixture(api, jdbc);
        feed = new FeedFixture(api, jdbc);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
        junhosPost = feed.createPost(junho, 1);
    }

    private Response react(Guest who, long postId, String emoji) {
        return api.put("/posts/" + postId + "/reactions/me", Map.of("emoji", emoji), who.token());
    }

    private Response unreact(Guest who, long postId) {
        return api.delete("/posts/" + postId + "/reactions/me", who.token());
    }

    private int reactionRows(long postId) {
        return jdbc.queryForObject("SELECT count(*) FROM reaction WHERE post_id = ?", Integer.class, postId);
    }

    @Test
    @DisplayName("[feed AC-18] 민지가 준호의 게시물에 ❤️를 누르면 민지의 ❤️가 보인다")
    void react() {
        Response response = react(minji, junhosPost, "❤️");

        assertThat(response.status()).isEqualTo(200);
        for (JsonNode post : List.of(response.node(), api.get("/posts/" + junhosPost, junho.token()).node())) {
            assertThat(post.get("reactions")).hasSize(1);
            assertThat(post.get("reactions").get(0).get("userId").asLong()).isEqualTo(minji.id());
            assertThat(post.get("reactions").get(0).get("emoji").asString()).isEqualTo("❤️");
        }
    }

    @Test
    @DisplayName("[feed AC-18] 내 게시물에도 리액션을 남길 수 있다")
    void reactToMine() {
        Response response = react(junho, junhosPost, "👍");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.node("reactions").get(0).get("userId").asLong()).isEqualTo(junho.id());
    }

    @Test
    @DisplayName("[feed AC-19] ❤️를 남긴 뒤 😂를 누르면 😂로 바뀌고, 취소하면 사라진다. 한 사람은 하나만 가진다")
    void changeAndCancel() {
        react(minji, junhosPost, "❤️");
        react(junho, junhosPost, "😮");

        Response changed = react(minji, junhosPost, "😂");

        assertThat(changed.node("reactions")).hasSize(2);
        assertThat(reactionRows(junhosPost)).isEqualTo(2);
        JsonNode mine = changed.node("reactions").get(0).get("userId").asLong() == minji.id()
                ? changed.node("reactions").get(0) : changed.node("reactions").get(1);
        assertThat(mine.get("emoji").asString()).isEqualTo("😂");

        Response cancelled = unreact(minji, junhosPost);

        assertThat(cancelled.status()).isEqualTo(200);
        assertThat(cancelled.node("reactions")).hasSize(1);
        assertThat(cancelled.node("reactions").get(0).get("userId").asLong()).isEqualTo(junho.id());
    }

    @Test
    @DisplayName("[feed AC-19] 리액션이 없어도 취소는 성공한다")
    void cancelWithoutReaction() {
        Response response = unreact(minji, junhosPost);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.node("reactions")).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-20] 정해진 5개 밖의 이모지는 VALIDATION_FAILED이고 저장되지 않는다")
    void unknownEmoji() {
        for (String emoji : List.of("🔥", "", "❤")) {
            Response response = react(minji, junhosPost, emoji);
            assertThat(response.status()).as(emoji).isEqualTo(400);
            assertThat(response.text("code")).as(emoji).isEqualTo("VALIDATION_FAILED");
        }
        assertThat(reactionRows(junhosPost)).isZero();
        for (String emoji : List.of("❤️", "😂", "😮", "😢", "👍")) {
            assertThat(react(minji, junhosPost, emoji).status()).as(emoji).isEqualTo(200);
        }
    }

    @Test
    @DisplayName("[feed AC-21] 민지의 ❤️ 요청이 동시에 두 번 들어와도 리액션은 하나만 저장된다")
    void duplicateRequest() throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        List<CompletableFuture<Response>> requests = List.of(
                CompletableFuture.supplyAsync(() -> afterLatch(start, () -> react(minji, junhosPost, "❤️"))),
                CompletableFuture.supplyAsync(() -> afterLatch(start, () -> react(minji, junhosPost, "❤️"))));
        start.countDown();

        for (CompletableFuture<Response> request : requests) {
            assertThat(request.get().status()).isEqualTo(200);
        }
        assertThat(reactionRows(junhosPost)).isEqualTo(1);
    }

    @Test
    @DisplayName("[feed AC-18] 없는 게시물에 리액션하면 404다")
    void missingPost() {
        assertThat(react(minji, Long.MAX_VALUE, "❤️").status()).isEqualTo(404);
        assertThat(unreact(minji, Long.MAX_VALUE).status()).isEqualTo(404);
    }

    private static Response afterLatch(CountDownLatch latch, java.util.function.Supplier<Response> call) {
        try {
            latch.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return call.get();
    }
}
