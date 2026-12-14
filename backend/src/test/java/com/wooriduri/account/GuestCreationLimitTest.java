package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.IntegrationTest;

class GuestCreationLimitTest extends IntegrationTest {

    private static final int LIMIT_PER_HOUR = 10;

    private Response createGuest(String nickname) {
        return api.post("/auth/guest", Map.of("nickname", nickname), null);
    }

    private int userCount() {
        return jdbc.queryForObject("SELECT count(*) FROM users", Integer.class);
    }

    private void createGuests(int count) {
        for (int i = 0; i < count; i++) {
            assertThat(createGuest("게스트" + i).status()).isEqualTo(201);
        }
    }

    @Test
    @DisplayName("[account-couple AC-4] 같은 IP에서 1시간 안에 10개를 만들면 11번째는 429이고 계정이 만들어지지 않는다")
    void eleventhGuestWithinAnHourIsRejected() {
        createGuests(LIMIT_PER_HOUR);
        int before = userCount();

        Response response = createGuest("열한번째");

        assertThat(response.status()).isEqualTo(429);
        assertThat(response.text("code")).isEqualTo("TOO_MANY_REQUESTS");
        assertThat(userCount()).isEqualTo(before);
    }

    @Test
    @DisplayName("[account-couple AC-4] 10개를 다 쓰기 전에는 1시간 안이라도 만들 수 있다")
    void tenthGuestWithinAnHourIsAllowed() {
        createGuests(LIMIT_PER_HOUR - 1);
        clock.advance(Duration.ofMinutes(59));

        Response response = createGuest("열번째");

        assertThat(response.status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-4] 가장 오래된 생성에서 1시간이 지나면 다시 만들 수 있다")
    void canCreateAgainAfterAnHour() {
        createGuests(LIMIT_PER_HOUR);
        clock.advance(Duration.ofHours(1).plusSeconds(1));

        Response response = createGuest("한시간뒤");

        assertThat(response.status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-4] 1시간은 정각이 아니라 생성 시각부터 센다: 30분 간격으로 나눠 만들어도 1시간 안에 10개면 막힌다")
    void windowSlidesFromEachCreation() {
        createGuests(5);
        clock.advance(Duration.ofMinutes(30));
        createGuests(5);
        clock.advance(Duration.ofMinutes(29));

        Response response = createGuest("막힘");

        assertThat(response.status()).isEqualTo(429);
    }

    @Test
    @DisplayName("[account-couple AC-4] 닉네임이 틀려 만들어지지 않은 요청은 10개에 세지 않는다")
    void rejectedNicknamesDoNotCount() {
        for (int i = 0; i < LIMIT_PER_HOUR; i++) {
            assertThat(createGuest("   ").status()).isEqualTo(400);
        }

        Response response = createGuest("정상");

        assertThat(response.status()).isEqualTo(201);
    }
}
