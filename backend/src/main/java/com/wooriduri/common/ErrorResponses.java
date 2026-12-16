package com.wooriduri.common;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;

/**
 * API 문서에 에러 응답(Problem)을 적는 표시. openapi.yaml의 components.responses와 같다.
 * 서버 문서가 계약과 같아야 API 계약 검사를 통과한다(ADR-0005).
 */
public final class ErrorResponses {

    private ErrorResponses() {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "400", description = "입력 규칙 위반",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface BadRequest {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "401", description = "토큰이 없거나 만료됨",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface Unauthorized {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "429", description = "요청 횟수 제한을 넘음",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface TooManyRequests {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "403", description = "다른 커플의 데이터이거나 권한이 없는 동작",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface Forbidden {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "404", description = "찾을 수 없음",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface NotFound {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "409", description = "지금 상태와 맞지 않음",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface Conflict {
    }

    @Target(ElementType.METHOD)
    @Retention(RetentionPolicy.RUNTIME)
    @ApiResponse(responseCode = "410", description = "만료됨",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = Problem.class)))
    public @interface Gone {
    }
}
