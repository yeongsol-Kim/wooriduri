package com.wooriduri.account;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.wooriduri.account.dto.HairStyle;
import com.wooriduri.common.ApiException;

/**
 * 다른 기능이 사용자 정보를 읽고 쓸 때 거치는 창구. 다른 기능은 users 테이블을 직접 읽지 않는다(CLAUDE.md 8장).
 */
@Service
public class UserDirectory {

    private final UserRepository users;

    UserDirectory(UserRepository users) {
        this.users = users;
    }

    /** 로그인한 사용자를 찾는다. 없으면(탈퇴 등) 401이다. */
    @Transactional(readOnly = true)
    public UserView get(long userId) {
        return users.findById(userId).map(UserView::of).orElseThrow(ApiException::unauthorized);
    }

    /**
     * 사람들의 행을 id 순서로 잠그고 지금 값을 돌려준다. 트랜잭션 안에서 불러야 한다.
     * 커플 연결처럼 두 사람의 상태를 함께 확인하고 바꿀 때 쓴다(계정 AC-16, AC-18).
     */
    @Transactional
    public Map<Long, UserView> lock(Collection<Long> userIds) {
        List<User> locked = users.findAllByIdForUpdate(userIds);
        if (locked.size() != userIds.stream().distinct().count()) {
            throw ApiException.unauthorized();
        }
        return locked.stream().map(UserView::of).collect(Collectors.toMap(UserView::id, Function.identity()));
    }

    /** 사람들을 커플로 묶는다. lock으로 잠근 같은 트랜잭션 안에서 부른다. */
    @Transactional
    public void joinCouple(Collection<Long> userIds, long coupleId) {
        users.findAllById(userIds).forEach(user -> user.joinCouple(coupleId));
    }

    /** 사람들의 커플을 비운다(해제, AC-19). lock으로 잠근 같은 트랜잭션 안에서 부른다. */
    @Transactional
    public void leaveCouple(Collection<Long> userIds) {
        users.findAllById(userIds).forEach(User::leaveCouple);
    }

    public record UserView(long id, String nickname, String tag, Long coupleId, HairStyle hairStyle) {

        static UserView of(User user) {
            return new UserView(user.getId(), user.getNickname(), user.getTag(), user.getCoupleId(),
                    user.getHairStyle());
        }

        public boolean inCouple() {
            return coupleId != null;
        }
    }
}
