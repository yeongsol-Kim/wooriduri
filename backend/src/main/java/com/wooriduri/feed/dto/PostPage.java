package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

public record PostPage(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<PostResponse> items,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true, description = "다음 페이지가 없으면 null") String nextCursor) {
}
