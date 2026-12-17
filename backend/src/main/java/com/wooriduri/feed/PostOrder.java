package com.wooriduri.feed;

import com.wooriduri.common.ApiException;

/** 피드 순서(피드 정책 값). 기본은 추억 날짜순, 올린 순은 홈의 새 추억 카드가 쓴다(AC-28). */
enum PostOrder {
    MEMORY, UPLOADED;

    static PostOrder from(String value) {
        if (value == null || value.equals("memory")) {
            return MEMORY;
        }
        if (value.equals("uploaded")) {
            return UPLOADED;
        }
        throw ApiException.invalidField("order", "memory 또는 uploaded여야 합니다");
    }
}
