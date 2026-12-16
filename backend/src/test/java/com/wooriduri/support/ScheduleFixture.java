package com.wooriduri.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture.Guest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/** 일정을 만들고 부르는 테스트 도우미(일정 명세). */
public class ScheduleFixture {

    public static final String SEOUL = "Asia/Seoul";
    public static final String LA = "America/Los_Angeles";

    private final ApiClient api;

    public ScheduleFixture(ApiClient api) {
        this.api = api;
    }

    /** 시간 일정. end가 null이면 끝 미정. 시각은 "2026-12-20T19:00:00+09:00"처럼 오프셋을 붙여 쓴다. */
    public static Map<String, Object> timed(String kind, String title, String startAt, String endAt) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("kind", kind);
        body.put("title", title);
        body.put("allDay", false);
        body.put("startAt", startAt);
        body.put("endAt", endAt);
        return body;
    }

    /** 종일 일정. 날짜는 "2026-12-24"처럼 쓴다. */
    public static Map<String, Object> allDay(String kind, String title, String startDate, String endDate) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("kind", kind);
        body.put("title", title);
        body.put("allDay", true);
        body.put("startDate", startDate);
        body.put("endDate", endDate);
        return body;
    }

    public Response create(Guest who, Map<String, Object> body) {
        return api.post("/schedules", body, who.token());
    }

    /** 일정을 만들고 성공을 확인한 뒤 id를 돌려준다. */
    public long created(Guest who, Map<String, Object> body) {
        Response response = create(who, body);
        assertThat(response.status()).as("일정 만들기 %s", body).isEqualTo(201);
        return response.node("id").asLong();
    }

    public Response get(Guest who, long scheduleId) {
        return api.get("/schedules/" + scheduleId, who.token());
    }

    public Response delete(Guest who, long scheduleId) {
        return api.delete("/schedules/" + scheduleId, who.token());
    }

    public Response calendar(Guest who, String month, String timezone) {
        return api.get("/calendar?month=" + month + "&timezone=" + timezone, who.token());
    }

    /** 캘린더를 불러오고 성공을 확인한다. */
    public Response calendarOk(Guest who, String month, String timezone) {
        Response response = calendar(who, month, timezone);
        assertThat(response.status()).as("캘린더 %s", month).isEqualTo(200);
        return response;
    }

    /** 일정 하나를 불러와 수정 요청 본문(version 포함)으로 바꾼다. 앱이 수정 화면을 여는 것과 같다. */
    public Map<String, Object> editable(Guest who, long scheduleId) {
        Response response = get(who, scheduleId);
        assertThat(response.status()).as("수정할 일정 불러오기").isEqualTo(200);
        Map<String, Object> body = new LinkedHashMap<>();
        for (String field : List.of("title", "allDay", "startAt", "endAt", "startDate", "endDate", "location", "memo")) {
            JsonNode value = response.node(field);
            body.put(field, value == null || value.isNull() ? null
                    : value.isBoolean() ? value.asBoolean() : value.asString());
        }
        body.put("version", response.node("version").asInt());
        return body;
    }

    public Response put(Guest who, long scheduleId, Map<String, Object> body) {
        return api.put("/schedules/" + scheduleId, body, who.token());
    }

    /** 캘린더 응답의 일정 id 목록. */
    public static List<Long> scheduleIds(Response calendar) {
        List<Long> ids = new ArrayList<>();
        calendar.node("schedules").forEach(schedule -> ids.add(schedule.get("id").asLong()));
        return ids;
    }

    /** 캘린더 응답에서 그 날짜의 날짜칸. */
    public static JsonNode day(Response calendar, String date) {
        for (JsonNode day : calendar.node("days")) {
            if (date.equals(day.get("date").asString())) {
                return day;
            }
        }
        throw new AssertionError("캘린더에 " + date + " 날짜칸이 없다");
    }

    public static String fill(Response calendar, String date) {
        return day(calendar, date).get("fill").asString();
    }

    public static List<Long> idsOn(Response calendar, String date) {
        List<Long> ids = new ArrayList<>();
        day(calendar, date).get("scheduleIds").forEach(id -> ids.add(id.asLong()));
        return ids;
    }

    public static List<String> dots(Response calendar, String date) {
        List<String> dots = new ArrayList<>();
        day(calendar, date).get("dots").forEach(dot -> dots.add(dot.asString()));
        return dots;
    }

    /** 캘린더 응답에서 id로 일정을 찾는다. */
    public static JsonNode schedule(Response calendar, long scheduleId) {
        for (JsonNode schedule : calendar.node("schedules")) {
            if (schedule.get("id").asLong() == scheduleId) {
                return schedule;
            }
        }
        throw new AssertionError("캘린더에 일정 " + scheduleId + "이 없다");
    }

    public static Instant instant(JsonNode node) {
        return Instant.parse(node.asString());
    }
}
