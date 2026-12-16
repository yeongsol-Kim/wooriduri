package com.wooriduri.dday;

import com.wooriduri.couple.CoupleDates;
import com.wooriduri.couple.CoupleService;
import com.wooriduri.dday.dto.Dday;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.stereotype.Service;

/**
 * D-day (D-day AC-1~11). 사귄 날은 커플 기능이 저장하고, 여기서는 읽어서 계산만 한다(아키텍처 3장).
 */
@Service
public class DdayService {

    private final CoupleService coupleService;
    private final Clock clock;

    DdayService(CoupleService coupleService, Clock clock) {
        this.coupleService = coupleService;
        this.clock = clock;
    }

    /** D-day AC-2~7, 10, 11. "오늘"은 커플 시간대의 날짜라서 두 사람이 같은 숫자를 본다. */
    public Dday get(long userId) {
        CoupleDates dates = coupleService.requireCurrentDates(userId);
        return DdayCalculator.calculate(dates.startedOn(), dates.today(clock.instant()));
    }

    /** D-day AC-1, 8, 9, 11. 저장한 뒤 바뀐 D-day를 돌려준다. */
    public Dday setStartedOn(long userId, LocalDate startedOn) {
        coupleService.changeStartedOn(userId, startedOn);
        return get(userId);
    }
}
