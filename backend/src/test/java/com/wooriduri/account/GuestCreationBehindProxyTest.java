package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.IntegrationTest;

/**
 * 운영에서는 API 서버가 Caddy(프록시) 뒤에 있다(ADR-0007). 프록시는 실제 접속 IP를 X-Forwarded-For에 담아 넘긴다.
 * 이 테스트의 요청은 127.0.0.1에서 오므로, 같은 서버 안의 프록시가 보낸 요청과 같다.
 */
class GuestCreationBehindProxyTest extends IntegrationTest {

    private static final int LIMIT_PER_HOUR = 10;

    private final HttpClient http = HttpClient.newHttpClient();

    private int createGuestFrom(String clientIp, String nickname) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/auth/guest"))
                .header("Content-Type", "application/json")
                .header("X-Forwarded-For", clientIp)
                .POST(HttpRequest.BodyPublishers.ofString("{\"nickname\":\"" + nickname + "\"}"))
                .build();
        return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    @DisplayName("[account-couple AC-4] 프록시 뒤에서는 프록시가 알려 준 실제 클라이언트 IP별로 센다")
    void countsPerForwardedClientIp() throws Exception {
        for (int i = 0; i < LIMIT_PER_HOUR; i++) {
            assertThat(createGuestFrom("203.0.113.10", "민지" + i)).isEqualTo(201);
        }

        assertThat(createGuestFrom("203.0.113.10", "민지열하나")).isEqualTo(429);
        assertThat(createGuestFrom("203.0.113.20", "준호")).isEqualTo(201);
    }
}
