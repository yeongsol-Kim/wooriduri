package com.wooriduri.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;

/** 리액션. 한 사람이 게시물마다 하나(피드 AC-19). */
@Entity
@Table(name = "reaction")
@IdClass(Reaction.Key.class)
class Reaction {

    @Id
    @Column(name = "post_id")
    private Long postId;

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, length = 8)
    private String emoji;

    protected Reaction() {
    }

    Long getPostId() {
        return postId;
    }

    Long getUserId() {
        return userId;
    }

    String getEmoji() {
        return emoji;
    }

    /** 복합 키(post_id, user_id). */
    static class Key implements Serializable {

        private Long postId;
        private Long userId;

        protected Key() {
        }

        @Override
        public boolean equals(Object other) {
            return other instanceof Key key && Objects.equals(postId, key.postId) && Objects.equals(userId, key.userId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(postId, userId);
        }
    }
}
