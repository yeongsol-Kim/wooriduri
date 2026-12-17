package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

public record CreatePostRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "올린 사진과 설명. 순서대로 보인다. 1~20장") List<PostPhotoInput> photos,
        @Schema(nullable = true, description = "앞뒤 공백을 뺀 최대 30자") String title,
        @Schema(nullable = true, description = "추억 날짜(기간이면 시작 날). 없으면 커플 시간대의 오늘") LocalDate startDate,
        @Schema(nullable = true, description = "기간의 끝 날") LocalDate endDate,
        @Schema(nullable = true, description = "앞뒤 공백을 뺀 최대 50자") String place,
        @Schema(nullable = true, description = "최대 300자") String content) {
}
