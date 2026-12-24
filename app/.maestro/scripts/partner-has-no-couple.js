// 해제 뒤 상대 쪽도 바로 커플이 아니고, 커플 데이터(추억)를 볼 수 없는지 확인한다.
// 받는 값: output.partnerToken(e2e/flows/connect-with-partner.yaml)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var auth = { Authorization: 'Bearer ' + output.partnerToken };

var me = http.get(api + '/me', { headers: auth });
if (me.status !== 200 || json(me.body).couple) {
  throw new Error('상대가 아직 커플이다: ' + me.status + ' ' + me.body);
}
var feed = http.get(api + '/posts', { headers: auth });
if (feed.status !== 409) {
  throw new Error('상대가 해제 뒤에도 추억을 읽는다: ' + feed.status + ' ' + feed.body);
}
