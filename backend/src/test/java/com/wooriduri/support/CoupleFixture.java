package com.wooriduri.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;

import com.wooriduri.support.ApiClient.Response;

/**
 * 게스트, 초대, 커플을 만드는 테스트 도우미.
 */
public class CoupleFixture {

    public static final String SEOUL = "Asia/Seoul";

    private final ApiClient api;
    private final JdbcTemplate jdbc;

    public CoupleFixture(ApiClient api, JdbcTemplate jdbc) {
        this.api = api;
        this.jdbc = jdbc;
    }

    /** 게스트를 만들고 액세스 토큰을 돌려준다. */
    public Guest guest(String nickname) {
        Response response = api.post("/auth/guest", Map.of("nickname", nickname), null);
        assertThat(response.status()).as("게스트 만들기").isEqualTo(201);
        return new Guest(
                Long.parseLong(response.text("me", "id")),
                response.text("me", "nickname"),
                response.text("me", "tag"),
                response.text("tokens", "accessToken"),
                response.text("tokens", "refreshToken"));
    }

    /**
     * 리프레시 토큰으로 새 토큰을 받는다. 시계를 1시간 넘게 돌리면 액세스 토큰이 만료되므로,
     * 앱처럼 갱신한 뒤 요청한다.
     */
    public Guest refresh(Guest guest) {
        Response response = api.post("/auth/refresh", Map.of("refreshToken", guest.refreshToken()), null);
        assertThat(response.status()).as("토큰 갱신").isEqualTo(200);
        return new Guest(guest.id(), guest.nickname(), guest.tag(),
                response.text("accessToken"), response.text("refreshToken"));
    }

    public Response createInvite(Guest inviter, String timezone) {
        return api.post("/invites", Map.of("timezone", timezone), inviter.token());
    }

    /** 초대를 만들고 성공을 확인한다. */
    public Invite invite(Guest inviter) {
        Response response = createInvite(inviter, SEOUL);
        assertThat(response.status()).as("초대 만들기").isEqualTo(201);
        String link = response.text("link");
        return new Invite(response.text("code"), link, link.substring(link.lastIndexOf('/') + 1));
    }

    public Response connectWithCode(Guest who, String code) {
        return api.post("/couple/connect", Map.of("code", code), who.token());
    }

    public Response connectWithLink(Guest who, String linkToken) {
        return api.post("/couple/connect", Map.of("linkToken", linkToken), who.token());
    }

    /** 두 사람을 커플로 만든다. inviter가 초대한 사람이다. */
    public void couple(Guest inviter, Guest invitee) {
        Response response = connectWithCode(invitee, invite(inviter).code());
        assertThat(response.status()).as("커플 연결").isEqualTo(201);
    }

    /** 지금 유효한 어떤 초대와도 겹치지 않는 6자리 코드. */
    public String unusedCode() {
        for (int i = 0; i < 1_000_000; i++) {
            String code = String.format("%06d", i);
            Integer count = jdbc.queryForObject(
                    "SELECT count(*) FROM invite WHERE code = ?", Integer.class, code);
            if (count == 0) {
                return code;
            }
        }
        throw new IllegalStateException("쓰이지 않은 코드가 없다");
    }

    public record Guest(long id, String nickname, String tag, String token, String refreshToken) {
    }

    public record Invite(String code, String link, String linkToken) {
    }
}
