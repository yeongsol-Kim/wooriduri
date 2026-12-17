package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** 게시물 수정과 삭제(피드 AC-15~17). */
class FeedEditTest extends IntegrationTest {

    private CoupleFixture couples;
    private FeedFixture feed;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUp() {
        clock.setNow(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        couples = new CoupleFixture(api, jdbc);
        feed = new FeedFixture(api, jdbc);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private static Map<String, Object> update(String title, String startDate, String endDate, String place,
            List<String> captions, String content) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        body.put("startDate", startDate);
        body.put("endDate", endDate);
        body.put("place", place);
        body.put("captions", captions);
        body.put("content", content);
        return body;
    }

    private Response patch(Guest who, long postId, Map<String, Object> body) {
        return api.patch("/posts/" + postId, body, who.token());
    }

    private List<Long> photoIds(JsonNode post) {
        List<Long> ids = new ArrayList<>();
        for (JsonNode photo : post.get("photos")) {
            ids.add(photo.get("id").asLong());
        }
        return ids;
    }

    @Test
    @DisplayName("[feed AC-15] 민지가 제목, 추억 날짜, 장소, 사진 설명, 글을 고치면 저장되고 사진은 그대로다")
    void updateMine() {
        long id = feed.createPost(minji, 2);
        List<Long> before = photoIds(api.get("/posts/" + id, minji.token()).node());
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));

        Response updated = patch(minji, id, update("한강 피크닉", "2026-12-12", "2026-12-14", "여의도",
                Arrays.asList("돗자리", null), "바람이 좋았다"));

