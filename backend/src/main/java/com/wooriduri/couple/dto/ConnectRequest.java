package com.wooriduri.couple.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "code와 linkToken 중 정확히 하나를 보낸다")
public record ConnectRequest(
        @Schema(pattern = "^\\d{6}$") String code,
        String linkToken) {
}
