package com.wooriduri;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.IntegrationTest;

import tools.jackson.databind.JsonNode;

/**
 * 서버의 실제 API 경로가 모두 서버 API 문서(/v3/api-docs)에 있는지 본다 (ADR-0005).
 *
 * <p>API 계약 검사(.github/scripts/check-api-contract.sh)는 서버 문서와 openapi.yaml을 비교한다.
 * 그런데 문서에 안 잡힌 경로는 비교 대상이 아니어서 검사를 그냥 통과한다. 3일차에 초대 안내 웹 페이지를
 * {@code @Controller}로 만들었을 때 실제로 그랬다. 이 테스트가 "실제 경로 = 문서"를 막고,
 * 계약 검사가 "문서 = 계약"을 막아서, 서버의 모든 경로가 계약과 비교된다.
 */
class ApiDocsCoverageTest extends IntegrationTest {

    private static final Set<String> HTTP_METHODS = Set.of("GET", "PUT", "POST", "DELETE", "PATCH", "HEAD", "OPTIONS", "TRACE");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Test
    @DisplayName("[infra] 서버의 모든 API 경로가 API 문서(/v3/api-docs)에 있어서 계약 검사에서 비교된다")
    void everyEndpointIsInApiDocs() {
        Set<String> documented = documentedEndpoints();

        Set<String> missing = new TreeSet<>(serverEndpoints());
        missing.removeAll(documented);

        assertThat(missing)
                .as("서버에는 있는데 API 문서에 없는 경로. 계약 검사가 비교하지 못한다. "
                        + "@RestController나 @ResponseBody로 만들고 openapi.yaml에 적는다")
                .isEmpty();
    }

    @Test
    @DisplayName("[infra] 모든 API 경로는 HTTP 메서드를 정해 둔다")
    void everyEndpointDeclaresHttpMethod() {
        Set<String> withoutMethod = new TreeSet<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : ourMappings().entrySet()) {
            if (entry.getKey().getMethodsCondition().getMethods().isEmpty()) {
                withoutMethod.addAll(entry.getKey().getPatternValues());
            }
        }

        assertThat(withoutMethod)
                .as("HTTP 메서드 없이 만든 경로는 모든 메서드로 열린다. @GetMapping처럼 메서드를 정한다")
                .isEmpty();
    }

    /** "메서드 경로" 목록. 메서드를 정하지 않은 경로는 위 두 번째 테스트가 잡는다. */
    private Set<String> serverEndpoints() {
        Set<String> endpoints = new TreeSet<>();
        for (RequestMappingInfo info : ourMappings().keySet()) {
            for (String path : info.getPatternValues()) {
                info.getMethodsCondition().getMethods().forEach(method -> endpoints.add(method.name() + " " + path));
            }
        }
        return endpoints;
    }

    /** 우리 코드(com.wooriduri)의 경로만 본다. springdoc, Spring Boot의 /error 같은 것은 뺀다. */
    private Map<RequestMappingInfo, HandlerMethod> ourMappings() {
        Map<RequestMappingInfo, HandlerMethod> ours = new LinkedHashMap<>();
        handlerMapping.getHandlerMethods().forEach((info, handler) -> {
            if (handler.getBeanType().getPackageName().startsWith("com.wooriduri")) {
                ours.put(info, handler);
            }
        });
        return ours;
    }

    private Set<String> documentedEndpoints() {
        Response response = api.get("/v3/api-docs", null);
        assertThat(response.status()).as("서버 API 문서").isEqualTo(200);

        Set<String> endpoints = new TreeSet<>();
        for (Map.Entry<String, JsonNode> path : response.node("paths").properties()) {
            for (Map.Entry<String, JsonNode> operation : path.getValue().properties()) {
                String method = operation.getKey().toUpperCase(Locale.ROOT);
                if (HTTP_METHODS.contains(method)) {
                    endpoints.add(method + " " + path.getKey());
                }
            }
        }
        return endpoints;
    }
}
