package com.wooriduri.feed;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.feed.dto.CreatePostRequest;
import com.wooriduri.feed.dto.CreateUploadUrlsRequest;
import com.wooriduri.feed.dto.PostPage;
import com.wooriduri.feed.dto.PostResponse;
import com.wooriduri.feed.dto.ReportPostRequest;
import com.wooriduri.feed.dto.SetReactionRequest;
import com.wooriduri.feed.dto.UpdatePostRequest;
import com.wooriduri.feed.dto.UploadUrls;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(produces = "application/json")
class FeedController {

    private final FeedService feedService;

    FeedController(FeedService feedService) {
        this.feedService = feedService;
    }

    /** 피드 AC-7, 8, 22 */
    @PostMapping(path = "/photos/upload-urls", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    UploadUrls createUploadUrls(@AuthenticationPrincipal Jwt jwt, @RequestBody CreateUploadUrlsRequest request) {
        return feedService.createUploadUrls(CurrentUser.id(jwt), request.count());
    }

    /** 피드 AC-11~13, 28 */
    @GetMapping("/posts")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    PostPage list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String cursor,
            @Parameter(schema = @Schema(allowableValues = {"memory", "uploaded"}, defaultValue = "memory"))
            @RequestParam(required = false) String order) {
        return feedService.list(CurrentUser.id(jwt), cursor, order);
    }

    /** 피드 AC-1~6, 8, 9, 23~27 */
    @PostMapping(path = "/posts", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.Conflict
    PostResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody CreatePostRequest request) {
        return feedService.create(CurrentUser.id(jwt), request);
    }

    /** 피드 AC-14 */
    @GetMapping("/posts/{postId}")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    PostResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId) {
        return feedService.get(CurrentUser.id(jwt), postId);
    }

    /** 피드 AC-15, 17 */
    @PatchMapping(path = "/posts/{postId}", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    PostResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId,
            @RequestBody UpdatePostRequest request) {
        return feedService.update(CurrentUser.id(jwt), postId, request);
    }

    /** 피드 AC-16, 17 */
    @DeleteMapping("/posts/{postId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId) {
        feedService.delete(CurrentUser.id(jwt), postId);
    }

    /** 피드 AC-18~21 */
    @PutMapping(path = "/posts/{postId}/reactions/me", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    PostResponse setReaction(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId,
            @RequestBody SetReactionRequest request) {
        return feedService.setReaction(CurrentUser.id(jwt), postId, request.emoji());
    }

    /** 피드 AC-19 */
    @DeleteMapping("/posts/{postId}/reactions/me")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    PostResponse deleteReaction(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId) {
        return feedService.deleteReaction(CurrentUser.id(jwt), postId);
    }

    /** 피드 AC-31~34 */
    @PutMapping(path = "/posts/{postId}/reports/me", consumes = "application/json")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Forbidden
    @ErrorResponses.NotFound
    void reportPost(@AuthenticationPrincipal Jwt jwt, @PathVariable long postId,
            @RequestBody ReportPostRequest request) {
        feedService.report(CurrentUser.id(jwt), postId, request.reason());
    }
}
