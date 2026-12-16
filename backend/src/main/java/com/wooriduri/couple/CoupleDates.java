package com.wooriduri.couple;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * 현재 커플의 날짜 기준. D-day의 "오늘"과 만날 시간 찾기의 주 나누기는 커플 시간대로 한다(아키텍처 5장).
 * 매 요청마다 DB의 현재 커플로 만든다(ADR-0002).
 *
 * @param startedOn 사귄 날. 아직 정하지 않았으면 null
 */
public record CoupleDates(long coupleId, ZoneId timezone, LocalDate startedOn) {

    /** 커플 시간대의 오늘. */
    public LocalDate today(Instant now) {
        return now.atZone(timezone).toLocalDate();
    }
}
