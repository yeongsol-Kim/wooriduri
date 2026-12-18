package com.wooriduri.account;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByNicknameAndTag(String nickname, String tag);

    /** 한 사람의 행을 잠근다. 닉네임을 동시에 바꿔도 횟수 제한(AC-7-1)을 넘지 않게 한다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    java.util.Optional<User> findByIdForUpdate(@Param("id") long id);

    /** 행을 id 순서로 잠근다. 여러 요청이 같은 사람들을 잠가도 순서가 같아 교착이 생기지 않는다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id in :ids order by u.id")
    List<User> findAllByIdForUpdate(@Param("ids") Collection<Long> ids);

    /** 커플이 아니고 마지막 활동이 기준 시각 이전인 게스트를 지운다(AC-28). */
    @Modifying
    @Query("delete from User u where u.coupleId is null and u.lastActiveAt <= :idleSince")
    int deleteIdleGuests(@Param("idleSince") Instant idleSince);
}
