package com.wooriduri;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.wooriduri.support.ApiClient;
import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.FeedFixture;
import com.wooriduri.support.IntegrationTest;

/**
 * 커플 단위 접근 제어 (계정 AC-22, 아키텍처 4장).
 *
 * <p>대상은 제외 목록 방식으로 고른다(사람 결정, 2026-12-14). 서버에 있는 API 중 경로에 id가 있는 것은 모두
 * {@link #FORBIDDEN_SCENARIOS}에 "다른 커플 사용자가 부르면 403" 시나리오가 있거나,
 * 커플 데이터가 아니어서 {@link #NOT_COUPLE_DATA}에 이유와 함께 적혀 있어야 한다.
 * 새 API를 만들고 시나리오를 빠뜨리면 첫 번째 테스트가 실패한다.
 *
 * <p>제외 목록에 넣는 것은 권한 검사를 빼는 일이라, 이 파일을 고치면 사람의 승인(test-change-approved)이 필요하다.
 */
class CoupleAccessControlTest extends IntegrationTest {

    /**
     * 다른 커플의 데이터를 부르는 시나리오. 키는 "메서드 경로"(서버의 매핑 그대로)다.
     * 시나리오는 owners 커플의 데이터를 만들고, outsider로 그 데이터를 부른 응답을 돌려준다.
     */
    private static final Map<String, ForbiddenScenario> FORBIDDEN_SCENARIOS = merge(Map.of(
            // 일정 AC-20: 다른 커플의 우리 일정을 조회, 수정, 삭제
            "GET /schedules/{scheduleId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.get("/schedules/" + coupleSchedule(api, owner), outsider.token()),
            "PUT /schedules/{scheduleId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.put("/schedules/" + coupleSchedule(api, owner), Map.of(
                            "title", "바꿈", "allDay", true, "startDate", "2026-12-25", "endDate", "2026-12-25",
                            "version", 0), outsider.token()),
            "DELETE /schedules/{scheduleId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.delete("/schedules/" + coupleSchedule(api, owner), outsider.token()),
            // 피드 AC-14, 17: 다른 커플의 게시물을 조회, 수정, 삭제하고 리액션을 남기거나 취소
            "GET /posts/{postId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.get("/posts/" + post(api, owner), outsider.token()),
            "PATCH /posts/{postId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.patch("/posts/" + post(api, owner), Map.of(
                            "startDate", "2026-12-14", "captions", List.of()), outsider.token()),
            "DELETE /posts/{postId}",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.delete("/posts/" + post(api, owner), outsider.token()),
            "PUT /posts/{postId}/reactions/me",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.put("/posts/" + post(api, owner) + "/reactions/me", Map.of("emoji", "❤️"), outsider.token()),
            "DELETE /posts/{postId}/reactions/me",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.delete("/posts/" + post(api, owner) + "/reactions/me", outsider.token()),
            // 피드 AC-34: 다른 커플의 게시물을 신고
            "PUT /posts/{postId}/reports/me",
            (api, fixture, owner, ownerPartner, outsider) ->
                    api.put("/posts/" + post(api, owner) + "/reports/me", Map.of("reason", "OTHER"),
                            outsider.token())),
            // 할 일 AC-9, 10: 다른 커플의 우리 할 일을 수정, 삭제하고 완료하거나 완료를 취소
            Map.of(
                    "PATCH /todos/{todoId}",
                    (api, fixture, owner, ownerPartner, outsider) ->
                            api.patch("/todos/" + coupleTodo(api, owner), Map.of("title", "바꿈"), outsider.token()),
                    "DELETE /todos/{todoId}",
                    (api, fixture, owner, ownerPartner, outsider) ->
                            api.delete("/todos/" + coupleTodo(api, owner), outsider.token()),
                    "PUT /todos/{todoId}/completion",
                    (api, fixture, owner, ownerPartner, outsider) ->
                            api.put("/todos/" + coupleTodo(api, owner) + "/completion", null, outsider.token()),
                    "DELETE /todos/{todoId}/completion",
                    (api, fixture, owner, ownerPartner, outsider) ->
                            api.delete("/todos/" + coupleTodo(api, owner) + "/completion", outsider.token())));

    /** Map.of는 10쌍까지라 기능별 시나리오를 합친다. 같은 키가 두 번 나오면 실패한다. */
    @SafeVarargs
    private static Map<String, ForbiddenScenario> merge(Map<String, ForbiddenScenario>... parts) {
        Map<String, ForbiddenScenario> merged = new java.util.HashMap<>();
        for (Map<String, ForbiddenScenario> part : parts) {
            part.forEach((key, scenario) -> {
                if (merged.putIfAbsent(key, scenario) != null) {
                    throw new IllegalStateException("시나리오가 두 번 있다: " + key);
                }
            });
        }
        return Map.copyOf(merged);
    }

    /** owner 커플의 우리 할 일을 만들고 id를 돌려준다. */
    private static long coupleTodo(ApiClient api, Guest owner) {
        Response created = api.post("/todos", Map.of("kind", "COUPLE", "title", "여행 숙소 예약"), owner.token());
        assertThat(created.status()).as("우리 할 일 만들기").isEqualTo(201);
        return created.node("id").asLong();
    }

    /** owner 커플의 게시물을 사진을 실제로 올려 만들고 id를 돌려준다. */
    private static long post(ApiClient api, Guest owner) {
        return new FeedFixture(api).createPost(owner, 1);
    }

    /** owner 커플의 우리 일정을 만들고 id를 돌려준다. */
    private static long coupleSchedule(ApiClient api, Guest owner) {
        Response created = api.post("/schedules", Map.of(
                "kind", "COUPLE", "title", "크리스마스", "allDay", true,
                "startDate", "2026-12-25", "endDate", "2026-12-25"), owner.token());
        assertThat(created.status()).as("우리 일정 만들기").isEqualTo(201);
        return created.node("id").asLong();
    }

    /** 경로에 id가 있지만 커플 데이터가 아닌 API와 그 이유. */
    private static final Map<String, String> NOT_COUPLE_DATA = Map.of(
            "GET /invites/by-link/{linkToken}",
            "초대 링크는 아직 커플이 아닌 사람이 받아서 여는 것이다(계정 AC-11). 커플 데이터가 아니고, "
                    + "링크 값은 추측할 수 없다",
            "GET /i/{linkToken}",
            "초대 안내 웹 페이지(계정 AC-12)는 앱이 없는, 아직 커플이 아닌 사람이 로그인 없이 여는 것이다. "
                    + "커플 데이터가 아니고, 링크 값은 추측할 수 없다(사람 결정, 2026-12-15)");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    @Test
    @DisplayName("[account-couple AC-22] 경로에 id가 있는 API는 모두 403 시나리오가 있거나, 커플 데이터가 아니라는 이유와 함께 제외되어 있다")
    void everyIdBearingApiIsCovered() {
        Set<String> idBearing = idBearingEndpoints();

        Set<String> uncovered = new TreeSet<>(idBearing);
        uncovered.removeAll(FORBIDDEN_SCENARIOS.keySet());
        uncovered.removeAll(NOT_COUPLE_DATA.keySet());
        assertThat(uncovered)
                .as("403 시나리오도 없고 제외 이유도 없는 API. FORBIDDEN_SCENARIOS에 시나리오를 더한다")
                .isEmpty();

        Set<String> stale = new TreeSet<>(FORBIDDEN_SCENARIOS.keySet());
        stale.addAll(NOT_COUPLE_DATA.keySet());
        stale.removeAll(idBearing);
        assertThat(stale).as("서버에 없는 API가 목록에 남아 있다").isEmpty();

        assertThat(FORBIDDEN_SCENARIOS.keySet())
                .as("시나리오와 제외 목록에 함께 있는 API")
                .doesNotContainAnyElementsOf(NOT_COUPLE_DATA.keySet());
    }

    @TestFactory
    @DisplayName("[account-couple AC-22] 다른 커플의 데이터를 부르면 403 FORBIDDEN이다")
    Stream<DynamicTest> otherCoupleGetsForbidden() {
        return FORBIDDEN_SCENARIOS.entrySet().stream()
                .map(entry -> DynamicTest.dynamicTest(entry.getKey(), () -> {
                    // 동적 테스트는 모두 한 테스트 메서드 안에서 돈다. 시나리오마다 게스트를 4명 만들므로
                    // 게스트 생성 제한(계정 AC-4, 시간당 10명) 기록을 시나리오마다 비운다
                    redis.execute((RedisCallback<Void>) connection -> {
                        connection.serverCommands().flushDb();
                        return null;
                    });
                    // 피드 시나리오는 사진을 저장소에 실제로 올린다. 저장소는 업로드 URL의 만료를 실제 시계로 검사하므로
                    // 서버 시계를 실제 현재 시각에 둔다(사람 결정, 2026-12-18). 토큰보다 먼저 맞춘다
                    clock.setNow(Instant.now().truncatedTo(ChronoUnit.SECONDS));
                    Guest minji = fixture.guest("민지");
                    Guest junho = fixture.guest("준호");
                    Guest sujin = fixture.guest("수진");
                    Guest hyunwoo = fixture.guest("현우");
                    fixture.couple(minji, junho);
                    fixture.couple(sujin, hyunwoo);

                    Response response = entry.getValue().callAsOutsider(api, fixture, minji, junho, sujin);

                    assertThat(response.status()).as(entry.getKey()).isEqualTo(403);
                    assertThat(response.text("code")).as(entry.getKey()).isEqualTo("FORBIDDEN");
                }));
    }

    /** 이 앱의 컨트롤러가 가진 API 중 경로에 변수({...})가 있는 것. "메서드 경로" 모양. */
    private Set<String> idBearingEndpoints() {
        Set<String> endpoints = new TreeSet<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            if (!entry.getValue().getBeanType().getPackageName().startsWith("com.wooriduri")) {
                continue;
            }
            RequestMappingInfo info = entry.getKey();
            for (String path : info.getPatternValues()) {
                if (!path.contains("{")) {
                    continue;
                }
                info.getMethodsCondition().getMethods()
                        .forEach(method -> endpoints.add(method.name() + " " + path));
            }
        }
        return endpoints;
    }

    @FunctionalInterface
    interface ForbiddenScenario {

        /**
         * owner와 ownerPartner 커플의 데이터를 만들고, 다른 커플의 outsider로 그 데이터를 부른다.
         */
        Response callAsOutsider(ApiClient api, CoupleFixture fixture, Guest owner, Guest ownerPartner, Guest outsider);
    }
}
