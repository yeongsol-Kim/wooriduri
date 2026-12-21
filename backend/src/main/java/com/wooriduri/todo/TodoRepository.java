package com.wooriduri.todo;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface TodoRepository extends JpaRepository<Todo, Long> {

    /** 수정·완료·삭제할 할 일을 잠근다. 둘이 동시에 완료해도 완료 하나로 남는다(할 일 AC-7). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Todo t where t.id = :id")
    Optional<Todo> findByIdForUpdate(@Param("id") long id);

    @Query("select t from Todo t where t.kind = com.wooriduri.todo.dto.TodoKind.PERSONAL and t.ownerId = :ownerId")
    List<Todo> findPersonal(@Param("ownerId") long ownerId);

    @Query("select t from Todo t where t.kind = com.wooriduri.todo.dto.TodoKind.COUPLE and t.coupleId = :coupleId")
    List<Todo> findCouple(@Param("coupleId") long coupleId);

    @Query("""
            select count(t) from Todo t
            where t.kind = com.wooriduri.todo.dto.TodoKind.PERSONAL and t.ownerId = :ownerId and t.doneAt is null
            """)
    long countOpenPersonal(@Param("ownerId") long ownerId);

    @Query("""
            select count(t) from Todo t
            where t.kind = com.wooriduri.todo.dto.TodoKind.COUPLE and t.coupleId = :coupleId and t.doneAt is null
            """)
    long countOpenCouple(@Param("coupleId") long coupleId);

    /** 사람의 미완료 개인 할 일 중 기간 안에 마감인 것의 마감일. 할 일 하나에 하나(할 일 AC-11, 11-1, 11-2). */
    @Query("""
            select t.dueDate from Todo t
            where t.kind = com.wooriduri.todo.dto.TodoKind.PERSONAL and t.ownerId = :ownerId and t.doneAt is null
              and t.dueDate between :firstDay and :lastDay
            """)
    List<LocalDate> findOpenPersonalDueDates(@Param("ownerId") long ownerId,
            @Param("firstDay") LocalDate firstDay, @Param("lastDay") LocalDate lastDay);

    /** 커플의 미완료 우리 할 일 중 기간 안에 마감인 것의 마감일. 할 일 하나에 하나. */
    @Query("""
            select t.dueDate from Todo t
            where t.kind = com.wooriduri.todo.dto.TodoKind.COUPLE and t.coupleId = :coupleId and t.doneAt is null
              and t.dueDate between :firstDay and :lastDay
            """)
    List<LocalDate> findOpenCoupleDueDates(@Param("coupleId") long coupleId,
            @Param("firstDay") LocalDate firstDay, @Param("lastDay") LocalDate lastDay);
}
