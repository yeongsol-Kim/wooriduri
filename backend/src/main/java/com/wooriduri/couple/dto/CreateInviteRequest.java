package com.wooriduri.couple.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateInviteRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "IANA 시간대 이름. 연결되면 커플 시간대가 된다")
        String timezone) {
}
