package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.IntegrationTest;

class GuestAccountTest extends IntegrationTest {

    private Response createGuest(String nickname) {
        return api.post("/auth/guest", Map.of("nickname", nickname), null);
    }

    private int userCount() {
        return jdbc.queryForObject("SELECT count(*) FROM users", Integer.class);
    }

    @Test
    @DisplayName("[account-couple AC-1] 닉네임으로 게스트 계정을 만들면 태그가 붙고 두 토큰을 받는다")
    void createGuestWithNickname() {
        tags.willReturn("4821");

        Response response = createGuest("민지");

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("me", "nickname")).isEqualTo("민지");
        assertThat(response.text("me", "tag")).isEqualTo("4821");
        assertThat(response.node("me", "couple").isNull()).isTrue();
        assertThat(response.text("tokens", "accessToken")).isNotBlank();
        assertThat(response.text("tokens", "refreshToken")).isNotBlank();

        Response me = api.get("/me", response.text("tokens", "accessToken"));
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.text("id")).isEqualTo(response.text("me", "id"));
        assertThat(me.text("nickname")).isEqualTo("민지");
        assertThat(me.text("tag")).isEqualTo("4821");
    }

    @Test
    @DisplayName("[account-couple AC-1] 토큰 유효기간은 액세스 1시간, 리프레시 90일이다")
    void tokenLifetimes() {
        Response response = createGuest("민지");

        assertThat(response.text("tokens", "accessTokenExpiresAt"))
                .isEqualTo(clock.instant().plus(Duration.ofHours(1)).toString());
        assertThat(response.text("tokens", "refreshTokenExpiresAt"))
                .isEqualTo(clock.instant().plus(Duration.ofDays(90)).toString());
    }

    @Test
    @DisplayName("[account-couple AC-1] 닉네임의 앞뒤 공백은 빼고 저장한다")
    void nicknameIsTrimmed() {
        Response response = createGuest("  민지  ");

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("me", "nickname")).isEqualTo("민지");
    }

    @Test
    @DisplayName("[account-couple AC-2] 앞뒤 공백을 뺀 10자 닉네임은 만들 수 있다")
    void tenCharacterNicknameIsAllowed() {
        Response response = createGuest("가나다라마바사아자차");

        assertThat(response.status()).isEqualTo(201);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "가나다라마바사아자차카"})
    @DisplayName("[account-couple AC-2] 빈 값, 공백만, 11자 이상 닉네임은 에러가 나고 계정이 만들어지지 않는다")
    void invalidNicknameIsRejected(String nickname) {
        int before = userCount();

        Response response = createGuest(nickname);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(response.node("fieldErrors").get(0).get("field").asString()).isEqualTo("nickname");
        assertThat(userCount()).isEqualTo(before);
    }

    @Test
    @DisplayName("[account-couple AC-2] 닉네임이 없는 요청은 에러가 나고 계정이 만들어지지 않는다")
    void missingNicknameIsRejected() {
        int before = userCount();

        Response response = api.post("/auth/guest", Map.of(), null);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(userCount()).isEqualTo(before);
    }

    @Test
    @DisplayName("[account-couple AC-3] 같은 닉네임으로 시작하면 다른 태그가 붙은 새 계정이 만들어진다")
    void sameNicknameGetsDifferentTag() {
        tags.willReturn("1111", "1111", "2222");

        Response first = createGuest("같은이름");
        Response second = createGuest("같은이름");

        assertThat(first.status()).isEqualTo(201);
        assertThat(second.status()).isEqualTo(201);
        assertThat(first.text("me", "tag")).isEqualTo("1111");
        assertThat(second.text("me", "tag")).isEqualTo("2222");
        assertThat(second.text("me", "id")).isNotEqualTo(first.text("me", "id"));
    }

    @Test
    @DisplayName("[account-couple AC-5] 리프레시 토큰으로 갱신하면 새 액세스 토큰과 새 리프레시 토큰을 받는다")
    void refreshIssuesNewTokens() {
        Response created = createGuest("민지");
        String oldRefresh = created.text("tokens", "refreshToken");
        clock.advance(Duration.ofHours(2));

        Response refreshed = api.post("/auth/refresh", Map.of("refreshToken", oldRefresh), null);

        assertThat(refreshed.status()).isEqualTo(200);
        assertThat(refreshed.text("refreshToken")).isNotBlank().isNotEqualTo(oldRefresh);
        assertThat(refreshed.text("accessTokenExpiresAt"))
                .isEqualTo(clock.instant().plus(Duration.ofHours(1)).toString());
        assertThat(refreshed.text("refreshTokenExpiresAt"))
                .isEqualTo(clock.instant().plus(Duration.ofDays(90)).toString());

        Response me = api.get("/me", refreshed.text("accessToken"));
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.text("id")).isEqualTo(created.text("me", "id"));
    }

    @Test
    @DisplayName("[account-couple AC-5] 갱신에 쓴 이전 리프레시 토큰은 더 이상 쓸 수 없다")
    void oldRefreshTokenCannotBeReused() {
        String oldRefresh = createGuest("민지").text("tokens", "refreshToken");
        api.post("/auth/refresh", Map.of("refreshToken", oldRefresh), null);

        Response reused = api.post("/auth/refresh", Map.of("refreshToken", oldRefresh), null);

        assertThat(reused.status()).isEqualTo(401);
        assertThat(reused.text("code")).isEqualTo("UNAUTHORIZED");
    }

    @Test
    @DisplayName("[account-couple AC-6] 만료된 리프레시 토큰으로 갱신하면 401이다")
    void expiredRefreshTokenIsRejected() {
        String refresh = createGuest("민지").text("tokens", "refreshToken");
        clock.advance(Duration.ofDays(90).plusSeconds(1));

        Response response = api.post("/auth/refresh", Map.of("refreshToken", refresh), null);

        assertThat(response.status()).isEqualTo(401);
        assertThat(response.text("code")).isEqualTo("UNAUTHORIZED");
    }

    @Test
    @DisplayName("[account-couple AC-6] 위조된 리프레시 토큰으로 갱신하면 401이다")
    void forgedRefreshTokenIsRejected() {
        Response response = api.post("/auth/refresh", Map.of("refreshToken", "forged-token"), null);

        assertThat(response.status()).isEqualTo(401);
        assertThat(response.text("code")).isEqualTo("UNAUTHORIZED");
    }

    @Test
    @DisplayName("[account-couple AC-6] 액세스 토큰이 만료되면 401이다")
    void expiredAccessTokenIsRejected() {
        String access = createGuest("민지").text("tokens", "accessToken");
        clock.advance(Duration.ofHours(1).plusSeconds(1));

        Response response = api.get("/me", access);

        assertThat(response.status()).isEqualTo(401);
        assertThat(response.text("code")).isEqualTo("UNAUTHORIZED");
    }

    @Test
    @DisplayName("[account-couple AC-6] 토큰 없이 내 정보를 부르면 401이다")
    void missingAccessTokenIsRejected() {
        Response response = api.get("/me", null);

        assertThat(response.status()).isEqualTo(401);
        assertThat(response.text("code")).isEqualTo("UNAUTHORIZED");
    }

    @Test
    @DisplayName("[account-couple AC-7] 닉네임을 바꾸면 태그는 그대로다")
    void changeNicknameKeepsTag() {
        tags.willReturn("4821");
        String access = createGuest("민지").text("tokens", "accessToken");

        Response response = api.patch("/me", Map.of("nickname", "민지짱"), access);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("nickname")).isEqualTo("민지짱");
        assertThat(response.text("tag")).isEqualTo("4821");
    }

    @Test
    @DisplayName("[account-couple AC-7] 바꾼 닉네임과 태그 조합이 이미 있으면 새 태그가 붙는다")
    void changeNicknameToTakenCombinationGetsNewTag() {
        tags.willReturn("3333", "3333", "4444");
        createGuest("바꿀이름");
        String access = createGuest("원래이름").text("tokens", "accessToken");

        Response response = api.patch("/me", Map.of("nickname", "바꿀이름"), access);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("nickname")).isEqualTo("바꿀이름");
        assertThat(response.text("tag")).isEqualTo("4444");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "가나다라마바사아자차카"})
    @DisplayName("[account-couple AC-7] 닉네임 규칙에 맞지 않으면 에러가 나고 닉네임이 바뀌지 않는다")
    void invalidNewNicknameIsRejected(String nickname) {
        String access = createGuest("민지").text("tokens", "accessToken");

        Response response = api.patch("/me", Map.of("nickname", nickname), access);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(api.get("/me", access).text("nickname")).isEqualTo("민지");
    }
}
