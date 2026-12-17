package com.wooriduri.feed;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 사진 저장소(S3) 설정(ADR-0003). 키는 공개 레포라 환경 변수로만 넣는다(CLAUDE.md 6장).
 *
 * @param endpoint S3 호환 저장소 주소(테스트의 SeaweedFS 등). 비어 있으면 AWS S3
 * @param region AWS 지역. S3 호환 저장소도 서명에 지역 이름을 쓴다
 * @param bucket 비공개 버킷
 */
@ConfigurationProperties("wooriduri.storage")
public record StorageProperties(String endpoint, String region, String bucket, String accessKey, String secretKey) {

    boolean hasEndpoint() {
        return endpoint != null && !endpoint.isBlank();
    }
}
