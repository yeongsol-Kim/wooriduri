package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateUploadUrlsRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, minimum = "1", maximum = "20") Integer count) {
}
