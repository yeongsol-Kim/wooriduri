package com.wooriduri.feed;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

/**
 * 새 신고를 운영자의 Discord로 알린다(피드 AC-31). 신고가 저장된 뒤에 보내고 기다리지 않으므로,
 * Discord가 느리거나 죽어도 신고는 저장된다. 보내는 것은 신고 번호뿐이다. 사진, 글, 닉네임, 이유는 보내지 않는다.
 */
@Component
class ReportNotifier {

    /** 새 신고가 저장됐다. */
    record Reported(long reportId) {
    }

    private static final Logger log = LoggerFactory.getLogger(ReportNotifier.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(5);

    private final ReportProperties properties;
    private final JsonMapper jsonMapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    ReportNotifier(ReportProperties properties, JsonMapper jsonMapper) {
        this.properties = properties;
        this.jsonMapper = jsonMapper;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void onReported(Reported event) {
        long reportId = event.reportId();
        log.warn("추억 신고가 들어왔다. 신고 번호={}", reportId);
        if (!properties.hasWebhook()) {
            log.warn("REPORT_WEBHOOK_URL이 없어 신고 알림을 보내지 않는다. 신고 번호={}", reportId);
            return;
        }
        try {
            String body = jsonMapper.writeValueAsString(
                    Map.of("content", "추억 신고 1건이 들어왔어요 (신고 번호 " + reportId + ")"));
            HttpRequest request = HttpRequest.newBuilder(URI.create(properties.webhookUrl().strip()))
                    .timeout(TIMEOUT)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            http.sendAsync(request, HttpResponse.BodyHandlers.discarding())
                    .whenComplete((response, error) -> logFailure(reportId, response, error));
        } catch (RuntimeException e) {
            // 주소가 비밀 값이라 예외 메시지를 남기지 않는다(잘못된 주소가 메시지에 그대로 들어간다)
            log.error("신고 알림을 보내지 못했다. 신고 번호={}, 원인={}", reportId, e.getClass().getSimpleName());
        }
    }

    private static void logFailure(long reportId, HttpResponse<Void> response, Throwable error) {
        if (error != null) {
            log.error("신고 알림을 보내지 못했다. 신고 번호={}, 원인={}", reportId, error.getClass().getSimpleName());
        } else if (response.statusCode() / 100 != 2) {
            log.error("신고 알림을 보내지 못했다. 신고 번호={}, 상태={}", reportId, response.statusCode());
        }
    }
}
