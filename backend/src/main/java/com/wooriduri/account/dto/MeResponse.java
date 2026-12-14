package com.wooriduri.account.dto;

import java.util.List;

import com.wooriduri.account.User;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Me")
public record MeResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String nickname,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, pattern = "^\\d{4}$") String tag,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<LinkedProvider> linkedProviders,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "현재 커플. 커플이 아니면 null")
        CoupleResponse couple) {

    /** 커플이 아닌 사용자. */
    public static MeResponse of(User user) {
        return of(user, null);
    }

    public static MeResponse of(User user, CoupleResponse couple) {
        // 소셜 계정 연결(AC-24)은 아직 만들지 않았다.
        return new MeResponse(user.getId(), user.getNickname(), user.getTag(), List.of(), couple);
    }
}
