package com.wooriduri.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture.Guest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/**
 * 할 일을 만들고 부르는 테스트 도우미(할 일 명세).
 */
public class TodoFixture {

    private final ApiClient api;

    public TodoFixture(ApiClient api) {
        this.api = api;
    }

    /** 할 일 만들기 요청 본문. dueDate가 null이면 넣지 않는다. */
    public static Map<String, Object> todo(String kind, String title, String dueDate) {
        Map<String, Object> body = new HashMap<>();
        body.put("kind", kind);
        body.put("title", title);
        if (dueDate != null) {
            body.put("dueDate", dueDate);
        }
        return body;
    }

    public Response create(Guest who, Map<String, Object> body) {
        return api.post("/todos", body, who.token());
    }

    /** 할 일을 만들고 성공을 확인한 뒤 id를 돌려준다. */
    public long created(Guest who, String kind, String title, String dueDate) {
        Response response = create(who, todo(kind, title, dueDate));
        assertThat(response.status()).as("할 일 만들기: " + title).isEqualTo(201);
        return response.node("id").asLong();
    }

    public Response list(Guest who) {
        return api.get("/todos", who.token());
    }

    /** 목록을 불러오고 성공을 확인한다. */
    public Response listOk(Guest who) {
        Response response = list(who);
        assertThat(response.status()).as("할 일 목록").isEqualTo(200);
        return response;
    }

    public Response update(Guest who, long todoId, String title, String dueDate) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        body.put("dueDate", dueDate);
        return api.patch("/todos/" + todoId, body, who.token());
    }

    public Response delete(Guest who, long todoId) {
        return api.delete("/todos/" + todoId, who.token());
    }

    public Response complete(Guest who, long todoId) {
        return api.put("/todos/" + todoId + "/completion", null, who.token());
    }

    public Response uncomplete(Guest who, long todoId) {
        return api.delete("/todos/" + todoId + "/completion", who.token());
    }

    /** 목록의 제목을 순서대로. */
    public static List<String> titles(Response list) {
        List<String> titles = new ArrayList<>();
        list.body().forEach(todo -> titles.add(todo.get("title").asString()));
        return titles;
    }

    /** 목록의 id를 순서대로. */
    public static List<Long> ids(Response list) {
        List<Long> ids = new ArrayList<>();
        list.body().forEach(todo -> ids.add(todo.get("id").asLong()));
        return ids;
    }

    /** 목록에서 id로 할 일 하나를 찾는다. */
    public static JsonNode find(Response list, long todoId) {
        for (JsonNode todo : list.body()) {
            if (todo.get("id").asLong() == todoId) {
                return todo;
            }
        }
        throw new AssertionError("목록에 할 일 " + todoId + "이 없다");
    }
}
