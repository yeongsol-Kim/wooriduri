package com.wooriduri.couple.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record InvitePreview(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Inviter inviter,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant expiresAt) {

    @Schema(name = "InvitePreviewInviter")
    public record Inviter(
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String nickname,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String tag) {
    }
}
