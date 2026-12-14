package com.wooriduri.support;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

import com.wooriduri.TestcontainersConfiguration;

import tools.jackson.databind.json.JsonMapper;

/**
 * 실제 서버와 실제 PostgreSQL로 도는 통합 테스트의 공통 준비.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, IntegrationTestConfiguration.class})
public abstract class IntegrationTest {

    @LocalServerPort
    protected int port;

    @Autowired
    protected JsonMapper jsonMapper;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    protected MutableClock clock;

    @Autowired
    protected QueueTagGenerator tags;

    protected ApiClient api;

    @Autowired
    protected StringRedisTemplate redis;

    @BeforeEach
    void setUpApiClient() {
        api = new ApiClient(port, jsonMapper);
        clock.reset();
        tags.willReturn();
        // 요청 횟수 제한 기록을 비운다. 모든 테스트 요청이 같은 IP(localhost)에서 온다
        redis.execute((RedisCallback<Void>) connection -> {
            connection.serverCommands().flushDb();
            return null;
        });
    }
}
