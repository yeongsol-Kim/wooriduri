package com.wooriduri.freetime;

import io.swagger.v3.oas.models.media.Schema;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 만날 시간 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 * 계약의 FreeTimeWeek.weekOffset은 형식 없는 integer다. springdoc은 Integer에 int32를 붙이므로 뺀다.
 */
@Configuration(proxyBeanMethods = false)
class FreeTimeApiDocs {

    @Bean
    OpenApiCustomizer freeTimeIntegerFormatCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Schema<?> week = openApi.getComponents().getSchemas().get("FreeTimeWeek");
            if (week != null && week.getProperties() != null && week.getProperties().get("weekOffset") != null) {
                week.getProperties().get("weekOffset").setFormat(null);
            }
        };
    }
}
