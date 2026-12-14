package com.wooriduri.account.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateGuestRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~10자 (계정 AC-2)")
        String nickname) {
}
