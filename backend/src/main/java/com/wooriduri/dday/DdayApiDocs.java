package com.wooriduri.dday;

import io.swagger.v3.oas.models.media.Schema;
import java.util.List;
import java.util.Map;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 D-day 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 * 계약의 정수 칸은 형식 없는 integer다. springdoc은 Integer에 int32를 붙이므로 뺀다.
 */
@Configuration(proxyBeanMethods = false)
class DdayApiDocs {

    private static final Map<String, List<String>> PLAIN_INTEGERS = Map.of(
            "Dday", List.of("dayCount"),
            "Anniversary", List.of("number", "daysLeft"));

    @Bean
    OpenApiCustomizer ddayIntegerFormatCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Map<String, Schema> schemas = openApi.getComponents().getSchemas();
            PLAIN_INTEGERS.forEach((name, properties) -> {
                Schema<?> schema = schemas.get(name);
                if (schema == null || schema.getProperties() == null) {
                    return;
                }
                for (String property : properties) {
                    if (schema.getProperties().get(property) != null) {
                        schema.getProperties().get(property).setFormat(null);
                    }
                }
            });
        };
    }
}
