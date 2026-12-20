package com.wooriduri.todo;

import com.wooriduri.todo.dto.TodoKind;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/**
 * 할 일. 개인 할 일은 couple_id가 없어서 커플 해제·재연결과 상관없이 만든 사람에게 남는다(설계 결정 3).
 * 우리 할 일은 커플에 묶여 커플과 함께 보관·삭제된다.
 */
@Entity
@Table(name = "todo")
class Todo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TodoKind kind;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /** 우리 할 일만 있다. */
    @Column(name = "couple_id")
    private Long coupleId;

    @Column(nullable = false, length = 50)
    private String title;

    @Column(name = "due_date")
    private LocalDate dueDate;

    /** null이면 미완료. */
    @Column(name = "done_at")
    private Instant doneAt;

    @Column(name = "done_by_id")
    private Long doneById;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Todo() {
    }

    Todo(TodoKind kind, long ownerId, Long coupleId, String title, LocalDate dueDate, Instant now) {
        this.kind = kind;
        this.ownerId = ownerId;
        this.coupleId = coupleId;
        this.title = title;
        this.dueDate = dueDate;
        this.createdAt = now;
    }

    void change(String title, LocalDate dueDate) {
        this.title = title;
        this.dueDate = dueDate;
    }

    /** 완료로 만든다. 이미 완료면 처음 완료한 사람과 시각을 그대로 둔다(할 일 AC-7: 뒤집기가 아니다). */
    void complete(long userId, Instant now) {
        if (doneAt == null) {
            doneAt = now;
            doneById = userId;
        }
    }

    void uncomplete() {
        doneAt = null;
        doneById = null;
    }

    boolean isCouple() {
        return kind == TodoKind.COUPLE;
    }

    boolean isDone() {
        return doneAt != null;
    }

    Long getId() {
        return id;
    }

    TodoKind getKind() {
        return kind;
    }

    Long getOwnerId() {
        return ownerId;
    }

    Long getCoupleId() {
        return coupleId;
    }

    String getTitle() {
        return title;
    }

    LocalDate getDueDate() {
        return dueDate;
    }

    Instant getDoneAt() {
        return doneAt;
    }

    Long getDoneById() {
        return doneById;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
