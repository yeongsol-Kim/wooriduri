package com.wooriduri.schedule;

import java.time.Instant;

/** 바쁜 시간 한 구간 [start, end). 만날 시간 찾기가 읽는다. */
public record BusyTime(Instant start, Instant end) {
}
