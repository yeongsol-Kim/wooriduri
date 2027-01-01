package com.wooriduri.account.dto;

import java.time.Instant;
import java.util.List;

import com.wooriduri.account.NicknameChangeAllowance;
import com.wooriduri.account.User;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Me")
public record MeResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String nickname,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, pattern = "^\\d{4}$") String tag,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, minimum = "0", maximum = "3",
                description = "계정 AC-7-2. 최근 7일 안에 더 바꿀 수 있는 횟수")
        int nicknameChangesLeft,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true,
                description = "계정 AC-7-2. 남은 횟수가 0일 때 다시 바꿀 수 있는 시각. 남은 횟수가 있으면 null")
        Instant nicknameChangeAvailableAt,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) HairStyle hairStyle,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<LinkedProvider> linkedProviders,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "현재 커플. 커플이 아니면 null")
        CoupleResponse couple) {

    public static MeResponse of(User user, NicknameChangeAllowance allowance, CoupleResponse couple) {
        // 소셜 계정 연결(AC-24)은 아직 만들지 않았다.
        return new MeResponse(user.getId(), user.getNickname(), user.getTag(),
                allowance.changesLeft(), allowance.availableAt(), user.getHairStyle(), List.of(), couple);
    }
}
