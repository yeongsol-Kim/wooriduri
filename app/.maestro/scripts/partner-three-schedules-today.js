// 상대가 오늘(서울) 우리 일정 세 개를 넣는다. 늦은 것부터 넣어서, 홈이 시작 시각 순서로 보여 주는지 드러나게 한다.
// 받는 값: output.partnerToken(e2e/flows/connect-with-partner.yaml)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
var plans = [
  { title: 'e2e-셋째', start: '18:00', end: '19:00' },
  { title: 'e2e-첫째', start: '10:00', end: '11:00' },
  { title: 'e2e-둘째', start: '14:00', end: '15:00' },
];

for (var i = 0; i < plans.length; i++) {
  var created = http.post(api + '/schedules', {
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + output.partnerToken },
    body: JSON.stringify({
      title: plans[i].title,
      allDay: false,
      startAt: today + 'T' + plans[i].start + ':00+09:00',
      endAt: today + 'T' + plans[i].end + ':00+09:00',
      kind: 'COUPLE',
      visibility: 'SHARED',
    }),
  });
  if (created.status !== 201) {
    throw new Error('우리 일정 만들기 실패: ' + created.status + ' ' + created.body);
  }
}
