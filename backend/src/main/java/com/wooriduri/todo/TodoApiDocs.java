package com.wooriduri.todo;

import io.swagger.v3.oas.models.media.Schema;
import java.util.List;
import java.util.Map;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 할 일 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 *
 * <p>계약의 owner는 설명을 붙이려고 allOf: [UserSummary]로 쓴다. springdoc은 $ref 하나로 내보내므로 감싸기만 한다.
 * 칸을 더하거나 빼지 않는다.
 */
@Configuration(proxyBeanMethods = false)
class TodoApiDocs {

    @Bean
    OpenApiCustomizer todoOwnerAllOfCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Schema<?> todo = openApi.getComponents().getSchemas().get("Todo");
            if (todo != null && todo.getProperties() != null) {
                wrapOwner(todo.getProperties());
            }
        };
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void wrapOwner(Map<String, Schema> properties) {
        Schema owner = properties.get("owner");
        if (owner == null || owner.get$ref() == null) {
            return;
        }
        Schema reference = new Schema<>();
        reference.set$ref(owner.get$ref());
        Schema wrapped = new Schema<>();
        wrapped.setDescription(owner.getDescription());
        wrapped.setAllOf(List.of(reference));
        properties.put("owner", wrapped);
    }
}
