// 상대가 될 게스트를 서버에 바로 만들고 초대 코드를 받는다.
// 앱 화면으로 두 사람을 만들 수 없어서(기기 한 대) 상대 쪽만 API로 준비한다.
// 결과: output.inviteCode (6자리)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';

var guest = http.post(api + '/auth/guest', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nickname: 'e2e-상대' }),
});
if (guest.status !== 201) {
  throw new Error('게스트 만들기 실패: ' + guest.status + ' ' + guest.body);
}
var token = json(guest.body).tokens.accessToken;

var invite = http.post(api + '/invites', {
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
  body: JSON.stringify({ timezone: 'Asia/Seoul' }),
});
if (invite.status !== 201) {
  throw new Error('초대 만들기 실패: ' + invite.status + ' ' + invite.body);
}
output.inviteCode = json(invite.body).code;
