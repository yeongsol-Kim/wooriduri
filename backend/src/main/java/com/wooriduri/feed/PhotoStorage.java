package com.wooriduri.feed;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.SdkHttpFullRequest;
import software.amazon.awssdk.http.SdkHttpMethod;
import software.amazon.awssdk.http.SdkHttpRequest;
import software.amazon.awssdk.http.auth.aws.signer.AwsV4FamilyHttpSigner.AuthLocation;
import software.amazon.awssdk.http.auth.aws.signer.AwsV4HttpSigner;
import software.amazon.awssdk.http.auth.spi.signer.HttpSigner;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.Delete;
import software.amazon.awssdk.services.s3.model.DeleteObjectsResponse;
import software.amazon.awssdk.services.s3.model.S3Error;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.ObjectIdentifier;
import software.amazon.awssdk.services.s3.model.S3Exception;

/**
 * 사진 저장소(ADR-0003). 서버는 사진 파일을 받지 않고, 앱이 직접 올리고 볼 수 있는 짧은 URL을 발급한다.
 *
 * <p>URL은 앱 시계로 서명한다. SDK의 S3Presigner는 서명 시각을 실제 시계로만 정하므로, 같은 SDK의 서명 v4 서명기를
 * 직접 부른다. 업로드 URL은 Content-Type: image/jpeg를 서명에 넣어, 앱이 JPEG로만 올리게 한다(피드 정책 값).
 * 파일 확인(HEAD)과 삭제는 서버가 바로 부르는 요청이라 S3Client를 그대로 쓴다.
 */
@Component
public class PhotoStorage {

    static final String CONTENT_TYPE = "image/jpeg";

    private final StorageProperties properties;
    private final Clock clock;
    private final AwsV4HttpSigner signer = AwsV4HttpSigner.create();
    private volatile S3Client client;

    PhotoStorage(StorageProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    /**
     * 저장소 키. 서버는 키 없이도 뜨고(API 계약 검사, 로컬 실행), 사진 URL이나 저장소가 필요할 때 키를 확인한다.
     */
    private AwsBasicCredentials credentials() {
        String accessKey = nullToEmpty(properties.accessKey());
        String secretKey = nullToEmpty(properties.secretKey());
        if (accessKey.isBlank() || secretKey.isBlank()) {
            throw new IllegalStateException("사진 저장소 키가 없습니다. STORAGE_ACCESS_KEY와 STORAGE_SECRET_KEY를 설정해야 합니다");
        }
        return AwsBasicCredentials.create(accessKey, secretKey);
    }

    /** 이 주소로 Content-Type: image/jpeg인 PUT을 보내면 사진이 올라간다. ttl이 지나면 저장소가 거부한다(피드 AC-7). */
    public SignedUrl uploadUrl(String key, Duration ttl) {
        return sign(SdkHttpMethod.PUT, key, ttl, true);
    }

    /** 비공개 사진을 ttl 동안 볼 수 있는 주소(피드 AC-13). */
    public SignedUrl viewUrl(String key, Duration ttl) {
        return sign(SdkHttpMethod.GET, key, ttl, false);
    }

    /** 올라온 사진의 크기. 없으면 비어 있다(피드 AC-4, 5). */
    public Optional<Long> size(String key) {
        try {
            return Optional.of(client().headObject(request -> request.bucket(properties.bucket()).key(key))
                    .contentLength());
        } catch (NoSuchKeyException e) {
            return Optional.empty();
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return Optional.empty();
            }
            throw e;
        }
    }

    /** 사진 파일을 지운다. 없는 파일은 넘어간다. 하나라도 지우지 못하면 예외를 던진다(다음에 다시 지운다). */
    public void delete(Collection<String> keys) {
        if (keys.isEmpty()) {
            return;
        }
        List<ObjectIdentifier> objects = keys.stream().map(key -> ObjectIdentifier.builder().key(key).build()).toList();
        DeleteObjectsResponse response = client().deleteObjects(request -> request.bucket(properties.bucket())
                .delete(Delete.builder().objects(objects).quiet(true).build()));
        List<S3Error> failed = response.errors().stream().filter(error -> !"NoSuchKey".equals(error.code())).toList();
        if (!failed.isEmpty()) {
            throw new IllegalStateException("사진 파일 " + failed.size() + "개를 지우지 못했다. 첫 오류: "
                    + failed.get(0).code() + " " + failed.get(0).message());
        }
    }

    private SignedUrl sign(SdkHttpMethod method, String key, Duration ttl, boolean jpeg) {
        Instant now = clock.instant();
        SdkHttpFullRequest.Builder request = SdkHttpFullRequest.builder().method(method).uri(objectUri(key));
        if (jpeg) {
            request.putHeader("Content-Type", CONTENT_TYPE);
        }
        SdkHttpRequest signed = signer.sign(r -> r
                .identity(credentials())
                .request(request.build())
                .putProperty(AwsV4HttpSigner.SERVICE_SIGNING_NAME, "s3")
                .putProperty(AwsV4HttpSigner.REGION_NAME, properties.region())
                .putProperty(AwsV4HttpSigner.AUTH_LOCATION, AuthLocation.QUERY_STRING)
                .putProperty(AwsV4HttpSigner.EXPIRATION_DURATION, ttl)
                .putProperty(AwsV4HttpSigner.PAYLOAD_SIGNING_ENABLED, false)
                .putProperty(AwsV4HttpSigner.DOUBLE_URL_ENCODE, false)
                .putProperty(AwsV4HttpSigner.NORMALIZE_PATH, false)
                .putProperty(HttpSigner.SIGNING_CLOCK, Clock.fixed(now, ZoneOffset.UTC)))
                .request();
        return new SignedUrl(signed.getUri().toString(), now.plus(ttl));
    }

    /** 테스트의 S3 호환 저장소는 경로 방식(endpoint/bucket/key), AWS는 가상 호스트 방식(bucket.s3.region.amazonaws.com/key). */
    private URI objectUri(String key) {
        if (properties.hasEndpoint()) {
            return URI.create(stripSlash(properties.endpoint()) + "/" + properties.bucket() + "/" + key);
        }
        return URI.create("https://" + properties.bucket() + ".s3." + properties.region() + ".amazonaws.com/" + key);
    }

    /** 서버를 띄울 때 저장소에 붙지 않는다. 처음 쓸 때 만든다(계약 검사는 저장소 없이 서버를 띄운다). */
    private S3Client client() {
        S3Client current = client;
        if (current == null) {
            synchronized (this) {
                if (client == null) {
                    var builder = S3Client.builder()
                            .region(Region.of(properties.region()))
                            .credentialsProvider(StaticCredentialsProvider.create(credentials()));
                    if (properties.hasEndpoint()) {
                        builder.endpointOverride(URI.create(stripSlash(properties.endpoint()))).forcePathStyle(true);
                    }
                    client = builder.build();
                }
                current = client;
            }
        }
        return current;
    }

    private static String stripSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    /** 발급한 주소와 만료 시각. */
    public record SignedUrl(String url, Instant expiresAt) {
    }
}
