package com.wooriduri.schedule;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ScheduleRepository extends JpaRepository<Schedule, Long> {

    /** 수정·삭제할 일정을 잠근다. 동시에 저장하면 늦은 쪽은 먼저 저장한 version을 보고 409가 된다(일정 AC-18). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Schedule s where s.id = :id")
    Optional<Schedule> findByIdForUpdate(@Param("id") long id);

    /**
     * 사람들의 내 일정 중 기간에 걸친 것(일정 AC-7, 8, 8-1).
     * 종일 일정은 날짜로, 끝 시각이 있는 시간 일정은 [from, to)와 겹치는지로, 끝 미정 일정은 시작 시각으로 본다.
     */
    @Query("""
            select s from Schedule s
            where s.kind = com.wooriduri.schedule.dto.ScheduleKind.PERSONAL
              and s.ownerId in :owners
              and ((s.allDay = true and s.startDate <= :lastDay and s.endDate >= :firstDay)
                or (s.allDay = false and s.endAt is not null and s.startAt < :to and s.endAt > :from)
                or (s.allDay = false and s.endAt is null and s.startAt >= :from and s.startAt < :to))
            """)
    List<Schedule> findPersonalInRange(@Param("owners") Collection<Long> owners,
            @Param("firstDay") LocalDate firstDay, @Param("lastDay") LocalDate lastDay,
            @Param("from") Instant from, @Param("to") Instant to);

    /** 커플의 우리 일정 중 기간에 걸친 것. 기간 조건은 findPersonalInRange와 같다. */
    @Query("""
            select s from Schedule s
            where s.kind = com.wooriduri.schedule.dto.ScheduleKind.COUPLE
              and s.coupleId = :coupleId
              and ((s.allDay = true and s.startDate <= :lastDay and s.endDate >= :firstDay)
                or (s.allDay = false and s.endAt is not null and s.startAt < :to and s.endAt > :from)
                or (s.allDay = false and s.endAt is null and s.startAt >= :from and s.startAt < :to))
            """)
    List<Schedule> findCoupleInRange(@Param("coupleId") long coupleId,
            @Param("firstDay") LocalDate firstDay, @Param("lastDay") LocalDate lastDay,
            @Param("from") Instant from, @Param("to") Instant to);
}
