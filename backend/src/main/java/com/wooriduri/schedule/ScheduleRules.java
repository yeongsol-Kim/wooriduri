package com.wooriduri.schedule;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.schedule.dto.ScheduleFields;
import com.wooriduri.schedule.dto.ScheduleKind;
import com.wooriduri.schedule.dto.ScheduleVisibility;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/** 일정 항목 규칙과 정책 값(일정 명세 "일정 항목", "정책 값", AC-3). 등록과 수정에 똑같이 쓴다(AC-14). */
final class ScheduleRules {

    static final int TITLE_MAX = 30;
    static final int LOCATION_MAX = 50;
    static final int MEMO_MAX = 500;
    /** 일정 하나의 최대 길이. 종일 일정은 시작일과 끝일을 포함해 30일, 시간 일정은 30일(720시간)까지. */
    static final int MAX_DAYS = 30;

    private ScheduleRules() {
    }

    /** 나만 보기는 내 일정에만 쓴다(일정 AC-26). 어기면 400(VALIDATION_FAILED, 칸 visibility). */
    static void checkVisibility(ScheduleKind kind, ScheduleVisibility visibility) {
        if (kind == ScheduleKind.COUPLE && visibility == ScheduleVisibility.PRIVATE) {
            throw ApiException.invalidField("visibility", "우리 일정은 나만 보기로 할 수 없습니다");
        }
    }

    /** 규칙에 맞으면 저장할 값을, 아니면 어긴 항목을 모두 담아 400(VALIDATION_FAILED)을 던진다. */
    static ScheduleValues check(ScheduleFields input) {
        List<FieldError> errors = new ArrayList<>();

        String title = input.title() == null ? "" : input.title().strip();
        if (title.isEmpty() || length(title) > TITLE_MAX) {
            errors.add(new FieldError("title", "앞뒤 공백을 뺀 1~" + TITLE_MAX + "자여야 합니다"));
        }
        if (input.allDay() == null) {
            errors.add(new FieldError("allDay", "종일 여부가 필요합니다"));
        } else if (input.allDay()) {
            checkAllDay(input, errors);
        } else {
            checkTimed(input, errors);
        }
        if (input.location() != null && length(input.location()) > LOCATION_MAX) {
            errors.add(new FieldError("location", "최대 " + LOCATION_MAX + "자입니다"));
        }
        if (input.memo() != null && length(input.memo()) > MEMO_MAX) {
            errors.add(new FieldError("memo", "최대 " + MEMO_MAX + "자입니다"));
        }

        if (!errors.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "입력 규칙에 맞지 않습니다", errors);
        }
        return new ScheduleValues(title, input.allDay(), input.startAt(), input.endAt(),
                input.startDate(), input.endDate(), input.location(), input.memo());
    }

    private static void checkAllDay(ScheduleFields input, List<FieldError> errors) {
        if (input.startAt() != null) {
            errors.add(new FieldError("startAt", "종일 일정에는 시각을 넣지 않습니다"));
        }
        if (input.endAt() != null) {
            errors.add(new FieldError("endAt", "종일 일정에는 시각을 넣지 않습니다"));
        }
        if (input.startDate() == null) {
            errors.add(new FieldError("startDate", "종일 일정은 시작 날짜가 필요합니다"));
        }
        if (input.endDate() == null) {
            errors.add(new FieldError("endDate", "종일 일정은 끝 날짜가 필요합니다"));
        }
        if (input.startDate() == null || input.endDate() == null) {
            return;
        }
        if (input.endDate().isBefore(input.startDate())) {
            errors.add(new FieldError("endDate", "끝 날짜는 시작 날짜와 같거나 뒤여야 합니다"));
        } else if (ChronoUnit.DAYS.between(input.startDate(), input.endDate()) + 1 > MAX_DAYS) {
            errors.add(new FieldError("endDate", "일정은 최대 " + MAX_DAYS + "일입니다"));
        }
    }

    private static void checkTimed(ScheduleFields input, List<FieldError> errors) {
        if (input.startDate() != null) {
            errors.add(new FieldError("startDate", "시간 일정에는 날짜 대신 시각을 넣습니다"));
        }
        if (input.endDate() != null) {
            errors.add(new FieldError("endDate", "시간 일정에는 날짜 대신 시각을 넣습니다"));
        }
        if (input.startAt() == null) {
            errors.add(new FieldError("startAt", "시간 일정은 시작 시각이 필요합니다"));
            return;
        }
        if (input.endAt() == null) {
            return;
        }
        if (!input.endAt().isAfter(input.startAt())) {
            errors.add(new FieldError("endAt", "끝 시각은 시작 시각보다 뒤여야 합니다"));
        } else if (Duration.between(input.startAt(), input.endAt()).compareTo(Duration.ofDays(MAX_DAYS)) > 0) {
            errors.add(new FieldError("endAt", "일정은 최대 " + MAX_DAYS + "일입니다"));
        }
    }

    /** 글자 수. 한글, 이모지 모두 한 글자로 센다(DB의 VARCHAR 글자 수와 같다). */
    private static int length(String value) {
        return value.codePointCount(0, value.length());
    }
}
