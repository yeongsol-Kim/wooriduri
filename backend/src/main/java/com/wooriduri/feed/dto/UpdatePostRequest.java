package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

public record UpdatePostRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "앞뒤 공백을 뺀 최대 30자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "추억 날짜(기간이면 시작 날)") LocalDate startDate,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "기간의 끝 날. null이거나 startDate와 같으면 하루") LocalDate endDate,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "앞뒤 공백을 뺀 최대 50자") String place,
        @ArraySchema(arraySchema = @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "사진 순서대로의 사진 설명"),
                schema = @Schema(nullable = true, description = "앞뒤 공백을 뺀 최대 100자")) List<String> captions,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "최대 300자") String content) {
}
