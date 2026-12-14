package com.wooriduri.common;

import org.springframework.security.oauth2.jwt.Jwt;

/**
 * 로그인한 사용자의 id를 액세스 토큰에서 꺼낸다.
 * 커플 id는 토큰에 담지 않는다. 커플 권한은 매 요청마다 DB의 현재 커플로 검사한다(ADR-0002).
 */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static long id(Jwt jwt) {
        if (jwt == null) {
            throw ApiException.unauthorized();
        }
        return Long.parseLong(jwt.getSubject());
    }
}
