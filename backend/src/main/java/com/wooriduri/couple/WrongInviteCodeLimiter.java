package com.wooriduri.couple;

import java.time.Clock;
import java.time.Duration;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import com.wooriduri.common.SlidingWindowLimiter;
import com.wooriduri.common.SlidingWindowLimiter.Reservation;

/**
 * 초대 코드 입력 제한: 사용자당 1분에 틀린 코드 5회 (계정 정책 값, AC-17).
 *
 * <p>코드를 입력할 때마다 먼저 자리를 잡고, 틀린 코드가 아니면 돌려준다.
 * 틀린 코드는 연결하지 못한 코드 전부다: 없는 코드, 만료, 쓰였거나 무효(사람 결정, 2026-12-14).
 * 이미 5번 틀렸으면 맞는 코드여도 429다. Redis에 연결할 수 없으면 제한 없이 허용한다.
 */
@Component
class WrongInviteCodeLimiter {

    static final int LIMIT = 5;
    static final Duration WINDOW = Duration.ofMinutes(1);

    private final SlidingWindowLimiter limiter;

    WrongInviteCodeLimiter(StringRedisTemplate redis, Clock clock) {
        this.limiter = new SlidingWindowLimiter(redis, clock);
    }

    Reservation reserve(long userId) {
        return limiter.reserve("wrong-invite-code:" + userId, LIMIT, WINDOW);
    }
}
