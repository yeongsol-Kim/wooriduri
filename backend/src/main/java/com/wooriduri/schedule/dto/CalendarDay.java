package com.wooriduri.schedule.dto;

import com.wooriduri.account.dto.PersonRole;
import com.wooriduri.todo.dto.TodoKind;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

public record CalendarDay(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) LocalDate date,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) DayFill fill,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "fill이 COUPLE일 때, 그날 개인 일정이 있는 사람의 점") List<PersonRole> dots,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "그날 마감인 완료하지 않은 할 일이 있는지 (할 일 AC-11, 11-1). 색에는 영향이 없다") boolean hasTodo,
        @ArraySchema(maxItems = 3, arraySchema = @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "날짜 숫자 아래 찍을 할 일 점 (할 일 AC-11-2). 그날 마감인 완료하지 않은 할 일 하나에 하나, "
                        + "우리 할 일(COUPLE) 먼저 그다음 내 개인 할 일(PERSONAL), 합쳐 최대 3개. 상대의 개인 할 일은 넣지 않는다"))
                List<TodoKind> todoDots,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "그날에 속하는 일정의 id. 종일 일정 먼저, 그다음 시작 시각 순") List<Long> scheduleIds) {
}
