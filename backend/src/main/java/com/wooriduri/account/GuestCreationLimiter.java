package com.wooriduri.account;

import java.time.Clock;
import java.time.Duration;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import com.wooriduri.common.SlidingWindowLimiter;
import com.wooriduri.common.SlidingWindowLimiter.Reservation;

/**
 * 게스트 생성 제한: IP당 1시간에 10개 (계정 정책 값, AC-4).
 * 만들어지지 않은 계정은 세지 않는다. 생성에 실패하면 release로 자리를 돌려준다.
 * Redis에 연결할 수 없으면 제한 없이 허용한다(사람 결정, 2026-12-14).
 */
@Component
public class GuestCreationLimiter {

    static final int LIMIT = 10;
    static final Duration WINDOW = Duration.ofHours(1);

    private final SlidingWindowLimiter limiter;

    public GuestCreationLimiter(StringRedisTemplate redis, Clock clock) {
        this.limiter = new SlidingWindowLimiter(redis, clock);
    }

    public Reservation reserve(String clientIp) {
        return limiter.reserve("guest-creation:" + clientIp, LIMIT, WINDOW);
    }
}
