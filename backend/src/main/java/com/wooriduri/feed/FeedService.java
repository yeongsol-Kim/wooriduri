package com.wooriduri.feed;

import com.wooriduri.account.dto.UserSummary;
import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;
import com.wooriduri.common.FieldError;
import com.wooriduri.couple.CoupleDates;
import com.wooriduri.couple.CoupleMembers;
import com.wooriduri.couple.CoupleService;
import com.wooriduri.feed.dto.CreatePostRequest;
import com.wooriduri.feed.dto.PostPage;
import com.wooriduri.feed.dto.PostPhotoInput;
import com.wooriduri.feed.dto.PostResponse;
import com.wooriduri.feed.dto.UpdatePostRequest;
import com.wooriduri.feed.dto.UploadUrls;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 둘만의 피드(피드 명세, 앱 이름: 추억). 사진 파일은 저장소에 앱이 직접 올리고, 서버는 URL만 발급한다(ADR-0003).
 * 커플 권한은 매 요청마다 DB의 현재 커플로 검사한다(ADR-0002).
 */
@Service
public class FeedService {

    static final Duration UPLOAD_URL_TTL = Duration.ofMinutes(10);
    static final Duration VIEW_URL_TTL = Duration.ofHours(1);
    static final int PAGE_SIZE = 20;
    static final Set<String> EMOJIS = Set.of("❤️", "😂", "😮", "😢", "👍");
    static final Set<String> REPORT_REASONS = Set.of("INAPPROPRIATE", "VIOLENT", "OTHER");

    private final PostRepository posts;
    private final PhotoRepository photos;
    private final ReactionRepository reactions;
    private final PostReportRepository reports;
    private final PhotoStorage storage;
    private final CoupleService coupleService;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    FeedService(PostRepository posts, PhotoRepository photos, ReactionRepository reactions,
            PostReportRepository reports, PhotoStorage storage, CoupleService coupleService,
            ApplicationEventPublisher events, Clock clock) {
        this.posts = posts;
        this.photos = photos;
        this.reactions = reactions;
        this.reports = reports;
        this.storage = storage;
        this.coupleService = coupleService;
        this.events = events;
        this.clock = clock;
    }

