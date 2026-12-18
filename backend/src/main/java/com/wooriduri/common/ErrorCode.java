package com.wooriduri.common;

import org.springframework.http.HttpStatus;

/**
 * openapi.yaml의 ErrorCode와 같아야 한다. 새 코드가 필요하면 openapi.yaml부터 고친다(CLAUDE.md 8장).
 */
public enum ErrorCode {
    VALIDATION_FAILED(HttpStatus.BAD_REQUEST),
    OUT_OF_RANGE(HttpStatus.BAD_REQUEST),
    INVITE_SELF(HttpStatus.BAD_REQUEST),
    PHOTO_NOT_UPLOADED(HttpStatus.BAD_REQUEST),
    PHOTO_TOO_LARGE(HttpStatus.BAD_REQUEST),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED),
    FORBIDDEN(HttpStatus.FORBIDDEN),
    NOT_FOUND(HttpStatus.NOT_FOUND),
    INVITE_INVALID(HttpStatus.NOT_FOUND),
    SOCIAL_NOT_LINKED(HttpStatus.NOT_FOUND),
    COUPLE_REQUIRED(HttpStatus.CONFLICT),
    ALREADY_IN_COUPLE(HttpStatus.CONFLICT),
    SCHEDULE_CONFLICT(HttpStatus.CONFLICT),
    PHOTO_QUOTA_EXCEEDED(HttpStatus.CONFLICT),
    TODO_LIMIT_EXCEEDED(HttpStatus.CONFLICT),
    NICKNAME_CHANGE_LIMIT_EXCEEDED(HttpStatus.CONFLICT),
    SOCIAL_ALREADY_LINKED(HttpStatus.CONFLICT),
    INVITE_EXPIRED(HttpStatus.GONE),
    TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS);

    private final HttpStatus status;

    ErrorCode(HttpStatus status) {
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}
