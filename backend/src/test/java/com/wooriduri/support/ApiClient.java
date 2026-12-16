package com.wooriduri.support;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * 테스트에서 실제 HTTP로 서버를 부른다. 앱이 서버를 부르는 방식과 같다.
 */
public class ApiClient {

    private final HttpClient http = HttpClient.newHttpClient();
    private final String baseUrl;
    private final JsonMapper json;

    public ApiClient(int port, JsonMapper json) {
        this.baseUrl = "http://localhost:" + port;
        this.json = json;
    }

    public Response get(String path, String accessToken) {
        return send("GET", path, null, accessToken);
    }

    public Response post(String path, Object body, String accessToken) {
        return send("POST", path, body, accessToken);
    }

    public Response patch(String path, Object body, String accessToken) {
        return send("PATCH", path, body, accessToken);
    }

    public Response put(String path, Object body, String accessToken) {
        return send("PUT", path, body, accessToken);
    }

    public Response delete(String path, String accessToken) {
        return send("DELETE", path, null, accessToken);
    }

    private Response send(String method, String path, Object body, String accessToken) {
        try {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                    .header("Accept", "application/json");
            if (accessToken != null) {
                request.header("Authorization", "Bearer " + accessToken);
            }
            if (body == null) {
                request.method(method, HttpRequest.BodyPublishers.noBody());
            } else {
                request.header("Content-Type", "application/json");
                request.method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            }
            HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            JsonNode parsed = response.body() == null || response.body().isBlank()
                    ? null
                    : json.readTree(response.body());
            return new Response(response.statusCode(), parsed);
        } catch (Exception e) {
            throw new IllegalStateException(method + " " + path + " 요청 실패", e);
        }
    }

    public record Response(int status, JsonNode body) {

        public String text(String... path) {
            JsonNode node = body;
            for (String key : path) {
                node = node == null ? null : node.get(key);
            }
            return node == null || node.isNull() ? null : node.asString();
        }

        public JsonNode node(String... path) {
            JsonNode node = body;
            for (String key : path) {
                node = node == null ? null : node.get(key);
            }
            return node;
        }
    }
}
