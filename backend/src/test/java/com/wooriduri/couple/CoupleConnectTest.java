package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.CoupleFixture.Invite;
import com.wooriduri.support.IntegrationTest;

class CoupleConnectTest extends IntegrationTest {

    private static final int WRONG_CODE_LIMIT = 5;

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    private boolean isCouple(Guest guest) {
        return !api.get("/me", guest.token()).node("couple").isNull();
    }

    @Test
    @DisplayName("[account-couple AC-10] 초대 코드를 입력하면 둘은 커플이 되고, 커플 시간대는 초대를 만들 때의 시간대다")
    void connectWithCode() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Response invite = fixture.createInvite(minji, "America/New_York");

        Response response = fixture.connectWithCode(junho, invite.text("code"));

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("me", "id")).isEqualTo(Long.toString(junho.id()));
        assertThat(response.text("me", "nickname")).isEqualTo("준호");
        assertThat(response.text("me", "tag")).isEqualTo(junho.tag());
        assertThat(response.text("me", "role")).isEqualTo("INVITEE");
        assertThat(response.text("partner", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(response.text("partner", "role")).isEqualTo("INVITER");
        assertThat(response.text("timezone")).isEqualTo("America/New_York");
        assertThat(response.node("startedOn").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-10] 연결되면 두 사람 모두 내 정보와 커플 정보에서 서로를 본다")
    void bothSeeTheCouple() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");

        fixture.couple(minji, junho);

        Response minjiMe = api.get("/me", minji.token());
        assertThat(minjiMe.text("couple", "me", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(minjiMe.text("couple", "me", "role")).isEqualTo("INVITER");
        assertThat(minjiMe.text("couple", "partner", "id")).isEqualTo(Long.toString(junho.id()));
        assertThat(minjiMe.text("couple", "partner", "role")).isEqualTo("INVITEE");

        Response junhoCouple = api.get("/couple", junho.token());
        assertThat(junhoCouple.status()).isEqualTo(200);
        assertThat(junhoCouple.text("me", "id")).isEqualTo(Long.toString(junho.id()));
        assertThat(junhoCouple.text("partner", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(junhoCouple.text("partner", "nickname")).isEqualTo("민지");
        assertThat(junhoCouple.text("timezone")).isEqualTo(CoupleFixture.SEOUL);
    }

    @Test
    @DisplayName("[account-couple AC-10] 연결되면 쓴 초대와 두 사람의 다른 초대가 모두 무효가 된다")
    void connectionRevokesAllInvitesOfBoth() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest hyunwoo = fixture.guest("현우");
        Invite minjiInvite = fixture.invite(minji);
        Invite junhoInvite = fixture.invite(junho);

        assertThat(fixture.connectWithCode(junho, minjiInvite.code()).status()).isEqualTo(201);

        assertThat(api.get("/invites/current", minji.token()).status()).isEqualTo(404);
        assertThat(api.get("/invites/current", junho.token()).status()).isEqualTo(404);
        Response usedInvite = fixture.connectWithCode(hyunwoo, minjiInvite.code());
        assertThat(usedInvite.status()).isEqualTo(404);
        assertThat(usedInvite.text("code")).isEqualTo("INVITE_INVALID");
        Response otherInvite = fixture.connectWithLink(hyunwoo, junhoInvite.linkToken());
        assertThat(otherInvite.status()).isEqualTo(404);
        assertThat(otherInvite.text("code")).isEqualTo("INVITE_INVALID");
    }

    @Test
    @DisplayName("[account-couple AC-11] 초대 링크로 연결하면 코드로 연결한 것과 같다")
    void connectWithLink() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);

        Response response = fixture.connectWithLink(junho, invite.linkToken());

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("me", "role")).isEqualTo("INVITEE");
        assertThat(response.text("partner", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(isCouple(minji)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-11] 코드와 링크를 둘 다 보내거나 둘 다 안 보내면 400이다")
    void connectNeedsExactlyOneOfCodeOrLink() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);

        Response both = api.post("/couple/connect",
                Map.of("code", invite.code(), "linkToken", invite.linkToken()), junho.token());
        Response neither = api.post("/couple/connect", Map.of(), junho.token());

        assertThat(both.status()).isEqualTo(400);
        assertThat(both.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(neither.status()).isEqualTo(400);
        assertThat(neither.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(isCouple(junho)).isFalse();
    }

    @Test
    @DisplayName("[account-couple AC-13] 만든 지 24시간이 지난 코드를 입력하면 410 INVITE_EXPIRED이고 연결되지 않는다")
    void expiredCodeIsRejected() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        clock.advance(Duration.ofHours(24).plusSeconds(1));
        junho = fixture.refresh(junho);
        minji = fixture.refresh(minji);

        Response response = fixture.connectWithCode(junho, invite.code());

        assertThat(response.status()).isEqualTo(410);
        assertThat(response.text("code")).isEqualTo("INVITE_EXPIRED");
        assertThat(isCouple(junho)).isFalse();
        assertThat(isCouple(minji)).isFalse();
    }

    @Test
    @DisplayName("[account-couple AC-13] 24시간이 되기 직전의 코드로는 연결된다")
    void codeJustBeforeExpiryWorks() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        clock.advance(Duration.ofHours(24).minusSeconds(1));
        junho = fixture.refresh(junho);

        Response response = fixture.connectWithCode(junho, invite.code());

        assertThat(response.status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-14] 이미 쓰인 코드를 입력하면 404 INVITE_INVALID이고 연결되지 않는다")
    void usedCodeIsRejected() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest hyunwoo = fixture.guest("현우");
        Invite invite = fixture.invite(minji);
        assertThat(fixture.connectWithCode(junho, invite.code()).status()).isEqualTo(201);

        Response response = fixture.connectWithCode(hyunwoo, invite.code());

        assertThat(response.status()).isEqualTo(404);
        assertThat(response.text("code")).isEqualTo("INVITE_INVALID");
        assertThat(isCouple(hyunwoo)).isFalse();
    }

    @Test
    @DisplayName("[account-couple AC-14] 없는 코드를 입력하면 404 INVITE_INVALID다")
    void unknownCodeIsRejected() {
        Guest junho = fixture.guest("준호");

        Response response = fixture.connectWithCode(junho, fixture.unusedCode());

        assertThat(response.status()).isEqualTo(404);
        assertThat(response.text("code")).isEqualTo("INVITE_INVALID");
    }

    @Test
    @DisplayName("[account-couple AC-15] 내 코드를 내가 입력하면 400 INVITE_SELF이고 초대는 그대로 유효하다")
    void ownCodeIsRejected() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);

        Response response = fixture.connectWithCode(minji, invite.code());

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("INVITE_SELF");
        assertThat(isCouple(minji)).isFalse();
        assertThat(fixture.connectWithCode(junho, invite.code()).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-16] 이미 커플인 사람이 다른 코드를 입력하면 409 ALREADY_IN_COUPLE이고 기존 커플은 그대로다")
    void coupleCannotConnectAgain() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest sujin = fixture.guest("수진");
        fixture.couple(minji, junho);
        Invite sujinInvite = fixture.invite(sujin);

        Response response = fixture.connectWithCode(junho, sujinInvite.code());

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("ALREADY_IN_COUPLE");
        assertThat(api.get("/couple", junho.token()).text("partner", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(isCouple(sujin)).isFalse();
    }

    @Test
    @DisplayName("[account-couple AC-16] 두 사람이 서로의 코드를 동시에 입력해도 커플은 하나만 생긴다")
    void crossConnectingAtTheSameTimeMakesOneCouple() throws Exception {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite minjiInvite = fixture.invite(minji);
        Invite junhoInvite = fixture.invite(junho);

        List<Response> responses = runAtTheSameTime(List.of(
                () -> fixture.connectWithCode(junho, minjiInvite.code()),
                () -> fixture.connectWithCode(minji, junhoInvite.code())));

        assertThat(responses).filteredOn(r -> r.status() == 201).hasSize(1);
        assertThat(responses).filteredOn(r -> r.status() != 201)
                .allSatisfy(r -> assertThat(r.status()).isIn(404, 409));
        assertThat(api.get("/couple", minji.token()).text("partner", "id")).isEqualTo(Long.toString(junho.id()));
        assertThat(api.get("/couple", junho.token()).text("partner", "id")).isEqualTo(Long.toString(minji.id()));
        assertThat(jdbc.queryForObject(
                "SELECT count(DISTINCT couple_id) FROM users WHERE id IN (?, ?)", Integer.class,
                minji.id(), junho.id())).isEqualTo(1);
    }

    @Test
    @DisplayName("[account-couple AC-17] 1분 안에 틀린 코드를 5번 입력하면 6번째는 맞는 코드여도 429이고 연결되지 않는다")
    void sixthCodeAfterFiveWrongIsRejected() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        String wrong = fixture.unusedCode();
        for (int i = 0; i < WRONG_CODE_LIMIT; i++) {
            assertThat(fixture.connectWithCode(junho, wrong).status()).isEqualTo(404);
        }

        Response response = fixture.connectWithCode(junho, invite.code());

        assertThat(response.status()).isEqualTo(429);
        assertThat(response.text("code")).isEqualTo("TOO_MANY_REQUESTS");
        assertThat(isCouple(junho)).isFalse();
    }

    @Test
    @DisplayName("[account-couple AC-17] 틀린 코드가 4번이면 다음 맞는 코드로 연결된다")
    void fourWrongCodesStillAllowConnecting() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        String wrong = fixture.unusedCode();
        for (int i = 0; i < WRONG_CODE_LIMIT - 1; i++) {
            fixture.connectWithCode(junho, wrong);
        }

        assertThat(fixture.connectWithCode(junho, invite.code()).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-17] 틀린 코드를 입력한 지 1분이 지나면 다시 입력할 수 있다")
    void canTryAgainAfterAMinute() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        String wrong = fixture.unusedCode();
        for (int i = 0; i < WRONG_CODE_LIMIT; i++) {
            fixture.connectWithCode(junho, wrong);
        }
        clock.advance(Duration.ofMinutes(1).plusSeconds(1));

        assertThat(fixture.connectWithCode(junho, invite.code()).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-17] 만료된 코드와 무효가 된 코드도 틀린 코드로 센다")
    void expiredAndRevokedCodesCountAsWrong() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest sujin = fixture.guest("수진");
        Invite revoked = fixture.invite(minji);
        fixture.invite(minji);
        Invite expired = fixture.invite(sujin);
        clock.advance(Duration.ofHours(24).plusSeconds(1));
        junho = fixture.refresh(junho);
        minji = fixture.refresh(minji);
        for (int i = 0; i < 3; i++) {
            assertThat(fixture.connectWithCode(junho, revoked.code()).status()).isEqualTo(404);
        }
        for (int i = 0; i < 2; i++) {
            assertThat(fixture.connectWithCode(junho, expired.code()).status()).isEqualTo(410);
        }
        Invite fresh = fixture.invite(minji);

        assertThat(fixture.connectWithCode(junho, fresh.code()).status()).isEqualTo(429);
    }

    @Test
    @DisplayName("[account-couple AC-17] 내 코드 입력(INVITE_SELF)과 이미 커플(409)은 틀린 코드로 세지 않는다")
    void selfAndAlreadyCoupledDoNotCount() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite own = fixture.invite(junho);
        for (int i = 0; i < WRONG_CODE_LIMIT; i++) {
            assertThat(fixture.connectWithCode(junho, own.code()).status()).isEqualTo(400);
        }

        assertThat(fixture.connectWithCode(junho, fixture.invite(minji).code()).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-17] 틀린 코드 제한은 사람마다 따로 센다")
    void limitIsPerUser() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest hyunwoo = fixture.guest("현우");
        Invite invite = fixture.invite(minji);
        String wrong = fixture.unusedCode();
        for (int i = 0; i < WRONG_CODE_LIMIT; i++) {
            fixture.connectWithCode(junho, wrong);
        }

        assertThat(fixture.connectWithCode(hyunwoo, invite.code()).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-18] 두 사람이 같은 코드를 동시에 입력하면 한 명만 커플이 되고 다른 한 명은 404 INVITE_INVALID다")
    void onlyOneOfTwoSimultaneousConnectionsWins() throws Exception {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest hyunwoo = fixture.guest("현우");
        Invite invite = fixture.invite(minji);

        List<Response> responses = runAtTheSameTime(List.of(
                () -> fixture.connectWithCode(junho, invite.code()),
                () -> fixture.connectWithCode(hyunwoo, invite.code())));

        assertThat(responses).filteredOn(r -> r.status() == 201).hasSize(1);
        assertThat(responses).filteredOn(r -> r.status() == 404).hasSize(1)
                .allSatisfy(r -> assertThat(r.text("code")).isEqualTo("INVITE_INVALID"));
        assertThat(isCouple(junho) ^ isCouple(hyunwoo)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-23] 커플이 아닌 사람이 커플 정보를 보면 409 COUPLE_REQUIRED다")
    void notCoupleCannotSeeCouple() {
        Guest minji = fixture.guest("민지");

        Response response = api.get("/couple", minji.token());

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("COUPLE_REQUIRED");
    }

    private static List<Response> runAtTheSameTime(List<Callable<Response>> tasks) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(tasks.size());
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Response>> futures = new ArrayList<>();
            for (Callable<Response> task : tasks) {
                futures.add(executor.submit(() -> {
                    start.await();
                    return task.call();
                }));
            }
            start.countDown();
            List<Response> responses = new ArrayList<>();
            for (Future<Response> future : futures) {
                responses.add(future.get());
            }
            return responses;
        } finally {
            executor.shutdownNow();
        }
    }
}
