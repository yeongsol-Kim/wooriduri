package com.wooriduri.account;

import com.wooriduri.common.ApiException;

/**
 * 닉네임 규칙: 앞뒤 공백을 뺀 1~10자 (계정 정책 값, AC-2).
 */
public record Nickname(String value) {

    static final int MAX_LENGTH = 10;

    public static Nickname of(String raw) {
        String stripped = raw == null ? "" : raw.strip();
        int length = stripped.codePointCount(0, stripped.length());
        if (length < 1 || length > MAX_LENGTH) {
            throw ApiException.invalidField("nickname", "앞뒤 공백을 뺀 1~10자여야 합니다");
        }
        return new Nickname(stripped);
    }
}
