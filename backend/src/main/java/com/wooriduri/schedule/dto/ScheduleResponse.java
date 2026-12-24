package com.wooriduri.schedule.dto;

import com.wooriduri.account.dto.UserSummary;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

@Schema(name = "Schedule", description = """
        상대의 나만 보기 일정이면(일정 AC-23) title은 서버가 넣은 "비공개 일정", location과 memo는 null이다.
        시간과 날짜는 그대로 준다. 진짜 제목·장소·메모는 상대에게 보내지 않는다(2026-12-21 사람 결정)""")
public record ScheduleResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~30자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean allDay,
        @Schema(nullable = true) Instant startAt,
        @Schema(nullable = true) Instant endAt,
        @Schema(nullable = true) LocalDate startDate,
        @Schema(nullable = true) LocalDate endDate,
        @Schema(nullable = true, description = "최대 50자") String location,
        @Schema(nullable = true, description = "최대 500자") String memo,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ScheduleKind kind,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ScheduleVisibility visibility,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "바쁘지 않음. 상대의 나만 보기 일정이어도 그대로 준다 (일정 AC-27, 32)") boolean notBusy,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "만든 사람") UserSummary owner,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "내가 수정·삭제할 수 있는지. 상대의 개인 일정이면 false") boolean editable,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Integer version) implements ScheduleFields {
}
