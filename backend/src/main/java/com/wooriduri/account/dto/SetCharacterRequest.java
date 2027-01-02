package com.wooriduri.account.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record SetCharacterRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, implementation = HairStyle.class) String hairStyle) {
}
