package com.wooriduri.common;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Problem> handleApiException(ApiException e) {
        return ResponseEntity.status(e.code().status()).body(e.toProblem());
    }

    /** 필수 쿼리 값이 없으면(예: /calendar의 month) 다른 입력 규칙 위반과 같은 형식으로 답한다. */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    ResponseEntity<Problem> handleMissingParameter(MissingServletRequestParameterException e) {
        Problem problem = ApiException.invalidField(e.getParameterName(), "필요한 값입니다").toProblem();
        return ResponseEntity.status(problem.status()).body(problem);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Problem> handleUnreadableBody(HttpMessageNotReadableException e) {
        Problem problem = Problem.of(ErrorCode.VALIDATION_FAILED, "요청 본문을 읽을 수 없습니다");
        return ResponseEntity.status(problem.status()).body(problem);
    }
}
