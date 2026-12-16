package com.wooriduri.dday.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

public record Dday(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true,
                description = "null이면 앱은 \"사귄 날을 알려주세요\"를 보여준다 (D-day AC-10)") LocalDate startedOn,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "커플 시간대의 오늘") LocalDate today,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, nullable = true,
                description = "오늘이 며칠째인지. 사귄 날이 1일 (D-day AC-2)", example = "100") Integer dayCount,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "오늘이 기념일이면 그 기념일들 (D-day AC-4)")
        List<Anniversary> todayAnniversaries,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "오늘 이후 다가오는 기념일 5개, 날짜순 (D-day AC-3, 5)")
        List<Anniversary> upcoming) {
}
