package com.wooriduri.dday;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/**
 * D-day (D-day AC-1~11). 커플 시간대는 서울이다. 서울 날짜 D의 정오는 UTC로 D 03:00이다.
 */
class DdayTest extends IntegrationTest {

    private CoupleFixture couples;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpFixture() {
        couples = new CoupleFixture(api, jdbc);
    }

    @Test
    @DisplayName("[dday AC-1] 사귄 날을 정하면 저장되고 두 사람 모두 바로 그 날짜로 D-day를 받는다")
    void setStartedOn() {
        today("2026-12-16");

        Response set = setStartedOn(minji, "2026-09-10");

        assertThat(set.status()).isEqualTo(200);
        assertThat(set.text("startedOn")).isEqualTo("2026-09-10");
        assertThat(set.node("dayCount").asInt()).isEqualTo(98);
        Response partner = ddayOk(junho);
        assertThat(partner.text("startedOn")).isEqualTo("2026-09-10");
        assertThat(partner.node("dayCount").asInt()).isEqualTo(98);
        assertThat(api.get("/couple", junho.token()).text("startedOn")).as("커플 정보에도 반영").isEqualTo("2026-09-10");
    }

    @Test
    @DisplayName("[dday AC-2] 사귄 날이 2026-09-10이면 2026-12-18은 100일째다")
    void dayCount() {
        today("2026-12-18");
        setStartedOnOk(minji, "2026-09-10");

        Response dday = ddayOk(minji);

        assertThat(dday.text("today")).isEqualTo("2026-12-18");
        assertThat(dday.node("dayCount").asInt()).isEqualTo(100);
    }

