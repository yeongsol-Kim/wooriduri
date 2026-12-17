package com.wooriduri.feed;

import io.swagger.v3.oas.models.media.Schema;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 피드 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 * 계약의 CreateUploadUrlsRequest.count는 형식 없는 integer다. springdoc은 Integer에 int32를 붙이므로 뺀다.
 */
@Configuration(proxyBeanMethods = false)
class FeedApiDocs {

    @Bean
    OpenApiCustomizer uploadUrlCountFormatCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Schema<?> request = openApi.getComponents().getSchemas().get("CreateUploadUrlsRequest");
            if (request != null && request.getProperties() != null && request.getProperties().get("count") != null) {
                request.getProperties().get("count").setFormat(null);
            }
        };
    }
}
