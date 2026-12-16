package com.wooriduri.freetime;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.couple.CoupleDates;
import com.wooriduri.couple.CoupleService;
import com.wooriduri.freetime.dto.FreeTimeWeek;
import com.wooriduri.schedule.ScheduleService;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * 만날 시간 찾기 (만날 시간 찾기 AC-1~15). 일정은 schedule 테이블이 아니라 ScheduleService로 읽는다(아키텍처 2장).
 */
@Service
public class FreeTimeService {

    /** 조회할 수 있는 주: 이번 주(0)부터 4주 뒤(4)까지(정책 값). */
    static final int MAX_WEEK_OFFSET = 4;

    private final CoupleService coupleService;
    private final ScheduleService scheduleService;
    private final Clock clock;

    FreeTimeService(CoupleService coupleService, ScheduleService scheduleService, Clock clock) {
        this.coupleService = coupleService;
        this.scheduleService = scheduleService;
        this.clock = clock;
    }

    /** 커플 시간대 기준 그 주 월요일~일요일의 빈 시간. 커플이 아니면 409, 범위 밖의 주는 400(OUT_OF_RANGE). */
    public FreeTimeWeek week(long userId, String weekOffsetParam) {
        CoupleDates couple = coupleService.requireCurrentDates(userId);
        int weekOffset = parseWeekOffset(weekOffsetParam);
        ZoneId zone = couple.timezone();
        Instant now = clock.instant();

        LocalDate monday = couple.today(now)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .plusWeeks(weekOffset);
        Instant from = monday.atStartOfDay(zone).toInstant();
        Instant to = monday.plusWeeks(1).atStartOfDay(zone).toInstant();

        return new FreeTimeWeek(weekOffset, zone.getId(),
                FreeTimeCalculator.week(monday, zone, now, scheduleService.coupleBusyTimes(userId, from, to, zone)));
    }

    private static int parseWeekOffset(String weekOffsetParam) {
        if (weekOffsetParam == null) {
            return 0;
        }
        int weekOffset;
        try {
            weekOffset = Integer.parseInt(weekOffsetParam);
        } catch (NumberFormatException e) {
            throw ApiException.invalidField("weekOffset", "정수여야 합니다");
        }
        if (weekOffset < 0 || weekOffset > MAX_WEEK_OFFSET) {
            throw new ApiException(ErrorCode.OUT_OF_RANGE, "이번 주부터 4주 뒤까지 볼 수 있습니다",
                    List.of(new FieldError("weekOffset", "0부터 " + MAX_WEEK_OFFSET + "까지")));
        }
        return weekOffset;
    }
}
