package com.wooriduri.common;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * 모든 에러의 형식(openapi.yaml Problem). 앱은 code로 분기한다.
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record Problem(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) int status,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ErrorCode code,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String message,
        List<FieldError> fieldErrors) {

    public static Problem of(ErrorCode code, String message) {
        return new Problem(code.status().value(), code, message, List.of());
    }

    public static Problem of(ErrorCode code, String message, List<FieldError> fieldErrors) {
        return new Problem(code.status().value(), code, message, fieldErrors);
    }
}
