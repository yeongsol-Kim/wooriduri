// 상대가 오늘(서울) 12:00~14:00 일정을 같이 보기로 넣는다.
// 받는 값: TITLE, output.partnerToken(e2e/flows/connect-with-partner.yaml)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

var created = http.post(api + '/schedules', {
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + output.partnerToken },
  body: JSON.stringify({
    title: TITLE,
    allDay: false,
    startAt: today + 'T12:00:00+09:00',
    endAt: today + 'T14:00:00+09:00',
    kind: 'PERSONAL',
    visibility: 'SHARED',
  }),
});
if (created.status !== 201) {
  throw new Error('상대 일정 만들기 실패: ' + created.status + ' ' + created.body);
}
