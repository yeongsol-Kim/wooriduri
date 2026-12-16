package com.wooriduri.schedule;

import com.wooriduri.schedule.dto.ScheduleFields;
import io.swagger.v3.oas.models.media.Schema;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 서버 API 문서의 일정 스키마를 openapi.yaml과 같은 모양으로 맞춘다(ADR-0005).
 *
 * <p>계약은 일정 입력·응답을 allOf: [ScheduleFields, 나머지 칸]으로 쓴다. 자바 레코드는 상속이 없어서 springdoc은
 * 칸을 한 덩어리로 내보낸다. 여기서 칸을 ScheduleFields에 속한 것과 나머지로 나눌 뿐, 칸을 더하거나 빼지 않는다.
 * 레코드에 칸이 빠지거나 모양이 다르면 계약 검사에서 그대로 드러난다.
 */
@Configuration(proxyBeanMethods = false)
class ScheduleApiDocs {

    private static final List<String> COMPOSED = List.of("ScheduleInput", "UpdateScheduleRequest", "Schedule");

    @Bean
    OpenApiCustomizer scheduleFieldsAllOfCustomizer() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            Map<String, Schema> schemas = openApi.getComponents().getSchemas();
            for (String name : COMPOSED) {
                Schema<?> flat = schemas.get(name);
                if (flat != null && flat.getProperties() != null) {
                    schemas.put(name, splitScheduleFields(flat));
                }
            }
        };
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static Schema splitScheduleFields(Schema<?> flat) {
        Schema fields = objectSchema();
        Schema rest = objectSchema();
        flat.getProperties().forEach((property, schema) ->
                (ScheduleFields.NAMES.contains(property) ? fields : rest).addProperty(property, schema));
        if (flat.getRequired() != null) {
            flat.getRequired().forEach(property ->
                    (ScheduleFields.NAMES.contains(property) ? fields : rest).addRequiredItem(property));
        }

        Map<String, Schema> restProperties = rest.getProperties();
        // 계약의 version은 형식 없는 integer다. springdoc은 Integer에 int32를 붙이므로 뺀다
        if (restProperties.get("version") != null) {
            restProperties.get("version").setFormat(null);
        }
        // 계약의 owner는 allOf: [UserSummary]다. springdoc은 $ref 하나로 내보낸다
        if (restProperties.get("owner") != null && restProperties.get("owner").get$ref() != null) {
            Schema owner = restProperties.get("owner");
            Schema reference = new Schema<>();
            reference.set$ref(owner.get$ref());
            Schema wrapped = new Schema<>();
            wrapped.setDescription(owner.getDescription());
            wrapped.setAllOf(List.of(reference));
            restProperties.put("owner", wrapped);
        }

        Schema composed = new Schema<>();
        composed.setDescription(flat.getDescription());
        composed.setAllOf(List.of(fields, rest));
        return composed;
    }

    @SuppressWarnings("rawtypes")
    private static Schema objectSchema() {
        Schema schema = new Schema<>();
        schema.setTypes(new LinkedHashSet<>(List.of("object")));
        return schema;
    }
}