    /** 피드 AC-3, 7, 8, 22. 장수만큼 사진 행을 만들고 커플 경로의 10분짜리 업로드 URL을 준다. */
    @Transactional
    public UploadUrls createUploadUrls(long userId, Integer count) {
        CoupleMembers members = requireMembers(userId);
        if (count == null || count < 1 || count > FeedRules.MAX_PHOTOS) {
            throw ApiException.invalidField("count", "1~" + FeedRules.MAX_PHOTOS + "장이어야 합니다");
        }
        checkQuota(members.coupleId(), count);
        Instant now = clock.instant();
        List<UploadUrls.Item> items = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            String key = "couples/" + members.coupleId() + "/" + UUID.randomUUID() + ".jpg";
            Photo photo = photos.save(new Photo(members.coupleId(), userId, key, now));
            PhotoStorage.SignedUrl url = storage.uploadUrl(key, UPLOAD_URL_TTL);
            items.add(new UploadUrls.Item(photo.getId(), url.url(), url.expiresAt()));
        }
        return new UploadUrls(items);
    }

    /**
     * 피드 AC-1~6, 8, 9, 22~27. 커플 행을 잠가서 두 사람이 동시에 올려도 사진 1,000장을 넘지 않는다(AC-9).
     * 사진은 내가 올린, 아직 게시물에 붙지 않은 이 커플의 사진만 쓴다(사람 결정, 2026-12-17).
     */
    @Transactional
    public PostResponse create(long userId, CreatePostRequest request) {
        CoupleMembers members = requireMembers(userId);
        List<FieldError> errors = new ArrayList<>();
        FeedRules.checkPhotos(request.photos(), errors);
        FeedRules.throwIfAny(errors);
        CoupleDates couple = coupleService.lockCurrentDates(userId);
        LocalDate today = couple.today(clock.instant());
        List<String> captions = request.photos().stream().map(PostPhotoInput::caption).toList();
        PostValues values = FeedRules.values(request.title(), request.startDate(), request.endDate(), request.place(),
                request.content(), captions, today, false, errors);
        FeedRules.throwIfAny(errors);

        List<Long> ids = request.photos().stream().map(PostPhotoInput::photoId).toList();
        Map<Long, Photo> found = photos.findAllById(ids).stream()
                .collect(Collectors.toMap(Photo::getId, Function.identity()));
        for (Long id : ids) {
            Photo photo = found.get(id);
            if (photo == null) {
                throw photoNotUploaded();
            }
            if (photo.getCoupleId() != members.coupleId() || photo.getUploaderId() != userId) {
                throw ApiException.forbidden();
            }
            if (photo.isAttached()) {
                throw ApiException.invalidField("photos", "이미 다른 게시물에 붙은 사진입니다");
            }
        }
        checkQuota(members.coupleId(), ids.size());
        List<Long> sizes = new ArrayList<>();
        for (Long id : ids) {
            long size = storage.size(found.get(id).getObjectKey()).orElseThrow(FeedService::photoNotUploaded);
            if (size > FeedRules.MAX_PHOTO_BYTES) {
                throw new ApiException(ErrorCode.PHOTO_TOO_LARGE, "사진은 장당 최대 2MB입니다");
            }
            sizes.add(size);
        }

        Post post = posts.save(new Post(members.coupleId(), userId, values, clock.instant()));
        for (int i = 0; i < ids.size(); i++) {
            found.get(ids.get(i)).attach(post.getId(), i, values.captions().get(i), sizes.get(i));
        }
        photos.flush();
        return toResponses(List.of(post), members, userId).get(0);
    }

    /** 피드 AC-11~13, 22, 28. 20개씩. 커서는 마지막 게시물의 정렬 값이다. */
    @Transactional(readOnly = true)
    public PostPage list(long userId, String cursor, String order) {
        CoupleMembers members = requireMembers(userId);
        PostOrder postOrder = PostOrder.from(order);
        PostCursor after = cursor == null ? null : PostCursor.decode(cursor, postOrder);
        int limit = PAGE_SIZE + 1;
        List<Post> found = postOrder == PostOrder.MEMORY
                ? posts.findMemoryPage(members.coupleId(), after == null ? null : after.startDate(),
                        after == null ? null : after.createdAt(), after == null ? 0 : after.id(), limit)
                : posts.findUploadedPage(members.coupleId(), after == null ? null : after.createdAt(),
                        after == null ? 0 : after.id(), limit);
        boolean more = found.size() > PAGE_SIZE;
        List<Post> page = more ? found.subList(0, PAGE_SIZE) : found;
        String next = more ? PostCursor.after(postOrder, page.get(page.size() - 1)).encode() : null;
        return new PostPage(toResponses(page, members, userId), next);
    }

    /** 피드 AC-14. 다른 커플의 게시물은 403. */
    @Transactional(readOnly = true)
    public PostResponse get(long userId, long postId) {
        Visible visible = visible(userId, postId);
        return toResponses(List.of(visible.post()), visible.members(), userId).get(0);
    }

    /** 피드 AC-15, 17. 내 게시물만, 사진은 빼고 보낸 값으로 모두 바꾼다. */
    @Transactional
    public PostResponse update(long userId, long postId, UpdatePostRequest request) {
        Visible visible = editable(userId, postId);
        List<Photo> attached = photos.findByPostIdOrderByPositionAsc(postId);
        List<FieldError> errors = new ArrayList<>();
        List<String> captions = request.captions() == null ? List.of() : request.captions();
        if (request.captions() == null || captions.size() != attached.size()) {
            errors.add(new FieldError("captions", "사진 " + attached.size() + "장의 설명을 순서대로 보내야 합니다"));
            FeedRules.throwIfAny(errors);
        }
        LocalDate today = coupleService.requireCurrentDates(userId).today(clock.instant());
        PostValues values = FeedRules.values(request.title(), request.startDate(), request.endDate(), request.place(),
                request.content(), captions, today, true, errors);
        FeedRules.throwIfAny(errors);
        visible.post().change(values);
        for (int i = 0; i < attached.size(); i++) {
            attached.get(i).changeCaption(values.captions().get(i));
        }
        posts.flush();
        return toResponses(List.of(visible.post()), visible.members(), userId).get(0);
    }

    /** 피드 AC-16, 17. 사진과 리액션도 함께 지워진다(V5 외래 키). 사진 파일은 지울 목록에 적힌다. */
    @Transactional
    public void delete(long userId, long postId) {
        Visible visible = editable(userId, postId);
        posts.delete(visible.post());
        posts.flush();
    }

    /** 피드 AC-18~21. 내 게시물에도 남길 수 있다. */
    @Transactional
    public PostResponse setReaction(long userId, long postId, String emoji) {
        Visible visible = visible(userId, postId);
        if (emoji == null || !EMOJIS.contains(emoji)) {
            throw ApiException.invalidField("emoji", "❤️ 😂 😮 😢 👍 중 하나여야 합니다");
        }
        reactions.upsert(postId, userId, emoji);
        return toResponses(List.of(visible.post()), visible.members(), userId).get(0);
    }

    /** 피드 AC-19. 리액션이 없어도 성공한다. */
    @Transactional
    public PostResponse deleteReaction(long userId, long postId) {
        Visible visible = visible(userId, postId);
        reactions.deleteMine(postId, userId);
        return toResponses(List.of(visible.post()), visible.members(), userId).get(0);
    }

    /**
     * 피드 AC-31~34. 상대의 게시물만 신고한다. 처음 신고할 때만 운영자에게 알리고({@link ReportNotifier}),
     * 다시 신고하면 이유만 바꾼다. 상대에게는 알리지 않는다.
     */
    @Transactional
    public void report(long userId, long postId, String reason) {
        Visible visible = visible(userId, postId);
        if (visible.post().getAuthorId() == userId) {
            throw ApiException.forbidden();
        }
        if (reason == null || !REPORT_REASONS.contains(reason)) {
            throw ApiException.invalidField("reason", "INAPPROPRIATE, VIOLENT, OTHER 중 하나여야 합니다");
        }
        if (reports.insertIfAbsent(postId, userId, reason, clock.instant()) == 0) {
            reports.changeReason(postId, userId, reason);
            return;
        }
        reports.findByPostIdAndReporterId(postId, userId)
                .ifPresent(report -> events.publishEvent(new ReportNotifier.Reported(report.getId())));
    }

    private CoupleMembers requireMembers(long userId) {
        return coupleService.findCurrentMembers(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.COUPLE_REQUIRED, "커플 연결이 필요합니다"));
    }

    /** 내 현재 커플의 게시물. 없으면 404, 다른 커플(또는 내가 커플이 아님)이면 403(계정 AC-22). */
    private Visible visible(long userId, long postId) {
        Post post = posts.findById(postId).orElseThrow(ApiException::notFound);
        CoupleMembers members = coupleService.findCurrentMembers(userId).orElseThrow(ApiException::forbidden);
        if (post.getCoupleId() != members.coupleId()) {
            throw ApiException.forbidden();
        }
        return new Visible(post, members);
    }

    /** 내가 올린 게시물. 상대의 게시물이면 403(피드 AC-17). */
    private Visible editable(long userId, long postId) {
        Visible visible = visible(userId, postId);
        if (visible.post().getAuthorId() != userId) {
            throw ApiException.forbidden();
        }
        return visible;
    }

    private void checkQuota(long coupleId, int adding) {
        if (photos.countAttached(coupleId) + adding > FeedRules.MAX_COUPLE_PHOTOS) {
            throw new ApiException(ErrorCode.PHOTO_QUOTA_EXCEEDED,
                    "우리 사진은 " + FeedRules.MAX_COUPLE_PHOTOS + "장까지예요. 예전 추억을 지우면 다시 올릴 수 있어요");
        }
    }

    private static ApiException photoNotUploaded() {
        return new ApiException(ErrorCode.PHOTO_NOT_UPLOADED, "사진이 저장소에 올라오지 않았습니다. 다시 올려 주세요");
    }

    private List<PostResponse> toResponses(List<Post> page, CoupleMembers members, long userId) {
        if (page.isEmpty()) {
            return List.of();
        }
        List<Long> ids = page.stream().map(Post::getId).toList();
        Map<Long, List<PostResponse.Photo>> photosByPost = new HashMap<>();
        for (Photo photo : photos.findByPostIdInOrderByPostIdAscPositionAsc(ids)) {
            PhotoStorage.SignedUrl url = storage.viewUrl(photo.getObjectKey(), VIEW_URL_TTL);
            photosByPost.computeIfAbsent(photo.getPostId(), id -> new ArrayList<>())
                    .add(new PostResponse.Photo(photo.getId(), url.url(), url.expiresAt(), photo.getCaption()));
        }
        Map<Long, List<PostResponse.Reaction>> reactionsByPost = new HashMap<>();
        for (Reaction reaction : reactions.findByPostIdInOrderByUserIdAsc(ids)) {
            reactionsByPost.computeIfAbsent(reaction.getPostId(), id -> new ArrayList<>())
                    .add(new PostResponse.Reaction(reaction.getUserId(), reaction.getEmoji()));
        }
        return page.stream().map(post -> new PostResponse(
                post.getId(),
                author(post, members),
                post.getCreatedAt(),
                post.getTitle(),
                post.getStartDate(),
                post.getEndDate(),
                post.getPlace(),
                photosByPost.getOrDefault(post.getId(), List.of()),
                post.getContent(),
                reactionsByPost.getOrDefault(post.getId(), List.of()),
                post.getAuthorId() == userId)).toList();
    }

    /** 게시물은 커플의 두 사람만 올린다. 탈퇴하면 그 사람의 게시물은 지워진다(계정 AC-27). */
    private static UserSummary author(Post post, CoupleMembers members) {
        return post.getAuthorId() == members.me().id() ? members.me() : members.partner();
    }

    private record Visible(Post post, CoupleMembers members) {
    }
}
