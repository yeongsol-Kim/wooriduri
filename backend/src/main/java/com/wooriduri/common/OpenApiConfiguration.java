package com.wooriduri.common;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.media.Schema;

/**
 * 서버 API 문서(/v3/api-docs)를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 */
@Configuration(proxyBeanMethods = false)
public class OpenApiConfiguration {

    /**
     * null일 수 있는 객체 참조를 계약의 모양(type: [object, null] + allOf: [$ref])으로 바꾼다.
     * springdoc은 이를 type: null + $ref로 내보내 계약과 달라진다(예: Me.couple).
     */
    @Bean
    OpenApiCustomizer nullableReferenceCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            for (Schema<?> schema : openApi.getComponents().getSchemas().values()) {
                Map<String, Schema> properties = schema.getProperties();
                if (properties == null) {
                    continue;
                }
                properties.replaceAll((name, property) -> toNullableAllOf(property));
            }
        };
    }

    /**
     * 계약의 Problem.status는 형식 없는 integer다. springdoc은 int에 int32를 붙이므로 뺀다.
     */
    @Bean
    OpenApiCustomizer problemStatusFormatCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Schema<?> problem = openApi.getComponents().getSchemas().get("Problem");
            if (problem != null && problem.getProperties() != null && problem.getProperties().get("status") != null) {
                problem.getProperties().get("status").setFormat(null);
            }
        };
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static Schema toNullableAllOf(Schema property) {
        Set<String> types = property.getTypes();
        if (property.get$ref() == null || types == null || !types.contains("null")) {
            return property;
        }
        Schema reference = new Schema<>();
        reference.set$ref(property.get$ref());

        Schema nullable = new Schema<>();
        nullable.setTypes(new LinkedHashSet<>(List.of("object", "null")));
        nullable.setDescription(property.getDescription());
        nullable.setAllOf(List.of(reference));
        return nullable;
    }
}
