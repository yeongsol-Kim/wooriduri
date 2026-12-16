package com.wooriduri.couple;

import com.wooriduri.account.dto.UserSummary;

/**
 * 현재 커플과 두 사람. 일정처럼 커플 단위로 데이터를 보여 주는 기능이 권한과 사람 색을 정할 때 쓴다.
 * 매 요청마다 DB의 현재 커플로 만든다(ADR-0002).
 */
public record CoupleMembers(long coupleId, UserSummary me, UserSummary partner) {
}
