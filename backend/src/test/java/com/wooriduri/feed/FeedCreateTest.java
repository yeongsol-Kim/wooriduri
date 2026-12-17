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
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * 게시물 올리기(피드 AC-1~9, 22~27).
 *
 * <p>사진을 저장소에 실제로 올리므로 서버 시계를 실제 현재 시각에 둔다. 추억 날짜처럼 날짜에 따라 결과가 달라지는
 * 테스트는 사진을 올린 뒤 시계를 정해진 시각으로 고정하고 게시물을 만든다(사람 결정, 2026-12-18).
 */
class FeedCreateTest extends IntegrationTest {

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

    private static Map<String, Object> with(Map<String, Object> body, String key, Object value) {
        body.put(key, value);
        return body;
    }

    // ───────── 업로드 URL ─────────

    @Test
    @DisplayName("[feed AC-7] 업로드 URL은 장수만큼 커플 경로로 발급되고 10분 뒤 만료된다")
    void issueUploadUrls() {
        Instant now = clock.instant();

        Response response = feed.uploadUrls(minji, 3);

        assertThat(response.status()).isEqualTo(201);
        JsonNode items = response.node("items");
        assertThat(items).hasSize(3);
        for (JsonNode item : items) {
            assertThat(item.get("photoId").asLong()).isPositive();
            assertThat(item.get("uploadUrl").asString()).contains("/couples/" + feed.coupleId(minji) + "/");
            assertThat(Instant.parse(item.get("expiresAt").asString())).isEqualTo(now.plusSeconds(600));
        }
    }

