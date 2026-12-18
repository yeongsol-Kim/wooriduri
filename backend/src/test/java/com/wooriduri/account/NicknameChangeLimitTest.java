package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.IntegrationTest;

/** 닉네임 변경 횟수 제한(계정 AC-7-1, 7-2). 최근 7일에 3번까지 바꿀 수 있다. */
class NicknameChangeLimitTest extends IntegrationTest {

    /** 액세스 토큰은 1시간이면 만료되므로, 시계를 며칠씩 옮긴 뒤에는 리프레시 토큰으로 새로 받는다. */
    private final class Session {
        private String access;
        private String refresh;

        Session(Response auth) {
            take(new Response(auth.status(), auth.node("tokens")));
        }

        private void take(Response tokens) {
            access = tokens.text("accessToken");
            refresh = tokens.text("refreshToken");
        }

        String access() {
            Response refreshed = api.post("/auth/refresh", Map.of("refreshToken", refresh), null);
            take(refreshed);
            return access;
        }
    }

    private Session session;

    private String createGuest(String nickname) {
        session = new Session(api.post("/auth/guest", Map.of("nickname", nickname), null));
        return session.access;
    }

    /** 시계를 옮기고 그 시각에 쓸 수 있는 토큰을 받는다. */
    private String at(Instant instant) {
        clock.setNow(instant);
        return session.access();
    }

    private String after(Duration duration) {
        return at(clock.instant().plus(duration));
    }

    private Response rename(String nickname, String access) {
        return api.patch("/me", Map.of("nickname", nickname), access);
    }

    private static int changesLeft(Response response) {
        return response.node("nicknameChangesLeft").asInt();
    }

    @Test
    @DisplayName("[account-couple AC-7-1] 최근 7일에 3번 바꿨으면 또 바꿀 때 횟수 제한 에러가 나고 닉네임은 그대로다")
    void fourthChangeWithinSevenDaysIsRejected() {
        String access = createGuest("민지");
        assertThat(rename("하나", access).status()).isEqualTo(200);
        access = after(Duration.ofDays(1));
        assertThat(rename("둘", access).status()).isEqualTo(200);
        access = after(Duration.ofDays(1));
        assertThat(rename("셋", access).status()).isEqualTo(200);

        Response response = rename("넷", access);

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("NICKNAME_CHANGE_LIMIT_EXCEEDED");
        assertThat(api.get("/me", access).text("nickname")).isEqualTo("셋");
    }

    @Test
    @DisplayName("[account-couple AC-7-1] 7일은 지금부터 거꾸로 센다. 가장 오래된 변경에서 7일이 지나면 다시 바꿀 수 있다")
    void slotFreesSevenDaysAfterOldestChange() {
        String access = createGuest("민지");
        Instant first = clock.instant();
        rename("하나", access);
        access = after(Duration.ofDays(2));
        rename("둘", access);
        rename("셋", access);

        access = at(first.plus(Duration.ofDays(7)).minusSeconds(1));
        assertThat(rename("넷", access).status()).isEqualTo(409);

        access = at(first.plus(Duration.ofDays(7)));
        Response response = rename("넷", access);
        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("nickname")).isEqualTo("넷");
    }

    @Test
    @DisplayName("[account-couple AC-7-1] 처음 만든 닉네임과 지금과 같은 닉네임으로 저장한 것은 세지 않는다")
    void creationAndSameNicknameAreNotCounted() {
        String access = createGuest("민지");
        for (int i = 0; i < 3; i++) {
            assertThat(changesLeft(rename("민지", access))).isEqualTo(3);
        }
        // 앞뒤 공백을 빼면 같은 닉네임이다
        assertThat(changesLeft(rename("  민지 ", access))).isEqualTo(3);

        assertThat(rename("하나", access).status()).isEqualTo(200);
        assertThat(rename("둘", access).status()).isEqualTo(200);
        assertThat(rename("셋", access).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("[account-couple AC-7-1] 닉네임 규칙에 맞지 않아 바뀌지 않은 것은 세지 않는다")
    void rejectedNicknameIsNotCounted() {
        String access = createGuest("민지");

        assertThat(rename("", access).status()).isEqualTo(400);

        assertThat(changesLeft(api.get("/me", access))).isEqualTo(3);
    }

    @Test
    @DisplayName("[account-couple AC-7-1] 횟수는 사람마다 따로 센다")
    void limitIsPerUser() {
        String minji = createGuest("민지");
        rename("하나", minji);
        rename("둘", minji);
        rename("셋", minji);
        String junho = createGuest("준호");

        assertThat(rename("준호짱", junho).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("[account-couple AC-7-2] 새 계정은 남은 변경 횟수가 3번이고 다시 바꿀 수 있는 시각은 없다")
    void newAccountHasThreeChangesLeft() {
        Response created = api.post("/auth/guest", Map.of("nickname", "민지"), null);
        assertThat(created.node("me", "nicknameChangesLeft").asInt()).isEqualTo(3);
        assertThat(created.node("me", "nicknameChangeAvailableAt").isNull()).isTrue();

        Response me = api.get("/me", created.text("tokens", "accessToken"));

        assertThat(changesLeft(me)).isEqualTo(3);
        assertThat(me.node("nicknameChangeAvailableAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-7-2] 1번 바꿨으면 내 정보에 남은 변경 횟수 2번이 나온다")
    void oneChangeLeavesTwo() {
        String access = createGuest("민지");

        Response renamed = rename("민지짱", access);
        assertThat(changesLeft(renamed)).isEqualTo(2);

        Response me = api.get("/me", access);
        assertThat(changesLeft(me)).isEqualTo(2);
        assertThat(me.node("nicknameChangeAvailableAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-7-2] 3번을 다 썼으면 0번과 가장 오래된 변경의 7일 뒤 시각이 나온다")
    void allUsedShowsWhenAvailable() {
        String access = createGuest("민지");
        Instant first = clock.instant();
        rename("하나", access);
        access = after(Duration.ofHours(5));
        rename("둘", access);
        access = after(Duration.ofDays(3));
        Response third = rename("셋", access);

        assertThat(changesLeft(third)).isZero();
        Response me = api.get("/me", access);
        assertThat(changesLeft(me)).isZero();
        assertThat(Instant.parse(me.text("nicknameChangeAvailableAt"))).isEqualTo(first.plus(Duration.ofDays(7)));

        access = at(first.plus(Duration.ofDays(7)));
        Response later = api.get("/me", access);
        assertThat(changesLeft(later)).isEqualTo(1);
        assertThat(later.node("nicknameChangeAvailableAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-27] 닉네임을 바꾼 적이 있어도 탈퇴하면 계정이 지워진다")
    void withdrawAfterRenaming() {
        String access = createGuest("민지");
        rename("민지짱", access);

        assertThat(api.delete("/me", access).status()).isEqualTo(204);
        assertThat(api.get("/me", access).status()).isEqualTo(401);
    }
}
