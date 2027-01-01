package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;

/** 홈의 방에 서 있는 내 캐릭터 (계정 AC-33~36). */
class CharacterTest extends IntegrationTest {

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    private Response choose(Guest who, Object hairStyle) {
        return api.put("/me/character", Map.of("hairStyle", hairStyle), who.token());
    }

    private String myHair(Guest who) {
        return api.get("/me", who.token()).text("hairStyle");
    }

    @Test
    @DisplayName("[account-couple AC-33] 캐릭터를 고른 적이 없으면 짧은 머리다")
    void defaultIsShortHair() {
        Response created = api.post("/auth/guest", Map.of("nickname", "민지"), null);

        assertThat(created.text("me", "hairStyle")).isEqualTo("SHORT");
        assertThat(api.get("/me", created.text("tokens", "accessToken")).text("hairStyle")).isEqualTo("SHORT");
    }

    @ParameterizedTest
    @ValueSource(strings = {"SHORT", "PART", "CURLY", "BOB", "LONG", "PONY"})
    @DisplayName("[account-couple AC-34] 여섯 가지 머리 모양 중 하나를 고르면 저장된다")
    void chooseHairStyle(String hairStyle) {
        Guest minji = fixture.guest("민지");

        Response response = choose(minji, hairStyle);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("hairStyle")).isEqualTo(hairStyle);
        assertThat(myHair(minji)).isEqualTo(hairStyle);
    }

    @Test
    @DisplayName("[account-couple AC-34] 머리 모양은 여러 번 바꿔도 막히지 않고, 남은 닉네임 변경 횟수도 그대로다")
    void changingIsNotLimited() {
        Guest minji = fixture.guest("민지");

        for (String hairStyle : new String[] {"LONG", "BOB", "PONY", "CURLY", "LONG"}) {
            assertThat(choose(minji, hairStyle).status()).isEqualTo(200);
        }

        Response me = api.get("/me", minji.token());
        assertThat(me.text("hairStyle")).isEqualTo("LONG");
        assertThat(me.node("nicknameChangesLeft").asInt()).isEqualTo(3);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "long", "BALD", "0"})
    @DisplayName("[account-couple AC-35] 여섯 가지가 아닌 값이면 입력 규칙 에러가 나고 그대로다")
    void unknownHairStyleIsRejected(String hairStyle) {
        Guest minji = fixture.guest("민지");
        choose(minji, "LONG");

        Response response = choose(minji, hairStyle);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(response.node("fieldErrors").get(0).get("field").asString()).isEqualTo("hairStyle");
        assertThat(myHair(minji)).isEqualTo("LONG");
    }

    @Test
    @DisplayName("[account-couple AC-35] 머리 모양이 없는 요청은 입력 규칙 에러가 나고 그대로다")
    void missingHairStyleIsRejected() {
        Guest minji = fixture.guest("민지");
        choose(minji, "LONG");

        Response response = api.put("/me/character", Map.of(), minji.token());

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(myHair(minji)).isEqualTo("LONG");
    }

    @Test
    @DisplayName("[account-couple AC-36] 내가 바꾼 머리 모양이 연인에게도 보이고, 연인의 것은 바뀌지 않는다")
    void partnerSeesMyHairStyle() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);

        choose(minji, "LONG");

        Response junhoMe = api.get("/me", junho.token());
        assertThat(junhoMe.text("couple", "partnerHairStyle")).isEqualTo("LONG");
        assertThat(junhoMe.text("hairStyle")).isEqualTo("SHORT");
        Response minjiMe = api.get("/me", minji.token());
        assertThat(minjiMe.text("hairStyle")).isEqualTo("LONG");
        assertThat(minjiMe.text("couple", "partnerHairStyle")).isEqualTo("SHORT");
    }

    @Test
    @DisplayName("[account-couple AC-36] 연결을 해제하면 상대의 머리 모양을 보내지 않는다")
    void notSentAfterUnlink() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        choose(minji, "LONG");

        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        assertThat(api.get("/me", junho.token()).node("couple").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-34] 로그인하지 않으면 바꿀 수 없다")
    void loginIsRequired() {
        assertThat(api.put("/me/character", Map.of("hairStyle", "LONG"), null).status()).isEqualTo(401);
    }
}