    @Test
    @DisplayName("[feed AC-3] 업로드 URL은 한 번에 1~20장만 받을 수 있다")
    void uploadUrlCountLimits() {
        assertThat(feed.uploadUrls(minji, 0).text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(feed.uploadUrls(minji, 21).text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(feed.uploadUrls(minji, 20).status()).isEqualTo(201);
    }

    // ───────── 게시물 올리기 ─────────

    @Test
    @DisplayName("[feed AC-1] 사진 2장과 글로 올리면 저장되고, 둘의 피드 맨 위에 보인다")
    void createPost() {
        List<Long> photos = feed.upload(minji, 2);

        Response created = feed.create(minji, with(FeedFixture.post(photos), "content", "오늘 카페"));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("content")).isEqualTo("오늘 카페");
        assertThat(created.text("author", "nickname")).isEqualTo("민지");
        assertThat(created.node("photos")).hasSize(2);
        assertThat(created.node("photos").get(0).get("id").asLong()).isEqualTo(photos.get(0));
        assertThat(created.node("photos").get(1).get("id").asLong()).isEqualTo(photos.get(1));
        assertThat(created.node("editable").asBoolean()).isTrue();
        long id = created.node("id").asLong();
        for (Guest viewer : List.of(minji, junho)) {
            Response page = api.get("/posts", viewer.token());
            assertThat(page.status()).isEqualTo(200);
            assertThat(page.node("items").get(0).get("id").asLong()).as(viewer.nickname()).isEqualTo(id);
        }
    }

    @Test
    @DisplayName("[feed AC-2] 글 없이 사진 1장만 올려도 저장된다")
    void createWithoutContent() {
        Response created = feed.create(minji, FeedFixture.post(feed.upload(minji, 1)));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.node("content").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-3] 사진 0장, 21장, 글 301자는 VALIDATION_FAILED이고 저장되지 않는다")
    void invalidPost() {
        List<Long> twentyOne = new ArrayList<>(feed.upload(minji, 20));
        twentyOne.addAll(feed.upload(minji, 1));

        Response none = feed.create(minji, FeedFixture.post(List.of()));
        Response tooMany = feed.create(minji, FeedFixture.post(twentyOne));
        Response longContent = feed.create(minji,
                with(FeedFixture.post(twentyOne.subList(0, 1)), "content", "가".repeat(301)));

        for (Response response : List.of(none, tooMany, longContent)) {
            assertThat(response.status()).isEqualTo(400);
            assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        }
        assertThat(feed.postCount(minji)).isZero();
    }

    @Test
    @DisplayName("[feed AC-4] 업로드 URL만 받고 올리지 않은 사진으로 만들면 PHOTO_NOT_UPLOADED이고 저장되지 않는다")
    void photoNotUploaded() {
        List<Long> uploaded = feed.upload(minji, 1);
        List<Long> notUploaded = feed.issueOnly(minji, 1);

        Response response = feed.create(minji, FeedFixture.post(List.of(uploaded.get(0), notUploaded.get(0))));

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("PHOTO_NOT_UPLOADED");
        assertThat(feed.postCount(minji)).isZero();
    }

    @Test
    @DisplayName("[feed AC-5] 3MB 사진으로 만들면 PHOTO_TOO_LARGE이고 저장되지 않는다. 2MB는 된다")
    void photoTooLarge() {
        List<Long> large = feed.upload(minji, 1, 3 * 1024 * 1024);
        List<Long> limit = feed.upload(minji, 1, 2 * 1024 * 1024);

        Response response = feed.create(minji, FeedFixture.post(large));

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("PHOTO_TOO_LARGE");
        assertThat(feed.postCount(minji)).isZero();
        assertThat(feed.create(minji, FeedFixture.post(limit)).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[feed AC-6] 다른 커플의 사진으로 게시물을 만들면 403이고 저장되지 않는다")
    void otherCouplesPhoto() {
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        List<Long> theirs = feed.upload(sujin, 1);

        Response response = feed.create(minji, FeedFixture.post(theirs));

        assertThat(response.status()).isEqualTo(403);
        assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        assertThat(feed.postCount(minji)).isZero();
    }

    @Test
    @DisplayName("[feed AC-6] 상대가 올린 사진은 403, 이미 게시물에 붙은 사진이나 같은 사진 두 번은 VALIDATION_FAILED다")
    void onlyMyNewPhotos() {
        List<Long> partners = feed.upload(junho, 1);
        List<Long> mine = feed.upload(minji, 2);
        assertThat(feed.create(minji, FeedFixture.post(mine.subList(0, 1))).status()).isEqualTo(201);

        Response partner = feed.create(minji, FeedFixture.post(partners));
        Response attached = feed.create(minji, FeedFixture.post(mine.subList(0, 1)));
        Response twice = feed.create(minji, FeedFixture.post(List.of(mine.get(1), mine.get(1))));
        Response unknown = feed.create(minji, FeedFixture.post(List.of(Long.MAX_VALUE)));

        assertThat(partner.status()).isEqualTo(403);
        assertThat(attached.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(twice.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(unknown.text("code")).isEqualTo("PHOTO_NOT_UPLOADED");
        assertThat(feed.postCount(minji)).isEqualTo(1);
    }

    @Test
    @DisplayName("[feed AC-8] 커플 사진이 998장이면 3장짜리 게시물과 3장 업로드 URL은 PHOTO_QUOTA_EXCEEDED다. 2장은 된다")
    void photoQuota() {
        List<Long> three = feed.upload(minji, 3);
        feed.attachedPhotosInDb(minji, 998);

        Response post = feed.create(minji, FeedFixture.post(three));
        Response urls = feed.uploadUrls(minji, 3);

        assertThat(post.status()).isEqualTo(409);
        assertThat(post.text("code")).isEqualTo("PHOTO_QUOTA_EXCEEDED");
        assertThat(urls.status()).isEqualTo(409);
        assertThat(urls.text("code")).isEqualTo("PHOTO_QUOTA_EXCEEDED");
        assertThat(feed.attachedPhotoCount(minji)).isEqualTo(998);
        assertThat(feed.uploadUrls(minji, 2).status()).isEqualTo(201);
        assertThat(feed.create(minji, FeedFixture.post(three.subList(0, 2))).status()).isEqualTo(201);
        assertThat(feed.attachedPhotoCount(minji)).isEqualTo(1000);
    }

    @Test
    @DisplayName("[feed AC-9] 998장일 때 둘이 동시에 2장짜리 게시물을 만들면 하나만 저장되고 1,000장을 넘지 않는다")
    void concurrentQuota() throws Exception {
        List<Long> minjis = feed.upload(minji, 2);
        List<Long> junhos = feed.upload(junho, 2);
        feed.attachedPhotosInDb(minji, 998);
        CountDownLatch start = new CountDownLatch(1);

        CompletableFuture<Response> first = CompletableFuture.supplyAsync(() -> {
            await(start);
            return feed.create(minji, FeedFixture.post(minjis));
        });
        CompletableFuture<Response> second = CompletableFuture.supplyAsync(() -> {
            await(start);
            return feed.create(junho, FeedFixture.post(junhos));
        });
        start.countDown();

        List<Integer> statuses = List.of(first.get().status(), second.get().status());
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(feed.attachedPhotoCount(minji)).isEqualTo(1000);
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    // ───────── 커플이 아닌 사람 ─────────

    @Test
    @DisplayName("[feed AC-22] 커플이 아니면 업로드 URL 요청, 게시물 작성, 피드 조회가 COUPLE_REQUIRED다")
    void coupleRequired() {
        Guest solo = couples.guest("솔로");

        List<Response> responses = List.of(
                feed.uploadUrls(solo, 1),
                feed.create(solo, FeedFixture.post(List.of(1L))),
                api.get("/posts", solo.token()));

        for (Response response : responses) {
            assertThat(response.status()).isEqualTo(409);
            assertThat(response.text("code")).isEqualTo("COUPLE_REQUIRED");
        }
    }

    // ───────── 추억 기록 ─────────

    @Test
    @DisplayName("[feed AC-23] 제목, 장소, 첫 사진 설명을 붙여 올리면 그대로 보이고 둘째 사진은 설명이 없다")
    void titlePlaceCaption() {
        List<Long> photos = feed.upload(minji, 2);
        Map<String, Object> body = FeedFixture.post(photos);
        body.put("photos", List.of(Map.of("photoId", photos.get(0), "caption", "라떼"), Map.of("photoId", photos.get(1))));
        body.put("title", "성수동 카페 데이트");
        body.put("place", "성수동");

        Response created = feed.create(minji, body);

        assertThat(created.status()).isEqualTo(201);
        Response seen = api.get("/posts/" + created.node("id").asLong(), junho.token());
        for (Response response : List.of(created, seen)) {
            assertThat(response.text("title")).isEqualTo("성수동 카페 데이트");
            assertThat(response.text("place")).isEqualTo("성수동");
            assertThat(response.node("photos").get(0).get("caption").asString()).isEqualTo("라떼");
            assertThat(response.node("photos").get(1).get("caption").isNull()).isTrue();
        }
    }

    @Test
    @DisplayName("[feed AC-23] 제목, 장소, 사진 설명, 글이 비었거나 공백뿐이면 없는 것으로 저장된다")
    void blankValuesAreNull() {
        List<Long> photos = feed.upload(minji, 1);
        Map<String, Object> body = FeedFixture.post(photos);
        body.put("photos", List.of(Map.of("photoId", photos.get(0), "caption", "   ")));
        body.put("title", "  ");
        body.put("place", "");
        body.put("content", " ");

        Response created = feed.create(minji, body);

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.node("title").isNull()).isTrue();
        assertThat(created.node("place").isNull()).isTrue();
        assertThat(created.node("content").isNull()).isTrue();
        assertThat(created.node("photos").get(0).get("caption").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-24] 제목 31자, 장소 51자, 사진 설명 101자는 VALIDATION_FAILED이고 저장되지 않는다. 30, 50, 100자는 된다")
    void invalidTitlePlaceCaption() {
        List<Long> photos = feed.upload(minji, 1);
        long photo = photos.get(0);

        Response title = feed.create(minji, with(FeedFixture.post(photos), "title", "가".repeat(31)));
        Response place = feed.create(minji, with(FeedFixture.post(photos), "place", "가".repeat(51)));
        Map<String, Object> captionBody = FeedFixture.post(photos);
        captionBody.put("photos", List.of(Map.of("photoId", photo, "caption", "가".repeat(101))));
        Response caption = feed.create(minji, captionBody);

        for (Response response : List.of(title, place, caption)) {
            assertThat(response.status()).isEqualTo(400);
            assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        }
        assertThat(feed.postCount(minji)).isZero();

        Map<String, Object> longest = FeedFixture.post(photos);
        longest.put("photos", List.of(Map.of("photoId", photo, "caption", "가".repeat(100))));
        longest.put("title", "가".repeat(30));
        longest.put("place", "가".repeat(50));
        assertThat(feed.create(minji, longest).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[feed AC-25] 추억 날짜를 12월 14일로 올리면 하루로, 날짜 없이 올리면 커플 시간대의 오늘(12월 18일)로 저장된다")
    void singleDayMemory() {
        List<Long> photos = feed.upload(minji, 2);
        // 서울 2026-12-18 00:30, UTC로는 12월 17일 15:30
        clock.setNow(Instant.parse("2026-12-17T15:30:00Z"));

        Response chosen = feed.create(minji, with(FeedFixture.post(photos.subList(0, 1)), "startDate", "2026-12-14"));
        Response omitted = feed.create(minji, FeedFixture.post(photos.subList(1, 2)));

        assertThat(chosen.status()).isEqualTo(201);
        assertThat(chosen.text("startDate")).isEqualTo("2026-12-14");
        assertThat(chosen.node("endDate").isNull()).isTrue();
        assertThat(omitted.status()).isEqualTo(201);
        assertThat(omitted.text("startDate")).isEqualTo("2026-12-18");
        assertThat(omitted.node("endDate").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-26] 12월 12일~14일은 기간으로, 12월 14일~14일은 하루로 저장된다")
    void rangeMemory() {
        List<Long> photos = feed.upload(minji, 2);
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));

        Map<String, Object> range = FeedFixture.post(photos.subList(0, 1));
        range.put("startDate", "2026-12-12");
        range.put("endDate", "2026-12-14");
        Map<String, Object> same = FeedFixture.post(photos.subList(1, 2));
        same.put("startDate", "2026-12-14");
        same.put("endDate", "2026-12-14");

        Response ranged = feed.create(minji, range);
        Response single = feed.create(minji, same);

        assertThat(ranged.text("startDate")).isEqualTo("2026-12-12");
        assertThat(ranged.text("endDate")).isEqualTo("2026-12-14");
        assertThat(single.text("startDate")).isEqualTo("2026-12-14");
        assertThat(single.node("endDate").isNull()).isTrue();
    }

    @Test
    @DisplayName("[feed AC-27] 끝 날이 시작 날보다 앞, 기간 31일, 오늘(서울 12월 17일) 뒤의 날짜는 VALIDATION_FAILED다. 30일과 오늘은 된다")
    void invalidMemoryDate() {
        List<Long> photos = feed.upload(minji, 2);
        // 서울 2026-12-17 12:00
        clock.setNow(Instant.parse("2026-12-17T03:00:00Z"));

        List<Map<String, String>> invalid = List.of(
                Map.of("startDate", "2026-12-14", "endDate", "2026-12-13"),
                Map.of("startDate", "2026-11-17", "endDate", "2026-12-17"),
                Map.of("startDate", "2026-12-18"),
                Map.of("startDate", "2026-12-16", "endDate", "2026-12-18"),
                Map.of("endDate", "2026-12-16"));
        for (Map<String, String> dates : invalid) {
            Map<String, Object> body = FeedFixture.post(photos.subList(0, 1));
            body.putAll(dates);
            Response response = feed.create(minji, body);
            assertThat(response.status()).as(dates.toString()).isEqualTo(400);
            assertThat(response.text("code")).as(dates.toString()).isEqualTo("VALIDATION_FAILED");
        }
        assertThat(feed.postCount(minji)).isZero();

        Map<String, Object> thirtyDays = FeedFixture.post(photos.subList(0, 1));
        thirtyDays.put("startDate", "2026-11-18");
        thirtyDays.put("endDate", "2026-12-17");
        Response ok = feed.create(minji, thirtyDays);
        assertThat(ok.status()).isEqualTo(201);
        assertThat(feed.create(minji, with(FeedFixture.post(photos.subList(1, 2)), "startDate", "2026-12-17")).status())
                .isEqualTo(201);
    }

    @Test
    @DisplayName("[feed AC-1] 올린 게시물의 사진은 보기 URL로 열린다")
    void photosViewable() {
        Response created = feed.create(minji, FeedFixture.post(feed.upload(minji, 1)));

        String viewUrl = created.node("photos").get(0).get("viewUrl").asString();

        assertThat(feed.get(viewUrl)).isEqualTo(200);
    }
}
