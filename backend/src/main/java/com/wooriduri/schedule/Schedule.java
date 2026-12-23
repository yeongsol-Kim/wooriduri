package com.wooriduri.schedule;

import com.wooriduri.schedule.dto.ScheduleKind;
import com.wooriduri.schedule.dto.ScheduleVisibility;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;

/**
 * 일정. 시간 일정은 UTC 시각(startAt, endAt), 종일 일정은 날짜(startDate, endDate)로 저장한다(아키텍처 설계 결정 6).
 * 내 일정은 couple_id가 없어서 커플 해제·재연결과 상관없이 만든 사람에게 남는다(설계 결정 3).
 */
@Entity
@Table(name = "schedule")
class Schedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ScheduleKind kind;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /** 공개 범위(일정 AC-21~26). 나만 보기는 내 일정에만 있다(DB 규칙 ck_schedule_private_personal). */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ScheduleVisibility visibility = ScheduleVisibility.SHARED;

    /** 바쁘지 않음(일정 AC-27~32). 켜면 만날 시간 찾기에서 바쁜 시간으로 치지 않는다. 캘린더 색은 그대로다. */
    @Column(name = "not_busy", nullable = false)
    private boolean notBusy;

    /** 우리 일정만 있다. */
    @Column(name = "couple_id")
    private Long coupleId;

    @Column(nullable = false, length = 30)
    private String title;

    @Column(name = "all_day", nullable = false)
    private boolean allDay;

    @Column(name = "start_at")
    private Instant startAt;

    /** 시간 일정에서 null이면 끝 미정. */
    @Column(name = "end_at")
    private Instant endAt;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(length = 50)
    private String location;

    @Column(length = 500)
    private String memo;

    /** 동시 수정 감지(일정 AC-18, 설계 결정 7). 저장할 때마다 1씩 오른다. */
    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Schedule() {
    }

    Schedule(ScheduleKind kind, ScheduleVisibility visibility, boolean notBusy, long ownerId, Long coupleId,
            ScheduleValues values, Instant now) {
        this.kind = kind;
        this.visibility = visibility;
        this.notBusy = notBusy;
        this.ownerId = ownerId;
        this.coupleId = coupleId;
        this.createdAt = now;
        change(values);
    }

    void change(ScheduleValues values) {
        this.title = values.title();
        this.allDay = values.allDay();
        this.startAt = values.startAt();
        this.endAt = values.endAt();
        this.startDate = values.startDate();
        this.endDate = values.endDate();
        this.location = values.location();
        this.memo = values.memo();
    }

    void changeVisibility(ScheduleVisibility visibility) {
        this.visibility = visibility;
    }

    void changeNotBusy(boolean notBusy) {
        this.notBusy = notBusy;
    }

    boolean isNotBusy() {
        return notBusy;
    }

    boolean isPrivate() {
        return visibility == ScheduleVisibility.PRIVATE;
    }

    boolean isCouple() {
        return kind == ScheduleKind.COUPLE;
    }

    Long getId() {
        return id;
    }

    ScheduleKind getKind() {
        return kind;
    }

    ScheduleVisibility getVisibility() {
        return visibility;
    }

    long getOwnerId() {
        return ownerId;
    }

    Long getCoupleId() {
        return coupleId;
    }

    String getTitle() {
        return title;
    }

    boolean isAllDay() {
        return allDay;
    }

    Instant getStartAt() {
        return startAt;
    }

    Instant getEndAt() {
        return endAt;
    }

    LocalDate getStartDate() {
        return startDate;
    }

    LocalDate getEndDate() {
        return endDate;
    }

    String getLocation() {
        return location;
    }

    String getMemo() {
        return memo;
    }

    int getVersion() {
        return version;
    }
}
