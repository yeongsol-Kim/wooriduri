package com.wooriduri.todo;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.todo.dto.CreateTodoRequest;
import com.wooriduri.todo.dto.TodoResponse;
import com.wooriduri.todo.dto.UpdateTodoRequest;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(produces = "application/json")
class TodoController {

    private final TodoService todoService;

    TodoController(TodoService todoService) {
        this.todoService = todoService;
    }

    /** 할 일 AC-1, 2, 8, 9, 14 */
    @GetMapping("/todos")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    List<TodoResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return todoService.list(CurrentUser.id(jwt));
    }

    /** 할 일 AC-1~4, 13 */
    @PostMapping(path = "/todos", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    TodoResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody CreateTodoRequest request) {
        return todoService.create(CurrentUser.id(jwt), request);
    }

    /** 할 일 AC-9, 10 */
    @PatchMapping(path = "/todos/{todoId}", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    TodoResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable long todoId,
            @RequestBody UpdateTodoRequest request) {
        return todoService.update(CurrentUser.id(jwt), todoId, request);
    }

    /** 할 일 AC-9, 10 */
    @DeleteMapping("/todos/{todoId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable long todoId) {
        todoService.delete(CurrentUser.id(jwt), todoId);
    }

    /** 할 일 AC-5~7 */
    @PutMapping("/todos/{todoId}/completion")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    TodoResponse complete(@AuthenticationPrincipal Jwt jwt, @PathVariable long todoId) {
        return todoService.complete(CurrentUser.id(jwt), todoId);
    }

    /** 할 일 AC-5 */
    @DeleteMapping("/todos/{todoId}/completion")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    TodoResponse uncomplete(@AuthenticationPrincipal Jwt jwt, @PathVariable long todoId) {
        return todoService.uncomplete(CurrentUser.id(jwt), todoId);
    }
}
