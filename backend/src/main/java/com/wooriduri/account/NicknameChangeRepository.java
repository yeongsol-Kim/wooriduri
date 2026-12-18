package com.wooriduri.account;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface NicknameChangeRepository extends JpaRepository<NicknameChange, Long> {

    /** 기준 시각보다 뒤에 바꾼 기록을 오래된 순으로. */
    List<NicknameChange> findByUserIdAndChangedAtAfterOrderByChangedAtAsc(long userId, Instant since);

    /** 더 이상 세지 않는 오래된 기록을 지운다. */
    @Modifying
    @Query("delete from NicknameChange c where c.userId = :userId and c.changedAt <= :since")
    void deleteOlderThan(@Param("userId") long userId, @Param("since") Instant since);
}
