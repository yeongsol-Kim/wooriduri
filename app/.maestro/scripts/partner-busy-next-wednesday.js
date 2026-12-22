// 다음 주 수요일에 상대 일정(12:00~14:00, 서울)을 넣는다. 날짜는 앱과 같은 API(/free-time?weekOffset=1, 월~일)로 고른다.
// 받는 값: output.partnerToken(e2e/flows/connect-with-partner.yaml)
// 결과: output.targetDate(YYYY-MM-DD), output.targetDay(일), output.targetNextMonth(오늘과 다른 달이면 true)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var auth = { Authorization: 'Bearer ' + output.partnerToken };

var week = http.get(api + '/free-time?weekOffset=1', { headers: auth });
if (week.status !== 200) {
  throw new Error('다음 주 빈 시간 읽기 실패: ' + week.status + ' ' + week.body);
}
var wednesday = json(week.body).days[2];
if (wednesday.status !== 'ALL_DAY') {
  throw new Error('다음 주 수요일이 처음부터 비어 있지 않다: ' + JSON.stringify(wednesday));
}
var date = wednesday.date;

var created = http.post(api + '/schedules', {
  headers: { 'Content-Type': 'application/json', Authorization: auth.Authorization },
  body: JSON.stringify({
    title: '상대 약속',
    allDay: false,
    startAt: date + 'T12:00:00+09:00',
    endAt: date + 'T14:00:00+09:00',
    kind: 'PERSONAL',
    visibility: 'SHARED',
  }),
});
if (created.status !== 201) {
  throw new Error('상대 일정 만들기 실패: ' + created.status + ' ' + created.body);
}

var thisMonth = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7);
output.targetDate = date;
output.targetDay = String(Number(date.slice(8, 10)));
output.targetNextMonth = date.slice(0, 7) !== thisMonth;
