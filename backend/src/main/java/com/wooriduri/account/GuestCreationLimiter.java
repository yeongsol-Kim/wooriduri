package com.wooriduri.account;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;

/**
 * 게스트 생성 제한: IP당 1시간에 10개 (계정 정책 값, AC-4).
 *
 * <p>IP마다 계정을 만든 시각을 Redis 정렬 집합에 기록하고, 지금부터 1시간 전까지의 개수로 판단한다.
 * 정각 단위로 끊지 않으므로 시간 경계에 몰아서 20개를 만드는 일이 없다.
 *
 * <p>Redis에 연결할 수 없으면 제한 없이 허용하고 에러 로그를 남긴다(사람 결정, 2026-12-14).
 */
@Component
public class GuestCreationLimiter {

    static final int LIMIT = 10;
    static final Duration WINDOW = Duration.ofHours(1);

    private static final Logger log = LoggerFactory.getLogger(GuestCreationLimiter.class);
    private static final Reservation NOTHING_RESERVED = () -> {
    };

    /** 오래된 기록을 지우고, 자리가 있으면 이번 생성을 기록한다. 세기와 기록을 한 번에 해서 동시 요청에도 10개를 넘지 않는다. */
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

    public GuestCreationLimiter(StringRedisTemplate redis, Clock clock) {
        this.redis = redis;
        this.clock = clock;
    }

    /**
     * 이번 생성의 자리를 잡는다. 1시간 안에 이미 10개를 만들었으면 429(TOO_MANY_REQUESTS)를 던진다.
     */
    public Reservation reserve(String clientIp) {
        String key = "guest-creation:" + clientIp;
        String member = UUID.randomUUID().toString();
        long now = clock.millis();

        Long reserved;
        try {
            reserved = redis.execute(RESERVE, List.of(key),
                    Long.toString(now), Long.toString(WINDOW.toMillis()), Integer.toString(LIMIT), member);
        } catch (DataAccessException e) {
            log.error("Redis에 연결할 수 없어 게스트 생성 제한 없이 허용한다. ip={}", clientIp, e);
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
            log.error("게스트 생성 제한 기록을 되돌리지 못했다. key={}", key, e);
        }
    }

    /** 생성에 실패하면 release로 잡은 자리를 돌려준다. 만들어지지 않은 계정은 10개에 세지 않는다. */
    public interface Reservation {
        void release();
    }
}
