package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * 피드 보기(피드 AC-11~14, 28). 사진은 실제 현재 시각에 올리고, 순서를 보는 테스트는 그 뒤 시계를 고정해 게시물을 만든다
 * (사람 결정, 2026-12-18).
 */
class FeedViewTest extends IntegrationTest {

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

    private record Made(long id, LocalDate startDate, Instant createdAt) {
    }

    /** 게시물 count개를 1분 간격으로 만든다. 추억 날짜는 12월 1일~15일을 돌아가며 쓴다(같은 날이 여러 개). */
    private List<Made> makePosts(int count, Instant from) {
        List<Long> photos = feed.uploadMany(minji, count);
        List<Made> made = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            Instant at = from.plusSeconds(60L * i);
            clock.setNow(at);
            LocalDate date = LocalDate.of(2026, 12, 1).plusDays(i % 15);
            made.add(new Made(feed.createOn(minji, photos.get(i), date.toString()), date, at));
        }
        return made;
    }

    private static List<Long> memoryOrder(List<Made> made) {
        return made.stream()
                .sorted(Comparator.comparing(Made::startDate).thenComparing(Made::createdAt).reversed())
                .map(Made::id)
                .toList();
    }

    @Test
    @DisplayName("[feed AC-11] 게시물이 45개면 추억 날짜 최신순으로 20개가 나오고, 같은 날이면 나중에 올린 것이 먼저다")
    void firstPage() {
        List<Made> made = makePosts(45, Instant.parse("2026-12-17T03:00:00Z"));

        Response page = api.get("/posts", junho.token());

        assertThat(page.status()).isEqualTo(200);
        assertThat(FeedFixture.ids(page)).containsExactlyElementsOf(memoryOrder(made).subList(0, 20));
        assertThat(page.node("nextCursor").isNull()).isFalse();
    }

    @Test
    @DisplayName("[feed AC-11] 피드의 게시물에는 올린 사람, 올린 시각, 제목, 추억 날짜, 장소, 사진 보기 URL과 설명, 글, 리액션이 있다")
    void postFields() {
        List<Long> photos = feed.upload(minji, 1);
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));
        Map<String, Object> body = FeedFixture.post(photos);
        body.put("photos", List.of(Map.of("photoId", photos.get(0), "caption", "라떼")));
        body.put("title", "성수동 카페 데이트");
        body.put("startDate", "2026-12-12");
        body.put("endDate", "2026-12-14");
        body.put("place", "성수동");
        body.put("content", "오늘 카페");
        long id = feed.create(minji, body).node("id").asLong();
        api.put("/posts/" + id + "/reactions/me", Map.of("emoji", "❤️"), junho.token());

        JsonNode post = api.get("/posts", junho.token()).node("items").get(0);

        assertThat(post.get("id").asLong()).isEqualTo(id);
        assertThat(post.get("author").get("nickname").asString()).isEqualTo("민지");
        assertThat(post.get("createdAt").asString()).isEqualTo("2026-12-17T03:00:00Z");
        assertThat(post.get("title").asString()).isEqualTo("성수동 카페 데이트");
        assertThat(post.get("startDate").asString()).isEqualTo("2026-12-12");
        assertThat(post.get("endDate").asString()).isEqualTo("2026-12-14");
        assertThat(post.get("place").asString()).isEqualTo("성수동");
        assertThat(post.get("photos").get(0).get("viewUrl").asString()).isNotBlank();
        assertThat(post.get("photos").get(0).get("caption").asString()).isEqualTo("라떼");
        assertThat(post.get("content").asString()).isEqualTo("오늘 카페");
        assertThat(post.get("reactions").get(0).get("userId").asLong()).isEqualTo(junho.id());
        assertThat(post.get("reactions").get(0).get("emoji").asString()).isEqualTo("❤️");
        assertThat(post.get("editable").asBoolean()).as("준호가 본 민지의 게시물").isFalse();
    }

    @Test
    @DisplayName("[feed AC-12] 다음 20개, 남은 5개가 이어서 나오고, 그 사이 새 게시물이 올라와도 이미 본 것이 다시 나오거나 빠지지 않는다")
    void nextPages() {
        // 사진은 시계를 고정하기 전에 올린다
        List<Long> more = feed.upload(minji, 1);
        List<Made> made = makePosts(45, Instant.parse("2026-12-17T03:00:00Z"));
        List<Long> expected = memoryOrder(made);
        Response first = api.get("/posts", minji.token());
        // 그 사이 가장 최근 날짜의 게시물이 올라온다
        clock.setNow(Instant.parse("2026-12-17T05:00:00Z"));
        feed.createOn(minji, more.get(0), "2026-12-16");

        Response second = api.get("/posts?cursor=" + first.text("nextCursor"), minji.token());
        Response third = api.get("/posts?cursor=" + second.text("nextCursor"), minji.token());

        assertThat(FeedFixture.ids(second)).containsExactlyElementsOf(expected.subList(20, 40));
        assertThat(FeedFixture.ids(third)).containsExactlyElementsOf(expected.subList(40, 45));
        assertThat(third.node("nextCursor").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-12] 잘못된 커서나 다른 순서의 커서는 VALIDATION_FAILED다")
    void invalidCursor() {
        makePosts(21, Instant.parse("2026-12-17T03:00:00Z"));
        String memoryCursor = api.get("/posts", minji.token()).text("nextCursor");

        Response broken = api.get("/posts?cursor=abc", minji.token());
        Response otherOrder = api.get("/posts?order=uploaded&cursor=" + memoryCursor, minji.token());
        Response unknownOrder = api.get("/posts?order=random", minji.token());

        for (Response response : List.of(broken, otherOrder, unknownOrder)) {
            assertThat(response.status()).isEqualTo(400);
            assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        }
    }

    @Test
    @DisplayName("[feed AC-13] 보기 URL은 1시간 유효하고 그 안에는 열린다. 1시간이 지나면 열리지 않는다")
    void viewUrlLifetime() {
        long id = feed.createPost(minji, 1);
        Instant now = clock.instant();

        JsonNode photo = api.get("/posts/" + id, minji.token()).node("photos").get(0);
        assertThat(Instant.parse(photo.get("viewUrlExpiresAt").asString())).isEqualTo(now.plusSeconds(3600));
        assertThat(feed.get(photo.get("viewUrl").asString())).isEqualTo(200);

        // 61분 전에 받은 URL과 같다
        clock.setNow(now.minusSeconds(61 * 60));
        String old = api.get("/posts/" + id, minji.token()).node("photos").get(0).get("viewUrl").asString();
        assertThat(feed.get(old)).isEqualTo(403);
    }

    @Test
    @DisplayName("[feed AC-14] 다른 커플의 게시물을 조회하면 403이고, 그 사진의 저장소 주소를 직접 열면 열리지 않는다")
    void otherCouplesPost() {
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        long theirs = feed.createPost(sujin, 1);
        String key = jdbc.queryForObject("SELECT object_key FROM photo WHERE post_id = ?", String.class, theirs);

        Response response = api.get("/posts/" + theirs, minji.token());

        assertThat(response.status()).isEqualTo(403);
        assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        assertThat(FeedFixture.ids(api.get("/posts", minji.token()))).doesNotContain(theirs);
        String viewUrl = api.get("/posts/" + theirs, sujin.token()).node("photos").get(0).get("viewUrl").asString();
        String bare = viewUrl.substring(0, viewUrl.indexOf('?'));
        assertThat(bare).endsWith(key);
        assertThat(feed.get(bare)).isEqualTo(403);
    }

    @Test
    @DisplayName("[feed AC-14] 없는 게시물은 404다")
    void missingPost() {
        Response response = api.get("/posts/" + Long.MAX_VALUE, minji.token());

        assertThat(response.status()).isEqualTo(404);
        assertThat(response.text("code")).isEqualTo("NOT_FOUND");
    }

    @Test
    @DisplayName("[feed AC-28] 기본 순서는 추억 날짜순(민지 먼저), 올린 순은 올린 시각순(준호 먼저)이다")
    void uploadedOrder() {
        List<Long> minjis = feed.upload(minji, 1);
        List<Long> junhos = feed.upload(junho, 1);
        clock.setNow(Instant.parse("2026-12-16T03:00:00Z"));
        long minjiPost = feed.createOn(minji, minjis.get(0), "2026-12-16");
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));
        long junhoPost = feed.createOn(junho, junhos.get(0), "2026-12-14");

        assertThat(FeedFixture.ids(api.get("/posts", minji.token()))).containsExactly(minjiPost, junhoPost);
        assertThat(FeedFixture.ids(api.get("/posts?order=memory", minji.token()))).containsExactly(minjiPost, junhoPost);
        assertThat(FeedFixture.ids(api.get("/posts?order=uploaded", minji.token()))).containsExactly(junhoPost, minjiPost);
    }

    @Test
    @DisplayName("[feed AC-28] 올린 순에서도 다음 게시물 불러오기는 AC-12와 같다")
    void uploadedOrderPages() {
        // 사진은 시계를 고정하기 전에 올린다
        List<Long> more = feed.upload(minji, 1);
        List<Made> made = makePosts(45, Instant.parse("2026-12-17T03:00:00Z"));
        List<Long> expected = made.stream().sorted(Comparator.comparing(Made::createdAt).reversed()).map(Made::id).toList();

        Response first = api.get("/posts?order=uploaded", minji.token());
        clock.setNow(Instant.parse("2026-12-17T05:00:00Z"));
        feed.createOn(minji, more.get(0), "2026-12-10");
        Response second = api.get("/posts?order=uploaded&cursor=" + first.text("nextCursor"), minji.token());
        Response third = api.get("/posts?order=uploaded&cursor=" + second.text("nextCursor"), minji.token());

        assertThat(FeedFixture.ids(first)).containsExactlyElementsOf(expected.subList(0, 20));
        assertThat(FeedFixture.ids(second)).containsExactlyElementsOf(expected.subList(20, 40));
        assertThat(FeedFixture.ids(third)).containsExactlyElementsOf(expected.subList(40, 45));
        assertThat(third.node("nextCursor").isNull()).isTrue();
    }
}
