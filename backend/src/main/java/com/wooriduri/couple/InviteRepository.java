package com.wooriduri.couple;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

interface InviteRepository extends JpaRepository<Invite, Long> {

    /** 이 코드를 가진 초대. 코드는 유효한 것끼리만 유일해서 여러 개일 수 있다. */
    List<Invite> findByCodeAndStatus(String code, Invite.Status status);

    boolean existsByCodeAndStatusAndExpiresAtAfter(String code, Invite.Status status, Instant now);

    Optional<Invite> findByLinkToken(String linkToken);

    List<Invite> findByInviterIdAndStatusAndExpiresAtAfterOrderByIdDesc(
            long inviterId, Invite.Status status, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Invite i where i.id = :id")
    Optional<Invite> findByIdForUpdate(@Param("id") long id);

    /** 사람들의 ACTIVE 초대를 모두 무효로 한다(AC-8, AC-10). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Invite i set i.status = :revoked where i.inviterId in :inviterIds and i.status = :active")
    int changeStatus(@Param("inviterIds") Collection<Long> inviterIds,
            @Param("active") Invite.Status active, @Param("revoked") Invite.Status revoked);

    default int revokeActive(Collection<Long> inviterIds) {
        return changeStatus(inviterIds, Invite.Status.ACTIVE, Invite.Status.REVOKED);
    }
}
