package com.wooriduri.account.dto;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Couple")
public record CoupleResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UserSummary me,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UserSummary partner,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "IANA 시간대 이름") String timezone,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "사귄 날. 아직 안 정했으면 null")
        LocalDate startedOn,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) HairStyle partnerHairStyle) {
}
