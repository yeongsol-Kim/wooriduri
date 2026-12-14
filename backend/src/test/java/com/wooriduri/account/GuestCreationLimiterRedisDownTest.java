package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

import com.wooriduri.support.MutableClock;

/**
 * Redis에 연결할 수 없을 때는 제한 없이 만든다(사람 결정, 2026-12-14, docs/log/day3.md "오늘 정한 것").
 */
class GuestCreationLimiterRedisDownTest {

    private LettuceConnectionFactory unreachableRedis;
    private GuestCreationLimiter limiter;

    @BeforeEach
    void setUp() {
        // 아무것도 떠 있지 않은 포트를 가리킨다
        unreachableRedis = new LettuceConnectionFactory(
                new RedisStandaloneConfiguration("localhost", 1),
                LettuceClientConfiguration.builder().commandTimeout(Duration.ofMillis(500)).build());
        unreachableRedis.afterPropertiesSet();
        unreachableRedis.start();
        limiter = new GuestCreationLimiter(new StringRedisTemplate(unreachableRedis), new MutableClock());
    }

    @AfterEach
    void tearDown() {
        unreachableRedis.destroy();
    }

    @Test
    @DisplayName("[account-couple AC-4] Redis에 연결할 수 없으면 횟수를 세지 않고 생성을 허용한다")
    void allowsCreationWhenRedisIsDown() {
        assertThatCode(() -> {
            for (int i = 0; i < 11; i++) {
                limiter.reserve("203.0.113.7").release();
            }
        }).doesNotThrowAnyException();
    }
}