        assertThat(updated.status()).isEqualTo(200);
        JsonNode seen = api.get("/posts/" + id, junho.token()).node();
        for (JsonNode post : List.of(updated.node(), seen)) {
            assertThat(post.get("title").asString()).isEqualTo("한강 피크닉");
            assertThat(post.get("startDate").asString()).isEqualTo("2026-12-12");
            assertThat(post.get("endDate").asString()).isEqualTo("2026-12-14");
            assertThat(post.get("place").asString()).isEqualTo("여의도");
            assertThat(post.get("photos").get(0).get("caption").asString()).isEqualTo("돗자리");
            assertThat(post.get("photos").get(1).get("caption").isNull()).isTrue();
            assertThat(post.get("content").asString()).isEqualTo("바람이 좋았다");
            assertThat(photoIds(post)).containsExactlyElementsOf(before);
        }
    }

    @Test
    @DisplayName("[feed AC-15] 비우면 없는 것으로, 끝 날이 시작 날과 같으면 하루로 바뀐다")
    void updateToEmpty() {
        long id = feed.createPost(minji, 1);
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));
        patch(minji, id, update("제목", "2026-12-12", "2026-12-14", "장소", List.of("설명"), "글"));

        Response updated = patch(minji, id, update(" ", "2026-12-14", "2026-12-14", "", Arrays.asList((String) null), null));

        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.node("title").isNull()).isTrue();
        assertThat(updated.text("startDate")).isEqualTo("2026-12-14");
        assertThat(updated.node("endDate").isNull()).isTrue();
        assertThat(updated.node("place").isNull()).isTrue();
        assertThat(updated.node("photos").get(0).get("caption").isNull()).isTrue();
        assertThat(updated.node("content").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-15] 길이와 날짜 규칙은 올릴 때와 같고(AC-24, 27), 사진 설명 수가 사진 장수와 다르면 VALIDATION_FAILED다")
    void invalidUpdate() {
        long id = feed.createPost(minji, 2);
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));
        patch(minji, id, update("원래 제목", "2026-12-10", null, null, Arrays.asList(null, null), null));
        List<String> two = Arrays.asList(null, null);

        List<Map<String, Object>> invalid = List.of(
                update("가".repeat(31), "2026-12-10", null, null, two, null),
                update(null, "2026-12-10", null, "가".repeat(51), two, null),
                update(null, "2026-12-10", null, null, Arrays.asList("가".repeat(101), null), null),
                update(null, "2026-12-10", null, null, two, "가".repeat(301)),
                update(null, "2026-12-14", "2026-12-13", null, two, null),
                update(null, "2026-11-17", "2026-12-17", null, two, null),
                update(null, "2026-12-18", null, null, two, null),
                update(null, null, null, null, two, null),
                update(null, "2026-12-10", null, null, Arrays.asList((String) null), null),
                update(null, "2026-12-10", null, null, Arrays.asList(null, null, null), null));
        for (Map<String, Object> body : invalid) {
            Response response = patch(minji, id, body);
            assertThat(response.status()).as(body.toString()).isEqualTo(400);
            assertThat(response.text("code")).as(body.toString()).isEqualTo("VALIDATION_FAILED");
        }
        Response unchanged = api.get("/posts/" + id, minji.token());
        assertThat(unchanged.text("title")).isEqualTo("원래 제목");
        assertThat(unchanged.text("startDate")).isEqualTo("2026-12-10");
    }

    @Test
    @DisplayName("[feed AC-16] 민지가 게시물을 지우면 게시물, 사진, 리액션이 지워지고 사진 수에서 빠진다")
    void deleteMine() {
        long id = feed.createPost(minji, 3);
        api.put("/posts/" + id + "/reactions/me", Map.of("emoji", "👍"), junho.token());
        assertThat(feed.attachedPhotoCount(minji)).isEqualTo(3);

        Response deleted = api.delete("/posts/" + id, minji.token());

        assertThat(deleted.status()).isEqualTo(204);
        assertThat(api.get("/posts/" + id, minji.token()).status()).isEqualTo(404);
        assertThat(feed.attachedPhotoCount(minji)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM photo WHERE couple_id = ?", Integer.class,
                feed.coupleId(minji))).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reaction WHERE post_id = ?", Integer.class, id)).isZero();
        assertThat(FeedFixture.ids(api.get("/posts", junho.token()))).doesNotContain(id);
    }

    @Test
    @DisplayName("[feed AC-16] 지운 게시물의 사진 파일은 저장소에서 지울 목록에 오른다")
    void deletedPhotosQueued() {
        long id = feed.createPost(minji, 2);
        List<String> keys = jdbc.queryForList("SELECT object_key FROM photo WHERE post_id = ?", String.class, id);

        api.delete("/posts/" + id, minji.token());

        assertThat(jdbc.queryForList("SELECT object_key FROM photo_file_deletion", String.class))
                .containsAll(keys);
    }

    @Test
    @DisplayName("[feed AC-17] 민지가 준호의 게시물을 수정하거나 삭제하면 403이고 바뀌지 않는다")
    void partnersPost() {
        long id = feed.createPost(junho, 1);
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));

        Response updated = patch(minji, id, update("바꿈", "2026-12-10", null, null, Arrays.asList((String) null), null));
        Response deleted = api.delete("/posts/" + id, minji.token());

        for (Response response : List.of(updated, deleted)) {
            assertThat(response.status()).isEqualTo(403);
            assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        }
        Response post = api.get("/posts/" + id, junho.token());
        assertThat(post.status()).isEqualTo(200);
        assertThat(post.node("title").isNull()).isTrue();
        assertThat(post.node("editable").asBoolean()).isTrue();
        assertThat(api.get("/posts/" + id, minji.token()).node("editable").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("[feed AC-17] 없는 게시물을 수정하거나 삭제하면 404다")
    void missingPost() {
        Response updated = patch(minji, Long.MAX_VALUE, update(null, "2026-12-10", null, null, List.of(), null));
        Response deleted = api.delete("/posts/" + Long.MAX_VALUE, minji.token());

        assertThat(updated.status()).isEqualTo(404);
        assertThat(deleted.status()).isEqualTo(404);
    }
}
