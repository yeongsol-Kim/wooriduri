package com.wooriduri.dday;

import com.wooriduri.dday.dto.Anniversary;
import com.wooriduri.dday.dto.AnniversaryKind;
import com.wooriduri.dday.dto.Dday;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * D-day 계산(D-day 명세 계산 규칙). DB와 시계 없이 사귄 날과 커플 시간대의 오늘만 받는 순수 함수다.
 */
final class DdayCalculator {

    /** 다가오는 기념일 목록 개수(D-day 정책 값). */
    static final int UPCOMING_COUNT = 5;

    /** 같은 날이면 주년을 먼저 보여 준다("1주년·400일", 스토리보드 결정 5). */
    private static final Comparator<Anniversary> ORDER = Comparator.comparing(Anniversary::date)
            .thenComparing(anniversary -> anniversary.kind() == AnniversaryKind.YEARS ? 0 : 1);

    private DdayCalculator() {
    }

    static Dday calculate(LocalDate startedOn, LocalDate today) {
        if (startedOn == null) {
            return new Dday(null, today, null, List.of(), List.of());
        }
        int dayCount = (int) ChronoUnit.DAYS.between(startedOn, today) + 1;

        List<Anniversary> candidates = new ArrayList<>();
        // 오늘이 기념일이면 그 하나가 빠지므로 종류마다 하나씩 더 만든다
        int perKind = UPCOMING_COUNT + 1;
        // 오늘부터 다가오는 100일 단위
        int firstHundred = Math.max(1, (dayCount + 99) / 100);
        for (int k = firstHundred; k < firstHundred + perKind; k++) {
            int days = k * 100;
            candidates.add(anniversary(AnniversaryKind.HUNDRED_DAYS, days, startedOn.plusDays(days - 1L), today));
        }
        // 오늘부터 다가오는 주년. plusYears는 2월 29일을 평년에 2월 28일로 옮긴다(AC-6)
        int years = Math.max(1, (int) ChronoUnit.YEARS.between(startedOn, today));
        int added = 0;
        while (added < perKind) {
            LocalDate date = startedOn.plusYears(years);
            if (!date.isBefore(today)) {
                candidates.add(anniversary(AnniversaryKind.YEARS, years, date, today));
                added++;
            }
            years++;
        }

        candidates.sort(ORDER);
        List<Anniversary> todayAnniversaries = candidates.stream()
                .filter(anniversary -> anniversary.date().equals(today))
                .toList();
        List<Anniversary> upcoming = candidates.stream()
                .filter(anniversary -> anniversary.date().isAfter(today))
                .limit(UPCOMING_COUNT)
                .toList();
        return new Dday(startedOn, today, dayCount, todayAnniversaries, upcoming);
    }

    private static Anniversary anniversary(AnniversaryKind kind, int number, LocalDate date, LocalDate today) {
        return new Anniversary(kind, number, date, (int) ChronoUnit.DAYS.between(today, date));
    }
}
