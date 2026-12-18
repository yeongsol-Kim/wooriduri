package com.wooriduri.account;

import io.swagger.v3.oas.models.media.Schema;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 계정 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 * 계약의 Me.nicknameChangesLeft는 형식 없는 integer다. springdoc은 int에 int32를 붙이므로 뺀다.
 */
@Configuration(proxyBeanMethods = false)
class AccountApiDocs {

    @Bean
    OpenApiCustomizer nicknameChangesLeftFormatCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Schema<?> me = openApi.getComponents().getSchemas().get("Me");
            if (me != null && me.getProperties() != null && me.getProperties().get("nicknameChangesLeft") != null) {
                me.getProperties().get("nicknameChangesLeft").setFormat(null);
            }
        };
    }
}
