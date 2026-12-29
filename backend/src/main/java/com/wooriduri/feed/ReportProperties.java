package com.wooriduri.feed;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 추억 신고 알림(피드 AC-31).
 *
 * @param webhookUrl 운영자의 Discord 웹후크 주소. 아는 사람은 누구나 글을 쓸 수 있는 비밀 값이라 환경 변수로만 넣는다.
 *                   비어 있으면 알림을 보내지 않고 로그만 남긴다
 */
@ConfigurationProperties("wooriduri.report")
public record ReportProperties(String webhookUrl) {

    boolean hasWebhook() {
        return webhookUrl != null && !webhookUrl.isBlank();
    }
}
