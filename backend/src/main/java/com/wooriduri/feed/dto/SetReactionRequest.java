package com.wooriduri.feed.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record SetReactionRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, allowableValues = {"❤️", "😂", "😮", "😢", "👍"}) String emoji) {
}
