package com.wooriduri.schedule;

import com.wooriduri.account.dto.UserSummary;
import java.util.ArrayList;
import java.util.List;

/**
 * 일정을 보는 사람과 그 사람의 현재 커플. 매 요청마다 DB의 현재 커플로 만든다(ADR-0002).
 * 커플이 아니면 partner와 coupleId가 없고, 자기 색은 초대한 사람 색(주황)이다(일정 명세 "캘린더 화면").
 *
 * <p>권한 모델(아키텍처 4장): 내 일정은 나와 현재 상대가 보고 나만 고친다. 우리 일정은 그 커플 두 사람이 보고 고친다.
 */
record Viewer(UserSummary me, UserSummary partner, Long coupleId) {

    boolean canSee(Schedule schedule) {
        if (schedule.isCouple()) {
            return coupleId != null && coupleId.equals(schedule.getCoupleId());
        }
        return isMe(schedule.getOwnerId()) || isPartner(schedule.getOwnerId());
    }

    boolean canEdit(Schedule schedule) {
        if (schedule.isCouple()) {
            return canSee(schedule);
        }
        return isMe(schedule.getOwnerId());
    }

    /** 내가 만든 일정인지. */
    boolean isOwner(Schedule schedule) {
        return isMe(schedule.getOwnerId());
    }

    /** 보이는 일정을 만든 사람. 보이는 일정은 나 아니면 현재 상대가 만든 것이다. */
    UserSummary owner(Schedule schedule) {
        if (isMe(schedule.getOwnerId())) {
            return me;
        }
        if (isPartner(schedule.getOwnerId())) {
            return partner;
        }
        throw new IllegalStateException("보이지 않는 일정의 만든 사람을 찾았다: " + schedule.getId());
    }

    /** 내 일정을 보여 줄 사람들: 나와 현재 상대. */
    List<Long> personalOwners() {
        List<Long> owners = new ArrayList<>(List.of(me.id()));
        if (partner != null) {
            owners.add(partner.id());
        }
        return owners;
    }

    private boolean isMe(long userId) {
        return me.id() == userId;
    }

    private boolean isPartner(long userId) {
        return partner != null && partner.id() == userId;
    }
}
