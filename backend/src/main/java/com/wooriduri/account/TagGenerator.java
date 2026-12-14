package com.wooriduri.account;

/**
 * 같은 닉네임을 구분하는 4자리 태그를 만든다(계정 정책 값: 0000~9999 중 무작위).
 */
public interface TagGenerator {

    String next();
}
