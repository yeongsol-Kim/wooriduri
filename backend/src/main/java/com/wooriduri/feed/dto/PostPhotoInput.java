package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record PostPhotoInput(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "업로드 URL로 올린 사진") Long photoId,
        @Schema(nullable = true, description = "사진 설명. 앞뒤 공백을 뺀 최대 100자") String caption) {
}
