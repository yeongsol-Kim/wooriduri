package com.wooriduri.couple;

import java.time.Instant;
import java.util.List;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface CoupleRepository extends JpaRepository<Couple, Long> {

    /** 커플 행을 잠근다. 커플 단위 한도(피드 사진 1,000장, 피드 AC-9)를 동시에 넘지 않게 할 때 쓴다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Couple c where c.id = :id")
    Optional<Couple> findByIdForUpdate(@Param("id") long id);

    /** 이 두 사람이 해제한 커플 중 아직 보관 중인 것, 최근 해제한 것부터(AC-20). 누가 초대했는지는 따지지 않는다. */
    @Query("""
            select c from Couple c
            where c.status = :dissolved and c.dissolvedAt > :keptSince
              and ((c.inviterId = :a and c.inviteeId = :b) or (c.inviterId = :b and c.inviteeId = :a))
            order by c.dissolvedAt desc
            """)
    List<Couple> findArchived(@Param("a") long a, @Param("b") long b,
            @Param("dissolved") Couple.Status dissolved, @Param("keptSince") Instant keptSince);

    /** 보관 기간이 끝난 해제 커플을 지운다(AC-21). */
    @Modifying
    @Query("delete from Couple c where c.status = :dissolved and c.dissolvedAt <= :keptSince")
    int deleteArchivedBefore(@Param("dissolved") Couple.Status dissolved, @Param("keptSince") Instant keptSince);
}
