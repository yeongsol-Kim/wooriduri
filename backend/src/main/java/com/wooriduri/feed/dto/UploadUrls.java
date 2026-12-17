package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;

public record UploadUrls(@Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<Item> items) {

    public record Item(
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long photoId,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "이 주소로 JPEG를 PUT 한다") String uploadUrl,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant expiresAt) {
    }
}
