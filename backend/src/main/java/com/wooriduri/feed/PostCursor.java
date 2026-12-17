package com.wooriduri.feed;

import com.wooriduri.common.ApiException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;

/**
 * 다음 페이지 커서. 마지막으로 준 게시물의 정렬 값이다. 그 사이 게시물이 더 올라와도 이미 본 것이 다시 나오거나
 * 빠지지 않는다(피드 AC-12). 순서(order)마다 모양이 달라서, 다른 순서의 커서는 받지 않는다.
 */
record PostCursor(PostOrder order, LocalDate startDate, Instant createdAt, long id) {

    static PostCursor after(PostOrder order, Post post) {
        return new PostCursor(order, post.getStartDate(), post.getCreatedAt(), post.getId());
    }

    String encode() {
        String raw = order.name() + "|" + startDate + "|" + createdAt + "|" + id;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    static PostCursor decode(String value, PostOrder expected) {
        try {
            String[] parts = new String(Base64.getUrlDecoder().decode(value), StandardCharsets.UTF_8).split("\\|");
            PostOrder order = PostOrder.valueOf(parts[0]);
            if (order != expected || parts.length != 4) {
                throw new IllegalArgumentException("순서가 다른 커서");
            }
            return new PostCursor(order, LocalDate.parse(parts[1]), Instant.parse(parts[2]), Long.parseLong(parts[3]));
        } catch (RuntimeException e) {
            throw ApiException.invalidField("cursor", "이전 응답의 nextCursor를 같은 order로 보내야 합니다");
        }
    }
}
