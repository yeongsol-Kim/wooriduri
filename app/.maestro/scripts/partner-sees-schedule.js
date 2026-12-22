// 상대 쪽에서 이번 달 캘린더를 읽어, 내가 앱에서 만든 일정이 보이고 그날 칸이 내 색(초대한 사람)인지 확인한다.
// 받는 값: TITLE, output.partnerToken(e2e/flows/connect-with-partner.yaml)
var api = typeof API_URL !== 'undefined' && API_URL ? API_URL : 'http://localhost:8080';
var zone = 'Asia/Seoul';

// 서울 기준 오늘의 달(커플 시간대와 같다)
var month = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7);

var res = http.get(api + '/calendar?month=' + month + '&timezone=' + encodeURIComponent(zone), {
  headers: { Authorization: 'Bearer ' + output.partnerToken },
});
if (res.status !== 200) {
  throw new Error('상대 캘린더 읽기 실패: ' + res.status + ' ' + res.body);
}
var calendar = json(res.body);

var schedule = null;
for (var i = 0; i < calendar.schedules.length; i++) {
  if (calendar.schedules[i].title === TITLE) {
    schedule = calendar.schedules[i];
  }
}
if (!schedule) {
  throw new Error('상대 캘린더에 "' + TITLE + '" 일정이 없다: ' + res.body);
}
if (schedule.endAt != null) {
  throw new Error('끝 미정으로 저장되지 않았다: ' + JSON.stringify(schedule));
}

var date = new Date(Date.parse(schedule.startAt) + 9 * 3600 * 1000).toISOString().slice(0, 10);
var fill = null;
for (var j = 0; j < calendar.days.length; j++) {
  if (calendar.days[j].date === date) {
    fill = calendar.days[j].fill;
  }
}
if (fill !== 'INVITER') {
  throw new Error(date + ' 칸 색이 초대한 사람 색이 아니다: ' + fill);
}
