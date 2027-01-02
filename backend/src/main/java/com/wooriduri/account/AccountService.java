package com.wooriduri.account;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.wooriduri.account.dto.AuthResponse;
import com.wooriduri.account.dto.HairStyle;
import com.wooriduri.account.dto.MeResponse;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.SlidingWindowLimiter;
import com.wooriduri.couple.CoupleService;

/**
 * 게스트 계정 만들기와 내 정보 (계정 AC-1~4, 7, 7-1, 7-2). 내 정보에는 현재 커플(AC-10)이 들어간다.
 */
@Service
public class AccountService {

    /** 무작위 태그가 계속 겹칠 때 포기하기 전까지 시도하는 횟수. */
    private static final int MAX_TAG_ATTEMPTS = 50;

    private final UserRepository users;
    private final NicknameChangeRepository nicknameChanges;
    private final TagGenerator tagGenerator;
    private final TokenService tokenService;
    private final GuestCreationLimiter creationLimiter;
    private final CoupleService coupleService;
    private final TransactionTemplate transaction;
    private final Clock clock;

    AccountService(UserRepository users, NicknameChangeRepository nicknameChanges, TagGenerator tagGenerator, TokenService tokenService,
            GuestCreationLimiter creationLimiter, CoupleService coupleService,
            PlatformTransactionManager transactionManager, Clock clock) {
        this.users = users;
        this.nicknameChanges = nicknameChanges;
        this.tagGenerator = tagGenerator;
        this.tokenService = tokenService;
        this.creationLimiter = creationLimiter;
        this.coupleService = coupleService;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /**
     * 게스트 계정을 만든다(AC-1~4). 닉네임을 먼저 검사하고, 생성 제한 자리를 잡은 뒤 저장한다.
     * 저장이 커밋까지 실패하면 잡은 자리를 돌려준다. 만들어지지 않은 계정은 제한에 세지 않는다.
     */
    public AuthResponse createGuest(String rawNickname, String clientIp) {
        Nickname nickname = Nickname.of(rawNickname);
        SlidingWindowLimiter.Reservation reservation = creationLimiter.reserve(clientIp);
        try {
            return transaction.execute(status -> {
                Instant now = clock.instant();
                User user = users.save(new User(nickname, freeTag(nickname, null), now));
                return new AuthResponse(MeResponse.of(user, NicknameChangeAllowance.FULL, null),
                        tokenService.issue(user.getId()));
            });
        } catch (RuntimeException e) {
            reservation.release();
            throw e;
        }
    }

    @Transactional
    public MeResponse getMe(long userId) {
        return toMe(findUser(userId));
    }

    /**
     * 닉네임을 바꾼다(AC-7). 최근 7일에 3번 바꿨으면 막는다(AC-7-1).
     * 지금과 같은 닉네임이면 아무것도 바꾸지 않고 세지도 않는다.
     */
    @Transactional
    public MeResponse rename(long userId, String rawNickname) {
        Nickname nickname = Nickname.of(rawNickname);
        User user = users.findByIdForUpdate(userId).orElseThrow(ApiException::unauthorized);
        if (!nickname.value().equals(user.getNickname())) {
            Instant now = clock.instant();
            if (allowance(userId, now).changesLeft() == 0) {
                throw new ApiException(ErrorCode.NICKNAME_CHANGE_LIMIT_EXCEEDED, "닉네임은 7일에 3번까지 바꿀 수 있어요");
            }
            user.rename(nickname, freeTag(nickname, user.getTag()));
            nicknameChanges.deleteOlderThan(userId, NicknameChangeAllowance.windowStart(now));
            nicknameChanges.save(new NicknameChange(userId, now));
        }
        return toMe(user);
    }

    /** 내 캐릭터의 머리 모양을 바꾼다(AC-34, 35). 횟수를 제한하지 않는다. */
    @Transactional
    public MeResponse changeHairStyle(long userId, String rawHairStyle) {
        HairStyle hairStyle = HairStyle.of(rawHairStyle);
        User user = users.findByIdForUpdate(userId).orElseThrow(ApiException::unauthorized);
        user.changeHairStyle(hairStyle);
        return toMe(user);
    }

    /**
     * 회원 탈퇴(AC-27). 커플이면 먼저 해제하고(커플 데이터는 7일 보관) 계정을 즉시 지운다.
     * 리프레시 토큰과 초대는 DB에서 함께 지워진다(ON DELETE CASCADE).
     * 남은 액세스 토큰은 매 요청 DB에서 사용자를 찾으므로 401이 된다.
     *
     * <p>내 일정과 내가 만든 우리 일정도 DB에서 함께 지워진다(V4, ON DELETE CASCADE). 내 할 일과 내가 만든 우리 할 일도 같은 방식으로 지워진다(V7).
     * 내가 올린 게시물과 사진, 남긴 리액션도 같은 방식으로 지워지고, 사진 파일은 지울 목록에 오른다(V5, PhotoFileCleanup).
     */
    @Transactional
    public void withdraw(long userId) {
        findUser(userId);
        coupleService.leaveForWithdrawal(userId);
        users.deleteById(userId);
    }

    private MeResponse toMe(User user) {
        return MeResponse.of(user, allowance(user.getId(), clock.instant()),
                coupleService.findCurrentCouple(user.getId()).orElse(null));
    }

    /** 지금부터 거꾸로 7일 안의 변경으로 남은 횟수를 센다(AC-7-2). */
    private NicknameChangeAllowance allowance(long userId, Instant now) {
        List<Instant> recent = nicknameChanges
                .findByUserIdAndChangedAtAfterOrderByChangedAtAsc(userId, NicknameChangeAllowance.windowStart(now))
                .stream().map(NicknameChange::getChangedAt).toList();
        return NicknameChangeAllowance.of(recent);
    }

    private User findUser(long userId) {
        return users.findById(userId).orElseThrow(ApiException::unauthorized);
    }

    /** 닉네임과 겹치지 않는 태그를 고른다. 지금 태그를 먼저 시도한다(AC-7). */
    private String freeTag(Nickname nickname, String preferred) {
        if (preferred != null && !users.existsByNicknameAndTag(nickname.value(), preferred)) {
            return preferred;
        }
        for (int attempt = 0; attempt < MAX_TAG_ATTEMPTS; attempt++) {
            String tag = tagGenerator.next();
            if (!users.existsByNicknameAndTag(nickname.value(), tag)) {
                return tag;
            }
        }
        throw new IllegalStateException("닉네임 '" + nickname.value() + "'에 쓸 수 있는 태그를 찾지 못했다");
    }
}
