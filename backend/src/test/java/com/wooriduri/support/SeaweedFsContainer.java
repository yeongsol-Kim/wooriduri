package com.wooriduri.support;

import java.net.URI;
import java.time.Duration;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/**
 * 테스트용 S3 호환 저장소(사람 결정, 2026-12-17). 접근 키가 있어서 서명을 검사한다.
 * 서명 없는 요청과 만료된 URL을 거부하므로 피드 AC-7, AC-14를 실제로 확인할 수 있다.
 */
public class SeaweedFsContainer extends GenericContainer<SeaweedFsContainer> {

    public static final String ACCESS_KEY = "test-access-key";
    public static final String SECRET_KEY = "test-secret-key";
    public static final String REGION = "ap-northeast-2";
    public static final String BUCKET = "wooriduri-photos";
    private static final int S3_PORT = 8333;

    public SeaweedFsContainer() {
        super(DockerImageName.parse("chrislusf/seaweedfs:4.58"));
        withCopyFileToContainer(MountableFile.forClasspathResource("seaweedfs/s3.json"), "/etc/seaweedfs/s3.json");
        withCommand("server", "-s3", "-s3.port=" + S3_PORT, "-s3.config=/etc/seaweedfs/s3.json",
                "-dir=/data", "-master.volumeSizeLimitMB=64", "-volume.max=20");
        withExposedPorts(S3_PORT);
        waitingFor(Wait.forListeningPorts(S3_PORT).withStartupTimeout(Duration.ofMinutes(2)));
    }

    public String endpoint() {
        return "http://" + getHost() + ":" + getMappedPort(S3_PORT);
    }

    public S3Client client() {
        return S3Client.builder()
                .endpointOverride(URI.create(endpoint()))
                .forcePathStyle(true)
                .region(Region.of(REGION))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(ACCESS_KEY, SECRET_KEY)))
                .build();
    }

    /** 버킷을 만든다. 저장소가 막 떠서 아직 요청을 못 받으면 잠깐 다시 시도한다. */
    public void createBucket() {
        RuntimeException last = null;
        for (int i = 0; i < 30; i++) {
            try (S3Client client = client()) {
                client.createBucket(request -> request.bucket(BUCKET));
                return;
            } catch (software.amazon.awssdk.services.s3.model.BucketAlreadyOwnedByYouException e) {
                return;
            } catch (RuntimeException e) {
                last = e;
                try {
                    Thread.sleep(500);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
        throw new IllegalStateException("SeaweedFS 버킷을 만들지 못했다", last);
    }
}
