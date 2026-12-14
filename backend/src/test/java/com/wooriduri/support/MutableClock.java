package com.wooriduri.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

/**
 * 테스트용 시계. 실제 현재 시각 대신 테스트가 정한 시각을 쓴다(CLAUDE.md 7장).
 */
public class MutableClock extends Clock {

    public static final Instant DEFAULT_NOW = Instant.parse("2026-12-14T03:00:00Z");

    private final AtomicReference<Instant> now = new AtomicReference<>(DEFAULT_NOW);

    public void setNow(Instant instant) {
        now.set(instant);
    }

    public void advance(Duration duration) {
        now.updateAndGet(current -> current.plus(duration));
    }

    public void reset() {
        now.set(DEFAULT_NOW);
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        throw new UnsupportedOperationException("테스트 시계는 UTC만 쓴다");
    }

    @Override
    public Instant instant() {
        return now.get();
    }
}
