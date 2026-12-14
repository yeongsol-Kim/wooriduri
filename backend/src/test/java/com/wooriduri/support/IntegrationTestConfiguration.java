package com.wooriduri.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * 통합 테스트에서 시각과 태그를 테스트가 정할 수 있게 바꾼다.
 */
@TestConfiguration(proxyBeanMethods = false)
public class IntegrationTestConfiguration {

    @Bean
    @Primary
    MutableClock testClock() {
        return new MutableClock();
    }

    @Bean
    @Primary
    QueueTagGenerator testTagGenerator() {
        return new QueueTagGenerator();
    }
}
