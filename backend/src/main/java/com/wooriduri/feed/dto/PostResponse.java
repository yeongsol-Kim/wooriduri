package com.wooriduri.feed.dto;

import com.wooriduri.account.dto.UserSummary;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Schema(name = "Post")
public record PostResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UserSummary author,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "올린 시각") Instant createdAt,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true) String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "추억 날짜(기간이면 시작 날)") LocalDate startDate,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "기간의 끝 날. 하루면 null") LocalDate endDate,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true) String place,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<Photo> photos,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true) String content,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<Reaction> reactions,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "내가 수정·삭제할 수 있는지 (내 게시물만 true)") boolean editable) {

    @Schema(name = "PostPhoto")
    public record Photo(
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "1시간 유효 (피드 AC-13)") String viewUrl,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant viewUrlExpiresAt,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "사진 설명") String caption) {
    }

    @Schema(name = "PostReaction")
    public record Reaction(
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long userId,
            @Schema(requiredMode = Schema.RequiredMode.REQUIRED, allowableValues = {"❤️", "😂", "😮", "😢", "👍"}) String emoji) {
    }
}