    @Test
    @DisplayName("[dday AC-2] 사귄 날 당일은 1일째다")
    void firstDayIsOne() {
        today("2026-09-10");
        setStartedOnOk(minji, "2026-09-10");

        assertThat(ddayOk(minji).node("dayCount").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("[dday AC-3] 사귄 날이 2026-09-10이고 오늘이 2026-12-12면 다가오는 기념일은 100일(2026-12-18, D-6)이다")
    void nextAnniversary() {
        today("2026-12-12");
        setStartedOnOk(minji, "2026-09-10");

        JsonNode next = ddayOk(minji).node("upcoming").get(0);

        assertThat(anniversary(next)).isEqualTo("HUNDRED_DAYS 100 2026-12-18 D-6");
    }

    @Test
    @DisplayName("[dday AC-4] 사귄 날이 2025-12-12이고 오늘이 2026-12-12면 오늘은 1주년이다")
    void todayIsAnniversary() {
        today("2026-12-12");
        setStartedOnOk(minji, "2025-12-12");

        Response dday = ddayOk(minji);

        assertThat(anniversaries(dday.node("todayAnniversaries"))).containsExactly("YEARS 1 2026-12-12 D-0");
        assertThat(anniversaries(dday.node("upcoming")))
                .as("다가오는 기념일은 오늘 다음부터다")
                .noneMatch(text -> text.contains("2026-12-12"));
    }

    @Test
    @DisplayName("[dday AC-4] 기념일이 아닌 날은 오늘의 기념일이 비어 있다")
    void noAnniversaryToday() {
        today("2026-12-16");
        setStartedOnOk(minji, "2026-09-10");

        assertThat(ddayOk(minji).node("todayAnniversaries").size()).isZero();
    }

    @Test
    @DisplayName("[dday AC-5] 다가오는 기념일 5개가 날짜순으로 나온다: 100일, 200일, 300일, 1주년, 400일")
    void upcomingFive() {
        today("2026-12-12");
        setStartedOnOk(minji, "2026-09-10");

        assertThat(anniversaries(ddayOk(minji).node("upcoming"))).containsExactly(
                "HUNDRED_DAYS 100 2026-12-18 D-6",
                "HUNDRED_DAYS 200 2027-03-28 D-106",
                "HUNDRED_DAYS 300 2027-07-06 D-206",
                "YEARS 1 2027-09-10 D-272",
                "HUNDRED_DAYS 400 2027-10-14 D-306");
    }

    @Test
    @DisplayName("[dday AC-5] 100일 단위와 주년이 같은 날이면 둘 다 나오고 각각 한 칸으로 센다. 같은 날은 주년이 먼저다(스토리보드 결정 5)")
    void sameDayAnniversariesBothShown() {
        // 처음 겹치는 것은 95주년 = 34700일째다. 1950-01-01에 사귀었으면 2045-01-01이다
        today("2044-12-20");
        setStartedOnOk(minji, "1950-01-01");

        assertThat(anniversaries(ddayOk(minji).node("upcoming"))).containsExactly(
                "YEARS 95 2045-01-01 D-12",
                "HUNDRED_DAYS 34700 2045-01-01 D-12",
                "HUNDRED_DAYS 34800 2045-04-11 D-112",
                "HUNDRED_DAYS 34900 2045-07-20 D-212",
                "HUNDRED_DAYS 35000 2045-10-28 D-312");
    }

    @Test
    @DisplayName("[dday AC-4] 오늘 100일 단위와 주년이 겹치면 오늘의 기념일에 둘 다 나온다")
    void sameDayAnniversariesToday() {
        today("2045-01-01");
        setStartedOnOk(minji, "1950-01-01");

        assertThat(anniversaries(ddayOk(minji).node("todayAnniversaries")))
                .containsExactly("YEARS 95 2045-01-01 D-0", "HUNDRED_DAYS 34700 2045-01-01 D-0");
    }

    @Test
    @DisplayName("[dday AC-6] 2024-02-29에 사귀었으면 2026년의 2주년은 2026-02-28이다")
    void leapDayAnniversaryInCommonYear() {
        today("2026-02-01");
        setStartedOnOk(minji, "2024-02-29");

        assertThat(anniversaries(ddayOk(minji).node("upcoming"))).contains("YEARS 2 2026-02-28 D-27");
    }

    @Test
    @DisplayName("[dday AC-6] 2024-02-29에 사귀었으면 윤년인 2028년의 4주년은 2028-02-29다")
    void leapDayAnniversaryInLeapYear() {
        today("2028-02-28");
        setStartedOnOk(minji, "2024-02-29");

        assertThat(anniversaries(ddayOk(minji).node("upcoming")).get(0)).isEqualTo("YEARS 4 2028-02-29 D-1");
    }

    @Test
    @DisplayName("[dday AC-7] 준호가 LA에 있어도 두 사람 모두 서울 날짜 기준으로 같은 100일째를 본다")
    void sameNumberAcrossTimezones() {
        // 서울 12월 18일 오전 10시 = LA 12월 17일 오후 5시
        at(Instant.parse("2026-12-18T01:00:00Z"));
        setStartedOnOk(minji, "2026-09-10");

        Response hers = ddayOk(minji);
        Response his = ddayOk(junho);

        assertThat(hers.text("today")).isEqualTo("2026-12-18");
        assertThat(his.text("today")).isEqualTo("2026-12-18");
        assertThat(hers.node("dayCount").asInt()).isEqualTo(100);
        assertThat(his.node("dayCount").asInt()).isEqualTo(100);
    }

    @ParameterizedTest
    @ValueSource(strings = {"2026-12-17", "2027-01-01", "1949-12-31"})
    @DisplayName("[dday AC-8] 내일 이후나 1950년 이전 날짜는 범위 에러가 나고 저장되지 않는다")
    void outOfRange(String startedOn) {
        today("2026-12-16");
        setStartedOnOk(minji, "2026-09-10");

        Response response = setStartedOn(junho, startedOn);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("OUT_OF_RANGE");
        assertThat(ddayOk(minji).text("startedOn")).isEqualTo("2026-09-10");
    }

    @ParameterizedTest
    @ValueSource(strings = {"1950-01-01", "2026-12-16"})
    @DisplayName("[dday AC-8] 1950-01-01과 오늘은 범위 안이다")
    void rangeEdges(String startedOn) {
        today("2026-12-16");

        assertThat(setStartedOn(minji, startedOn).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("[dday AC-8] 오늘은 커플 시간대의 날짜다: UTC로는 아직 12-15여도 서울이 12-16이면 12-16을 고를 수 있다")
    void todayIsCoupleTimezoneDate() {
        at(Instant.parse("2026-12-15T16:00:00Z")); // 서울 12월 16일 01:00

        Response response = setStartedOn(minji, "2026-12-16");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.node("dayCount").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("[dday AC-8] 사귄 날이 없거나 날짜 형식이 아니면 저장되지 않는다")
    void invalidBody() {
        today("2026-12-16");

        assertThat(api.put("/couple/started-on", Map.of(), minji.token()).status()).isEqualTo(400);
        assertThat(api.put("/couple/started-on", Map.of("startedOn", "9월 10일"), minji.token()).status()).isEqualTo(400);
        assertThat(ddayOk(minji).text("startedOn")).isNull();
    }

    @Test
    @DisplayName("[dday AC-9] 준호가 사귄 날을 바꾸면 바뀐 날짜로 저장되고 민지도 바로 그 날짜를 본다")
    void partnerChangesStartedOn() {
        today("2026-12-16");
        setStartedOnOk(minji, "2026-09-10");

        Response changed = setStartedOn(junho, "2026-09-01");

        assertThat(changed.status()).isEqualTo(200);
        assertThat(changed.node("dayCount").asInt()).isEqualTo(107);
        Response hers = ddayOk(minji);
        assertThat(hers.text("startedOn")).isEqualTo("2026-09-01");
        assertThat(hers.node("dayCount").asInt()).isEqualTo(107);
    }

    @Test
    @DisplayName("[dday AC-10] 사귄 날이 없으면 며칠째와 기념일 없이 오늘 날짜만 준다")
    void noStartedOn() {
        today("2026-12-16");

        Response dday = ddayOk(minji);

        assertThat(dday.text("startedOn")).isNull();
        assertThat(dday.node("dayCount").isNull()).isTrue();
        assertThat(dday.text("today")).isEqualTo("2026-12-16");
        assertThat(dday.node("todayAnniversaries").size()).isZero();
        assertThat(dday.node("upcoming").size()).isZero();
    }

    @Test
    @DisplayName("[dday AC-11] 커플이 아니면 D-day 조회와 사귄 날 설정 모두 409 COUPLE_REQUIRED다")
    void notInCouple() {
        today("2026-12-16");
        Guest solo = couples.guest("수진");

        Response get = api.get("/dday", solo.token());
        Response put = setStartedOn(solo, "2026-09-10");

        assertThat(get.status()).isEqualTo(409);
        assertThat(get.text("code")).isEqualTo("COUPLE_REQUIRED");
        assertThat(put.status()).isEqualTo(409);
        assertThat(put.text("code")).isEqualTo("COUPLE_REQUIRED");
    }

    @Test
    @DisplayName("[dday AC-11] 로그인하지 않으면 401이다")
    void unauthenticated() {
        today("2026-12-16");
        assertThat(api.get("/dday", null).status()).isEqualTo(401);
        assertThat(api.put("/couple/started-on", Map.of("startedOn", "2026-09-10"), null).status()).isEqualTo(401);
    }

    @Test
    @DisplayName("[account-couple AC-22] D-day는 요청에서 커플을 받지 않는다: 다른 커플이 사귄 날을 정해도 우리 D-day는 그대로다")
    void otherCoupleIsIsolated() {
        today("2026-12-16");
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        setStartedOnOk(minji, "2026-09-10");

        setStartedOnOk(sujin, "2020-01-01");

        assertThat(ddayOk(minji).text("startedOn")).isEqualTo("2026-09-10");
        assertThat(ddayOk(hyunwoo).text("startedOn")).isEqualTo("2020-01-01");
    }

    @Test
    @DisplayName("[dday AC-1] 해제 뒤 30일 안에 다시 연결하면 사귄 날이 돌아온다")
    void startedOnSurvivesReconnect() {
        today("2026-12-16");
        setStartedOnOk(minji, "2026-09-10");
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        couples.couple(minji, junho);

        assertThat(ddayOk(junho).text("startedOn")).isEqualTo("2026-09-10");
    }

    /** 서울 날짜 date의 정오를 지금으로 하고 커플을 만든다. */
    private void today(String date) {
        at(Instant.parse(date + "T03:00:00Z"));
    }

    /**
     * 시계를 먼저 맞춘 뒤 민지(초대한 사람)와 준호를 커플로 만든다. 액세스 토큰은 1시간이라
     * 토큰을 받은 뒤에 시계를 며칠씩 옮기지 않는다. 사귄 날은 오늘 이전이면 언제든 정할 수 있어서
     * 테스트마다 "오늘" 하나면 된다.
     */
    private void at(Instant now) {
        clock.setNow(now);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private Response setStartedOn(Guest who, String startedOn) {
        return api.put("/couple/started-on", Map.of("startedOn", startedOn), who.token());
    }

    private void setStartedOnOk(Guest who, String startedOn) {
        Response response = setStartedOn(who, startedOn);
        assertThat(response.status()).as("사귄 날 정하기 " + startedOn).isEqualTo(200);
    }

    private Response ddayOk(Guest who) {
        Response response = api.get("/dday", who.token());
        assertThat(response.status()).as("D-day 조회").isEqualTo(200);
        return response;
    }

    private static List<String> anniversaries(JsonNode list) {
        List<String> texts = new ArrayList<>();
        list.forEach(node -> texts.add(anniversary(node)));
        return texts;
    }

    private static String anniversary(JsonNode node) {
        return node.get("kind").asString() + " " + node.get("number").asInt() + " "
                + node.get("date").asString() + " D-" + node.get("daysLeft").asInt();
    }
}
