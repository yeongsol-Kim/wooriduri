package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReportPostRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, allowableValues = {"INAPPROPRIATE", "VIOLENT", "OTHER"})
        String reason) {
}
