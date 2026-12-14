package com.wooriduri.support;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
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

    @BeforeEach
    void setUpApiClient() {
        api = new ApiClient(port, jsonMapper);
        clock.reset();
        tags.willReturn();
    }
}
