package com.wooriduri.couple;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.wooriduri.account.UserDirectory;
import com.wooriduri.account.UserDirectory.UserView;
import com.wooriduri.account.dto.CoupleResponse;
import com.wooriduri.account.dto.PersonRole;
import com.wooriduri.account.dto.UserSummary;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.common.SlidingWindowLimiter.Reservation;

/**
 * 커플 연결, 해제, 커플 정보 (계정 AC-10, 11, 13~20, 23).
 */
@Service
public class CoupleService {

    /** 해제한 커플 데이터를 보관하는 기간(계정 정책 값). */
    static final Duration ARCHIVE_PERIOD = Duration.ofDays(7);

    private static final String CODE_PATTERN = "^\\d{6}$";

    /** 사귄 날로 고를 수 있는 가장 이른 날(D-day 정책 값). */
    static final LocalDate EARLIEST_STARTED_ON = LocalDate.of(1950, 1, 1);

    private final CoupleRepository couples;
    private final InviteRepository invites;
    private final UserDirectory userDirectory;
    private final WrongInviteCodeLimiter wrongCodeLimiter;
    private final TransactionTemplate transaction;
    private final Clock clock;

    CoupleService(CoupleRepository couples, InviteRepository invites, UserDirectory userDirectory,
            WrongInviteCodeLimiter wrongCodeLimiter, PlatformTransactionManager transactionManager, Clock clock) {
        this.couples = couples;
        this.invites = invites;
        this.userDirectory = userDirectory;
        this.wrongCodeLimiter = wrongCodeLimiter;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /**
     * 초대 코드나 링크로 커플이 된다. code와 linkToken 중 정확히 하나를 받는다.
     * 코드로 연결하면 틀린 코드 제한(AC-17)을 거친다. 링크는 추측할 수 없어서 제한하지 않는다.
     */
    public CoupleResponse connect(long userId, String code, String linkToken) {
        boolean hasCode = code != null;
        boolean hasLink = linkToken != null;
        if (hasCode == hasLink) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "code와 linkToken 중 하나만 보냅니다");
        }
        if (hasLink) {
            return transaction.execute(status -> connectInTransaction(userId, () -> findByLink(linkToken)));
        }
        if (!code.matches(CODE_PATTERN)) {
            throw ApiException.invalidField("code", "숫자 6자리여야 합니다");
        }

