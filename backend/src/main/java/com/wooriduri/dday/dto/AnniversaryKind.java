package com.wooriduri.dday.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "100일 단위 또는 주년")
public enum AnniversaryKind {
    HUNDRED_DAYS,
    YEARS
}
