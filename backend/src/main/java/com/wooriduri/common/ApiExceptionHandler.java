package com.wooriduri.common;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Problem> handleApiException(ApiException e) {
        return ResponseEntity.status(e.code().status()).body(e.toProblem());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Problem> handleUnreadableBody(HttpMessageNotReadableException e) {
        Problem problem = Problem.of(ErrorCode.VALIDATION_FAILED, "요청 본문을 읽을 수 없습니다");
        return ResponseEntity.status(problem.status()).body(problem);
    }
}