        Reservation attempt = wrongCodeLimiter.reserve(userId);
        try {
            CoupleResponse couple = transaction.execute(status -> connectInTransaction(userId, () -> findByCode(code)));
            attempt.release();
            return couple;
        } catch (ApiException e) {
            if (!isWrongCode(e)) {
                attempt.release();
            }
            throw e;
        } catch (RuntimeException e) {
            attempt.release();
            throw e;
        }
    }

    /**
     * 커플 연결을 해제한다(AC-19). 둘 다 즉시 커플이 아니게 되고, 커플 데이터는 7일 보관한다.
     * 커플이 아니면 409(COUPLE_REQUIRED).
     */
    @Transactional
    public void dissolve(long userId) {
        if (!dissolveIfInCouple(userId)) {
            throw coupleRequired();
        }
    }

    /**
     * 탈퇴하기 전에 커플을 해제한다(AC-27). 커플 행은 해제와 똑같이 7일 보관하고, 정리 작업(AC-21)이 지운다.
     * 커플이 아니거나 상대가 동시에 먼저 해제했으면 아무것도 하지 않는다.
     *
     * <p>커플 데이터(피드, 공동 할 일 등)를 만들면 여기서 "탈퇴하는 사람이 만든 커플 데이터"를 즉시 지워야 한다.
     */
    @Transactional
    public void leaveForWithdrawal(long userId) {
        dissolveIfInCouple(userId);
    }

    /** 커플이면 해제하고 true. 커플이 아니거나 이미 해제됐으면 false. */
    private boolean dissolveIfInCouple(long userId) {
        Long coupleId = userDirectory.get(userId).coupleId();
        if (coupleId == null) {
            return false;
        }
        Couple couple = couples.findById(coupleId).orElseThrow();
        List<Long> members = List.of(couple.getInviterId(), couple.getInviteeId());
        Map<Long, UserView> locked = userDirectory.lock(members);
        // 둘이 동시에 해제하면 늦은 쪽은 이미 커플이 아니다
        if (!coupleId.equals(locked.get(userId).coupleId())) {
            return false;
        }
        couple.dissolve(clock.instant());
        userDirectory.leaveCouple(members);
        return true;
    }

    /** 현재 커플 정보. 커플이 아니면 409(COUPLE_REQUIRED, AC-23). */
    @Transactional(readOnly = true)
    public CoupleResponse getCouple(long userId) {
        return findCurrentCouple(userId)
                .orElseThrow(CoupleService::coupleRequired);
    }

    private static ApiException coupleRequired() {
        return new ApiException(ErrorCode.COUPLE_REQUIRED, "커플 연결이 필요합니다");
    }

    /** 현재 커플 정보. 커플이 아니면 비어 있다. 내 정보(/me)에 쓴다. */
    @Transactional(readOnly = true)
    public Optional<CoupleResponse> findCurrentCouple(long userId) {
        UserView me = userDirectory.get(userId);
        if (!me.inCouple()) {
            return Optional.empty();
        }
        Couple couple = couples.findById(me.coupleId()).orElseThrow();
        return Optional.of(toResponse(couple, me, userDirectory.get(couple.partnerOf(userId))));
    }

    /** 현재 커플의 id와 두 사람(역할 포함). 커플이 아니면 비어 있다. 일정 등 커플 데이터의 권한 확인에 쓴다. */
    @Transactional(readOnly = true)
    public Optional<CoupleMembers> findCurrentMembers(long userId) {
        UserView me = userDirectory.get(userId);
        if (!me.inCouple()) {
            return Optional.empty();
        }
        Couple couple = couples.findById(me.coupleId()).orElseThrow();
        UserView partner = userDirectory.get(couple.partnerOf(userId));
        return Optional.of(new CoupleMembers(couple.getId(), summary(couple, me), summary(couple, partner)));
    }

    /** 현재 커플의 시간대와 사귄 날. 커플이 아니면 409(COUPLE_REQUIRED). D-day와 만날 시간 찾기가 날짜를 셀 때 쓴다. */
    @Transactional(readOnly = true)
    public CoupleDates requireCurrentDates(long userId) {
        Couple couple = currentCouple(userId);
        return new CoupleDates(couple.getId(), ZoneId.of(couple.getTimezone()), couple.getStartedOn());
    }

    /**
     * 현재 커플 행을 잠그고 시간대와 사귄 날을 돌려준다. 잠금은 부른 쪽 트랜잭션이 끝날 때 풀린다.
     * 커플 단위 한도(피드 사진 1,000장)를 두 사람이 동시에 넘지 않게 할 때 쓴다(피드 AC-9). 커플이 아니면 409(COUPLE_REQUIRED).
     */
    @Transactional
    public CoupleDates lockCurrentDates(long userId) {
        UserView me = userDirectory.get(userId);
        if (!me.inCouple()) {
            throw coupleRequired();
        }
        Couple couple = couples.findByIdForUpdate(me.coupleId()).orElseThrow();
        return new CoupleDates(couple.getId(), ZoneId.of(couple.getTimezone()), couple.getStartedOn());
    }

    /**
     * 사귄 날을 정하거나 바꾼다(D-day AC-1, 8, 9, 11). 범위는 1950-01-01부터 커플 시간대의 오늘까지다.
     * 커플이 아니면 409(COUPLE_REQUIRED), 범위 밖이면 400(OUT_OF_RANGE).
     */
    @Transactional
    public void changeStartedOn(long userId, LocalDate startedOn) {
        Couple couple = currentCouple(userId);
        if (startedOn == null) {
            throw ApiException.invalidField("startedOn", "사귄 날을 보내야 합니다");
        }
        LocalDate today = clock.instant().atZone(ZoneId.of(couple.getTimezone())).toLocalDate();
        if (startedOn.isBefore(EARLIEST_STARTED_ON) || startedOn.isAfter(today)) {
            throw new ApiException(ErrorCode.OUT_OF_RANGE, "사귄 날은 1950년 1월 1일부터 오늘까지 고를 수 있습니다",
                    List.of(new FieldError("startedOn", "1950-01-01부터 " + today + "까지")));
        }
        couple.changeStartedOn(startedOn);
    }

    private Couple currentCouple(long userId) {
        UserView me = userDirectory.get(userId);
        if (!me.inCouple()) {
            throw coupleRequired();
        }
        return couples.findById(me.coupleId()).orElseThrow();
    }

    /**
     * 잠금 순서는 언제나 사람 행(id 순) → 초대 행이다. 순서가 같아서 동시에 연결해도 교착이 생기지 않는다.
     */
    private CoupleResponse connectInTransaction(long userId, Supplier<Invite> findInvite) {
        Invite found = findInvite.get();
        long inviterId = found.getInviterId();
        if (inviterId == userId) {
            throw new ApiException(ErrorCode.INVITE_SELF, "자기 자신과는 연결할 수 없습니다");
        }

        Map<Long, UserView> locked = userDirectory.lock(List.of(userId, inviterId));
        UserView me = locked.get(userId);
        UserView inviter = locked.get(inviterId);
        if (me.inCouple()) {
            throw new ApiException(ErrorCode.ALREADY_IN_COUPLE, "이미 커플입니다");
        }

        Instant now = clock.instant();
        Invite invite = invites.findByIdForUpdate(found.getId()).orElseThrow(InviteService::invalid);
        // 기다리는 동안 다른 사람이 먼저 연결했으면 초대는 이미 쓰였거나 무효다(AC-18)
        if (!invite.isActive() || inviter.inCouple()) {
            throw InviteService.invalid();
        }
        if (invite.isExpiredAt(now)) {
            throw InviteService.expired();
        }

        Couple couple = restoreOrCreate(inviterId, userId, invite.getTimezone(), now);
        invite.markUsed();
        invites.revokeActive(List.of(userId, inviterId));
        userDirectory.joinCouple(List.of(userId, inviterId), couple.getId());
        return toResponse(couple, me, inviter);
    }

    /**
     * 7일 안에 해제한 같은 두 사람의 커플이 있으면 되살리고, 없으면 새로 만든다(AC-20, AC-21).
     * 7일이 지났으면 정리 작업이 아직 안 돌았어도 되살리지 않는다.
     */
    private Couple restoreOrCreate(long inviterId, long inviteeId, String timezone, Instant now) {
        return couples.findArchived(inviterId, inviteeId, Couple.Status.DISSOLVED, now.minus(ARCHIVE_PERIOD))
                .stream()
                .findFirst()
                .map(archived -> {
                    archived.restore();
                    return archived;
                })
                .orElseGet(() -> couples.save(new Couple(inviterId, inviteeId, timezone, now)));
    }

    /** 코드로 초대를 찾는다. 유효한 것이 없고 만료된 것만 있으면 410, 아무것도 없으면 404(AC-13, AC-14). */
    private Invite findByCode(String code) {
        Instant now = clock.instant();
        List<Invite> active = invites.findByCodeAndStatus(code, Invite.Status.ACTIVE);
        return active.stream()
                .filter(invite -> !invite.isExpiredAt(now))
                .max(Comparator.comparing(Invite::getId))
                .orElseThrow(() -> active.isEmpty() ? InviteService.invalid() : InviteService.expired());
    }

    private Invite findByLink(String linkToken) {
        Invite invite = invites.findByLinkToken(linkToken)
                .filter(Invite::isActive)
                .orElseThrow(InviteService::invalid);
        if (invite.isExpiredAt(clock.instant())) {
            throw InviteService.expired();
        }
        return invite;
    }

    /** 틀린 코드로 세는 결과: 없는 코드, 만료, 쓰였거나 무효(사람 결정, 2026-12-14). */
    private static boolean isWrongCode(ApiException e) {
        return e.code() == ErrorCode.INVITE_INVALID || e.code() == ErrorCode.INVITE_EXPIRED;
    }

    private static CoupleResponse toResponse(Couple couple, UserView me, UserView partner) {
        return new CoupleResponse(
                summary(couple, me),
                summary(couple, partner),
                couple.getTimezone(),
                couple.getStartedOn(),
                partner.hairStyle());
    }

    private static UserSummary summary(Couple couple, UserView user) {
        PersonRole role = couple.isInviter(user.id()) ? PersonRole.INVITER : PersonRole.INVITEE;
        return new UserSummary(user.id(), user.nickname(), user.tag(), role);
    }
}
