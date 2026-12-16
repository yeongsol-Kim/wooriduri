package com.wooriduri.freetime.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "PAST 이미 지난 날 (\"지남\"), NONE 빈 시간 없음 (\"없음\"), ALL_DAY 활동 시간 전체가 빔 (\"하루 종일 가능\"), AVAILABLE 빈 시간 있음")
public enum FreeTimeStatus {
    PAST,
    NONE,
    ALL_DAY,
    AVAILABLE
}
