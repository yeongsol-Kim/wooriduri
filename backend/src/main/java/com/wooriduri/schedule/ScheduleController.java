package com.wooriduri.schedule;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.schedule.dto.CalendarMonth;
import com.wooriduri.schedule.dto.ScheduleInput;
import com.wooriduri.schedule.dto.ScheduleResponse;
import com.wooriduri.schedule.dto.UpdateScheduleRequest;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(produces = "application/json")
class ScheduleController {

    private final ScheduleService scheduleService;

    ScheduleController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    /** 일정 AC-7~13, 19. 잘못된 달이나 시간대는 400 */
    @GetMapping("/calendar")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    CalendarMonth calendar(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(schema = @Schema(pattern = "^\\d{4}-(0[1-9]|1[0-2])$")) @RequestParam String month,
            @RequestParam String timezone) {
        return scheduleService.calendar(CurrentUser.id(jwt), month, timezone);
    }

    /** 일정 AC-1~6 */
    @PostMapping(path = "/schedules", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    ScheduleResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody ScheduleInput input) {
        return scheduleService.create(CurrentUser.id(jwt), input);
    }

    /** 일정 AC-10, 19, 20 */
    @GetMapping("/schedules/{scheduleId}")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    ScheduleResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable long scheduleId) {
        return scheduleService.get(CurrentUser.id(jwt), scheduleId);
    }

    /** 일정 AC-14, 16~18, 20 */
    @PutMapping(path = "/schedules/{scheduleId}", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    @ErrorResponses.Conflict
    ScheduleResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable long scheduleId,
            @RequestBody UpdateScheduleRequest request) {
        return scheduleService.update(CurrentUser.id(jwt), scheduleId, request);
    }

    /** 일정 AC-15~17, 20 */
    @DeleteMapping("/schedules/{scheduleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable long scheduleId) {
        scheduleService.delete(CurrentUser.id(jwt), scheduleId);
    }
}
