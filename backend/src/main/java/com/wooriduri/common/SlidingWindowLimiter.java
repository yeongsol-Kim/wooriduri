package com.wooriduri.common;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;

/**
 * Redis로 "최근 window 동안 limit번"을 세는 요청 횟수 제한(아키텍처 1장).
 *
 * <p>키마다 기록 시각을 Redis 정렬 집합에 넣고, 지금부터 window 전까지의 개수로 판단한다.
 * 정각 단위로 끊지 않으므로 경계에 몰아서 두 배를 쓰는 일이 없다.
 *
 * <p>Redis에 연결할 수 없으면 제한 없이 허용하고 에러 로그를 남긴다(사람 결정, 2026-12-14).
 */
public class SlidingWindowLimiter {

    private static final Logger log = LoggerFactory.getLogger(SlidingWindowLimiter.class);
    private static final Reservation NOTHING_RESERVED = () -> {
    };

    /** 오래된 기록을 지우고, 자리가 있으면 기록한다. 세기와 기록을 한 번에 해서 동시 요청에도 limit을 넘지 않는다. */
    private static final RedisScript<Long> RESERVE = RedisScript.of("""
            redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', tonumber(ARGV[1]) - tonumber(ARGV[2]))
            if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then
              return 0
            end
            redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
            redis.call('PEXPIRE', KEYS[1], ARGV[2])
            return 1
            """, Long.class);

    private final StringRedisTemplate redis;
    private final Clock clock;

    public SlidingWindowLimiter(StringRedisTemplate redis, Clock clock) {
        this.redis = redis;
        this.clock = clock;
    }

    /**
     * 자리를 하나 잡는다. 최근 window 동안 이미 limit개를 잡았으면 429(TOO_MANY_REQUESTS)를 던진다.
     * 세지 않아야 하는 결과로 끝나면 돌려받은 Reservation의 release로 자리를 돌려준다.
     */
    public Reservation reserve(String key, int limit, Duration window) {
        String member = UUID.randomUUID().toString();
        long now = clock.millis();

        Long reserved;
        try {
            reserved = redis.execute(RESERVE, List.of(key),
                    Long.toString(now), Long.toString(window.toMillis()), Integer.toString(limit), member);
        } catch (DataAccessException e) {
            log.error("Redis에 연결할 수 없어 요청 횟수 제한 없이 허용한다. key={}", key, e);
            return NOTHING_RESERVED;
        }

        if (reserved == null || reserved == 0L) {
            throw new ApiException(ErrorCode.TOO_MANY_REQUESTS, "잠시 후 다시 시도해 주세요");
        }
        return () -> release(key, member);
    }

    private void release(String key, String member) {
        try {
            redis.opsForZSet().remove(key, member);
        } catch (DataAccessException e) {
            log.error("요청 횟수 제한 기록을 되돌리지 못했다. key={}", key, e);
        }
    }

    /** 잡은 자리. 세지 않아야 하는 결과면 release로 돌려준다. */
    public interface Reservation {
        void release();
    }
}
