package com.wooriduri;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import com.wooriduri.support.SeaweedFsContainer;

/**
 * 테스트용 실제 PostgreSQL (ADR-0004)과 Redis(요청 횟수 제한, 아키텍처 1장),
 * 사진 저장소를 흉내 내는 SeaweedFS(ADR-0003, 사람 결정 2026-12-17).
 * 테스트 전체에서 컨테이너 하나씩을 재사용한다.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer(DockerImageName.parse("postgres:17-alpine"));
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        return new GenericContainer<>(DockerImageName.parse("redis:7-alpine")).withExposedPorts(6379);
    }

    @Bean
    SeaweedFsContainer seaweedFs() {
        return new SeaweedFsContainer();
    }

    /** 서버의 사진 저장소 설정을 테스트 저장소로 바꾸고, 버킷을 만든다. */
    @Bean
    DynamicPropertyRegistrar storageProperties(SeaweedFsContainer seaweedFs) {
        return registry -> {
            seaweedFs.createBucket();
            registry.add("wooriduri.storage.endpoint", seaweedFs::endpoint);
            registry.add("wooriduri.storage.region", () -> SeaweedFsContainer.REGION);
            registry.add("wooriduri.storage.bucket", () -> SeaweedFsContainer.BUCKET);
            registry.add("wooriduri.storage.access-key", () -> SeaweedFsContainer.ACCESS_KEY);
            registry.add("wooriduri.storage.secret-key", () -> SeaweedFsContainer.SECRET_KEY);
        };
    }
}
