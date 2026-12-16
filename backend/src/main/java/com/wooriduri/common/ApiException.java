package com.wooriduri.common;

import java.util.List;

/**
 * 서비스에서 던지면 Problem 형식의 에러 응답이 된다.
 */
public class ApiException extends RuntimeException {

    private final ErrorCode code;
    private final List<FieldError> fieldErrors;

    public ApiException(ErrorCode code, String message) {
        this(code, message, List.of());
    }

    public ApiException(ErrorCode code, String message, List<FieldError> fieldErrors) {
        super(message);
        this.code = code;
        this.fieldErrors = fieldErrors;
    }

    public static ApiException invalidField(String field, String reason) {
        return new ApiException(ErrorCode.VALIDATION_FAILED, "입력 규칙에 맞지 않습니다", List.of(new FieldError(field, reason)));
    }

    public static ApiException forbidden() {
        return new ApiException(ErrorCode.FORBIDDEN, "권한이 없습니다");
    }

    public static ApiException notFound() {
        return new ApiException(ErrorCode.NOT_FOUND, "찾을 수 없습니다");
    }

    public static ApiException unauthorized() {
        return new ApiException(ErrorCode.UNAUTHORIZED, "인증이 필요합니다");
    }

    public ErrorCode code() {
        return code;
    }

    public Problem toProblem() {
        return Problem.of(code, getMessage(), fieldErrors);
    }
}
