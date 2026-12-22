// 상대가 피드 맨 위 게시물을 읽고 ❤️ 리액션을 남긴다.
// 받는 값: TITLE(맨 위여야 하는 게시물 제목), output.partnerToken(e2e/flows/connect-with-partner.yaml)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var auth = 'Bearer ' + output.partnerToken;

var feed = http.get(api + '/posts', { headers: { Authorization: auth } });
if (feed.status !== 200) {
  throw new Error('상대 피드 읽기 실패: ' + feed.status + ' ' + feed.body);
}
var top = json(feed.body).items[0];
if (!top || top.title !== TITLE) {
  throw new Error('상대 피드 맨 위가 "' + TITLE + '"가 아니다: ' + feed.body);
}
if (top.photos.length !== 2) {
  throw new Error('사진이 2장이 아니다: ' + top.photos.length);
}

var reacted = http.put(api + '/posts/' + top.id + '/reactions/me', {
  headers: { 'Content-Type': 'application/json', Authorization: auth },
  body: JSON.stringify({ emoji: '❤️' }),
});
if (reacted.status !== 200) {
  throw new Error('리액션 실패: ' + reacted.status + ' ' + reacted.body);
}
