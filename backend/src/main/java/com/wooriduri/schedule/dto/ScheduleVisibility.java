package com.wooriduri.schedule.dto;

/** 일정 공개 범위(일정 AC-21~26). SHARED는 같이 보기, PRIVATE는 나만 보기(상대에게는 시간만). 나만 보기는 내 일정에만 쓴다. */
public enum ScheduleVisibility {
    SHARED,
    PRIVATE
}
