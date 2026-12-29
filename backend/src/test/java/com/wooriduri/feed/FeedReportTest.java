package com.wooriduri.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** 추억 신고(피드 AC-31~35). 운영자 알림은 이 테스트가 띄운 가짜 Discord로 받는다. */
class FeedReportTest extends IntegrationTest {

    private static final BlockingQueue<String> NOTICES = new LinkedBlockingQueue<>();
    private static final HttpServer DISCORD = startDiscord();
    private static volatile int discordStatus = 204;

    private Guest minji;
    private Guest junho;
    private FeedFixture feed;
    private CoupleFixture couples;
    private long junhosPost;

    private static HttpServer startDiscord() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/hook", exchange -> {
                NOTICES.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                exchange.sendResponseHeaders(discordStatus, -1);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException("가짜 Discord를 띄우지 못했다", e);
        }
    }

    @DynamicPropertySource
    static void discord(DynamicPropertyRegistry registry) {
        registry.add("wooriduri.report.webhook-url",
                () -> "http://localhost:" + DISCORD.getAddress().getPort() + "/hook");
    }

    @AfterAll
    static void stopDiscord() {
        DISCORD.stop(0);
    }

    @BeforeEach
    void setUp() {
        discordStatus = 204;
        NOTICES.clear();
        clock.setNow(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        couples = new CoupleFixture(api, jdbc);
        feed = new FeedFixture(api, jdbc);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
        junhosPost = feed.createPost(junho, 1);
    }

    private Response report(Guest who, long postId, String reason) {
        return api.put("/posts/" + postId + "/reports/me", Map.of("reason", reason), who.token());
    }

    private List<Map<String, Object>> reports(long postId) {
        return jdbc.queryForList("SELECT * FROM post_report WHERE post_id = ?", postId);
    }

    private static String nextNotice() throws InterruptedException {
        return NOTICES.poll(5, TimeUnit.SECONDS);
    }

    @Test
    @DisplayName("[feed AC-31] 민지가 준호의 게시물을 신고하면 누가, 무엇을, 왜, 언제 신고했는지 저장되고 게시물은 그대로 보인다")
    void report() {
        Response response = report(minji, junhosPost, "INAPPROPRIATE");

        assertThat(response.status()).isEqualTo(204);
        assertThat(reports(junhosPost)).singleElement().satisfies(row -> {
            assertThat(row.get("reporter_id")).isEqualTo(minji.id());
            assertThat(row.get("reason")).isEqualTo("INAPPROPRIATE");
            assertThat(((java.sql.Timestamp) row.get("created_at")).toInstant()).isEqualTo(clock.instant());
        });
        assertThat(api.get("/posts/" + junhosPost, minji.token()).status()).isEqualTo(200);
        assertThat(api.get("/posts/" + junhosPost, junho.token()).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("[feed AC-31] 운영자 알림에는 신고 번호만 있고 닉네임, 이유, 사진 주소는 없다")
    void noticeHasNoPersonalData() throws Exception {
        report(minji, junhosPost, "VIOLENT");

        String notice = nextNotice();
        Object reportId = reports(junhosPost).get(0).get("id");
        assertThat(notice).isNotNull().contains("신고").contains(String.valueOf(reportId));
        assertThat(notice).doesNotContain("민지", "준호", "VIOLENT", "폭력", "http", "couples/");
    }

    @Test
    @DisplayName("[feed AC-31] 알림을 보내지 못해도 신고는 저장된다")
    void savedEvenIfNoticeFails() throws Exception {
        discordStatus = 500;

        Response response = report(minji, junhosPost, "OTHER");

        assertThat(response.status()).isEqualTo(204);
        assertThat(nextNotice()).isNotNull();
        assertThat(reports(junhosPost)).hasSize(1);
    }

    @Test
    @DisplayName("[feed AC-31] 상대에게는 신고한 사실을 알리지 않는다: 준호가 보는 게시물이 신고 전과 같다")
    void authorCannotSeeReport() {
        List<String> before = api.get("/posts/" + junhosPost, junho.token()).node().propertyNames().stream().toList();

        report(minji, junhosPost, "OTHER");

        Response after = api.get("/posts/" + junhosPost, junho.token());
        assertThat(after.node().propertyNames().stream().toList()).isEqualTo(before);
        assertThat(after.node().toString().toLowerCase()).doesNotContain("report");
    }

    @Test
    @DisplayName("[feed AC-32] 내 게시물을 신고하면 403이고 저장되지 않는다")
    void reportMine() {
        Response response = report(junho, junhosPost, "OTHER");

        assertThat(response.status()).isEqualTo(403);
        assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        assertThat(reports(junhosPost)).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-32] 정해지지 않은 이유나 빈 이유는 VALIDATION_FAILED이고 저장되지 않는다")
    void unknownReason() {
        for (String reason : List.of("SPAM", "", "other")) {
            Response response = report(minji, junhosPost, reason);
            assertThat(response.status()).as(reason).isEqualTo(400);
            assertThat(response.text("code")).as(reason).isEqualTo("VALIDATION_FAILED");
        }
        Response missing = api.put("/posts/" + junhosPost + "/reports/me", Map.of(), minji.token());
        assertThat(missing.status()).isEqualTo(400);
        assertThat(reports(junhosPost)).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-33] 다시 신고하면 한 건만 남고 이유는 마지막 것이 된다. 알림은 다시 보내지 않는다")
    void reportAgain() throws Exception {
        report(minji, junhosPost, "INAPPROPRIATE");
        assertThat(nextNotice()).isNotNull();

        Response again = report(minji, junhosPost, "VIOLENT");

        assertThat(again.status()).isEqualTo(204);
        assertThat(reports(junhosPost)).singleElement()
                .satisfies(row -> assertThat(row.get("reason")).isEqualTo("VIOLENT"));
        assertThat(NOTICES.poll(1, TimeUnit.SECONDS)).isNull();
    }

    @Test
    @DisplayName("[feed AC-33] 같은 신고가 동시에 두 번 들어와도 한 건만 저장되고 알림은 한 번 간다")
    void duplicateRequest() throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        List<CompletableFuture<Response>> requests = List.of(
                CompletableFuture.supplyAsync(() -> afterLatch(start)),
                CompletableFuture.supplyAsync(() -> afterLatch(start)));
        start.countDown();

        for (CompletableFuture<Response> request : requests) {
            assertThat(request.get().status()).isEqualTo(204);
        }
        assertThat(reports(junhosPost)).hasSize(1);
        assertThat(nextNotice()).isNotNull();
        assertThat(NOTICES.poll(1, TimeUnit.SECONDS)).isNull();
    }

    @Test
    @DisplayName("[feed AC-34] 다른 커플의 게시물을 신고하면 403이고 저장되지 않는다. 커플이 아닌 사람도 403이다")
    void otherCouple() {
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        Guest single = couples.guest("혼자");

        for (Guest other : List.of(sujin, single)) {
            Response response = report(other, junhosPost, "OTHER");
            assertThat(response.status()).isEqualTo(403);
            assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        }
        assertThat(reports(junhosPost)).isEmpty();
    }

    @Test
    @DisplayName("[feed AC-34] 없는 게시물을 신고하면 404, 로그인하지 않으면 401이다")
    void missingPostAndAnonymous() {
        assertThat(report(minji, Long.MAX_VALUE, "OTHER").status()).isEqualTo(404);
        assertThat(api.put("/posts/" + junhosPost + "/reports/me", Map.of("reason", "OTHER"), null).status())
                .isEqualTo(401);
    }

    @Test
    @DisplayName("[feed AC-35] 신고한 게시물이 지워지면 신고 기록도 함께 지워진다")
    void deletedWithPost() {
        report(minji, junhosPost, "OTHER");
        assertThat(reports(junhosPost)).hasSize(1);

        assertThat(api.delete("/posts/" + junhosPost, junho.token()).status()).isEqualTo(204);

        assertThat(reports(junhosPost)).isEmpty();
    }

    private Response afterLatch(CountDownLatch latch) {
        try {
            latch.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return report(minji, junhosPost, "OTHER");
    }
}
