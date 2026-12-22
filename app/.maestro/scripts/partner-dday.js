// 상대 쪽에서 D-day를 읽는다. 사귄 날은 커플 데이터라 상대에게도 같은 값이 보여야 한다.
// 받는 값: output.partnerToken(e2e/flows/connect-with-partner.yaml)
// 결과: output.dayCount(서버가 계산한 며칠째)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';

var res = http.get(api + '/dday', { headers: { Authorization: 'Bearer ' + output.partnerToken } });
if (res.status !== 200) {
  throw new Error('D-day 읽기 실패: ' + res.status + ' ' + res.body);
}
var dday = json(res.body);
if (!dday.startedOn || dday.dayCount == null) {
  throw new Error('상대에게 사귄 날이 없다: ' + res.body);
}
output.dayCount = String(dday.dayCount);
