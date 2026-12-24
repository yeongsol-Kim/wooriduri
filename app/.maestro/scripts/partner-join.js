// 상대가 될 게스트를 서버에 바로 만들고, 앱 화면에 보이는 초대 코드로 연결한다.
// 기기 한 대라 상대 쪽만 API로 한다.
// 받는 값: CODE(화면에서 복사한 글자. 숫자만 쓴다)
// 결과: output.partnerToken, output.partnerNickname
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var nickname = 'e2e-상대';

var code = String(CODE).replace(/\D/g, '');
if (code.length !== 6) {
  throw new Error('초대 코드를 읽지 못했다: ' + CODE);
}

var guest = http.post(api + '/auth/guest', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nickname: nickname }),
});
if (guest.status !== 201) {
  throw new Error('게스트 만들기 실패: ' + guest.status + ' ' + guest.body);
}
var token = json(guest.body).tokens.accessToken;

var connect = http.post(api + '/couple/connect', {
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
  body: JSON.stringify({ code: code }),
});
if (connect.status !== 200 && connect.status !== 201) {
  throw new Error('코드로 연결 실패: ' + connect.status + ' ' + connect.body);
}

// 상대 쪽에서도 연결된 것을 확인한다
var me = http.get(api + '/me', { headers: { Authorization: 'Bearer ' + token } });
if (me.status !== 200 || !json(me.body).couple) {
  throw new Error('상대 계정에 커플이 없다: ' + me.status + ' ' + me.body);
}

output.partnerToken = token;
output.partnerNickname = nickname;
