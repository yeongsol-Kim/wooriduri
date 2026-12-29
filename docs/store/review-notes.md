# 심사 메모와 스토어 질문지 답 초안

- 작성: 2026-12-29 (9일차). AI 초안이다. 제출은 사람이 하고, 제출하는 날 콘솔의 실제 질문과 다시 맞춘다
- 근거: 코드와 DB 마이그레이션, 개인정보처리방침(`/privacy`), 아래 "공식 문서"
- 지금 있는 기능만 적는다. 신고하기와 웹 탈퇴 페이지는 서버에 배포한 뒤에 낸다

## 1. 심사에서 걸릴 수 있는 것 넷

**사람 결정(12/29): 모두 추천대로 한다.**

| # | 찾은 것 | 왜 문제인가 | 어떻게 했나 |
| --- | --- | --- | --- |
| 1 | 앱 안에 신고 기능이 없었다 | 상대가 올린 사진과 글을 보는 앱이다. Apple 1.2는 부적절한 내용 거르기, 신고, 차단, 연락처를 요구한다. Google은 둘이 주고받는 기능에 차단을, 사용자 콘텐츠 앱에 앱 안 신고를 요구한다. 차단은 "커플 연결 해제"가 그 역할을 한다(바로 서로 볼 수 없다) | 상대 추억의 ⋮에 "신고하기"를 넣었다(피드 AC-31~35). 운영자에게는 Discord로 신고 번호만 간다. 처리 방법은 `deploy/README.md` "신고 처리" |
| 2 | **심사하는 사람이 혼자서는 핵심 기능을 볼 수 없다** | 로그인이 없어 심사용 계정을 줄 수 없고, 초대 코드는 24시간 뒤 만료된다(계정 AC-13). 혼자면 내 일정과 내 할 일만 쓸 수 있다. Apple 2.1은 전체 기능을 볼 수 있게 하라고 한다 | 기기 두 대로 연결하는 방법(2장)과 영상 링크를 같이 낸다. **남은 일: 영상 찍기**(화면이 정해진 뒤). 거절되면 심사용 상대를 만드는 기능을 정한다 |
| 3 | 설정의 게스트 안내가 커플이 아닌 사람에게는 맞지 않았다 | "90일 동안 앱을 열지 않으면"이라고 했지만, 커플이 아닌 게스트는 7일 동안 쓰지 않으면 지워진다(계정 AC-28). #48에서 AI가 놓쳤다 | 커플이 아닐 때는 7일로 보여 준다 |
| 4 | 웹에서 탈퇴를 요청하는 페이지가 없었다 | Google은 앱 안 탈퇴가 있어도 웹 주소를 따로 요구한다. 앱 이름이 있고, 요청 방법이 눈에 띄어야 한다. 게스트 계정이 예외인지는 문서에 없다 | 서버에 안내 페이지 `/delete-account`를 더했다(계정 AC-32) |

## 2. 심사 메모 (App Store "Notes", Google Play "앱 액세스 권한"의 기타 안내)

심사하는 사람이 읽는 글이라 영어로 쓴다.

```
Woolduri (울두리) is a private calendar app for two people (a couple).

NO LOGIN
There is no email, password or social login. Enter any nickname on the first screen to start as a guest. No demo account is needed.

HOW TO SEE ALL FEATURES (two devices or simulators)
The shared features need two connected users.
1. Device A: enter a nickname. On the Home tab, tap "초대하기" (Invite). A 6-digit code appears.
2. Device B: enter another nickname. On the Home tab, tap "코드 입력하기" (Enter code) and type the code.
3. Both devices are now connected. The shared calendar, free-time finder, memories (photos), D-day and shared to-dos are available.
The code expires after 24 hours and works once. You can create a new one at any time.
Video of the connected app: [영상 링크]

WITH ONE DEVICE
You can add your own schedules and to-dos without a partner.

PRIVACY AND SAFETY
- Content is visible only to the two connected users. There is no public feed, search, or contact with strangers.
- Report: open a memory posted by the partner > "⋮" (top right) > "신고하기" (Report). We review reports and remove objectionable content.
- Either user can disconnect at any time: Home > gear icon > "커플 연결 해제" (Disconnect). Both users lose access to shared content immediately.
- Account deletion: Home > gear icon > "회원 탈퇴" (Delete account). Web: https://woolduri.com/delete-account
- The app has no ads, no in-app purchases, no analytics and no tracking.

The app is in Korean only.
Contact: onagu7167wrdr@gmail.com
```

## 3. App Store 개인정보 질문지 (App Privacy)

- 추적(Tracking): **아니요.** 광고, 분석 도구, 다른 회사에 주는 데이터가 없다
- 모으는 데이터의 목적은 모두 **앱 기능(App Functionality)**, 모두 **사용자와 연결됨(Linked)** 이다

| 고를 항목 | 우리 앱에서 |
| --- | --- |
| Name | 닉네임. 실명은 받지 않는다 |
| User ID | 서버가 만든 계정 번호와 태그 4자리 |
| Photos or Videos | 추억에 올린 사진 |
| Other User Content | 일정, 할 일, 추억의 글, 리액션, 사귄 날, 추억 신고(고른 이유) |
| 접속 IP (**항목 확인 필요**) | 계정을 대량으로 만드는 것을 막으려고 1시간 보관한다. Apple은 IP를 쓰는 방식에 따라 고르라고 한다. 위치로는 쓰지 않는다 |

고르지 않을 것: 연락처, 이메일, 전화번호, 위치, 검색 기록, 구매, 광고 데이터, 건강, 금융.

## 4. Google Play 데이터 보안 질문지 (Data safety)

- 데이터를 모으나: **예.** 전송할 때 암호화하나: **예**(HTTPS)
- 다른 회사와 공유하나: **아니요.** AWS는 우리 대신 보관하는 업체(service provider)라 공유로 치지 않는다
- 계정을 만들 수 있나: **예**(닉네임 게스트). 삭제 요청 주소: `https://woolduri.com/delete-account`
- 신고가 들어오면 Discord로 "신고 1건"과 번호만 보낸다. 이용자의 데이터는 보내지 않아 공유로 적지 않는다

| 데이터 유형 | 우리 앱에서 | 필수인가 | 목적 |
| --- | --- | --- | --- |
| 개인 정보 > 이름 | 닉네임 | 필수 | 앱 기능, 계정 관리 |
| 개인 정보 > 사용자 ID | 계정 번호, 태그 | 필수 | 앱 기능, 계정 관리 |
| 사진 및 동영상 > 사진 | 추억 사진 | 선택 | 앱 기능 |
| 캘린더 > 캘린더 일정 | 앱에 직접 적은 일정. 휴대폰 캘린더는 읽지 않는다 | 선택 | 앱 기능 |
| 앱 활동 > 기타 사용자 제작 콘텐츠 | 할 일, 추억 글, 리액션, 사귄 날, 추억 신고(고른 이유) | 선택 | 앱 기능 |

접속 IP는 위치를 알아내는 데 쓰지 않아 위치로 적지 않는다.

## 5. 연령 등급과 대상 연령

- 이용약관은 만 14세 이상이다. 대상 연령에서 13세 미만은 고르지 않는다. Google의 13~15세 칸은 만 13세를 포함하니, **16세 이상만 고를지 사람이 정한다**
- 폭력, 성적인 내용, 도박, 약물: 없음
- 사용자끼리 내용을 주고받나: **예**(연결된 두 사람만)
- 위치 공유, 앱 안 결제, 광고: 없음

## 6. 콘솔에 넣을 주소

| 칸 | 주소 |
| --- | --- |
| 개인정보처리방침 | `https://woolduri.com/privacy` |
| 지원 URL | `https://woolduri.com/terms`(문의 이메일이 있다). 따로 지원 페이지를 만들지는 사람이 정한다 |
| 계정 삭제 요청 (Google) | `https://woolduri.com/delete-account` |

## 공식 문서 (2026-12-29에 읽음)

- Apple 심사 기준 1.2, 2.1: https://developer.apple.com/app-store/review/guidelines/
- Apple 개인정보 항목: https://developer.apple.com/app-store/app-privacy-details/
- Google 사용자 제작 콘텐츠: https://support.google.com/googleplay/android-developer/answer/9876937
- Google 계정 삭제: https://support.google.com/googleplay/android-developer/answer/13327111
- Google 데이터 보안: https://support.google.com/googleplay/android-developer/answer/10787469
- Google 앱 액세스 권한: https://support.google.com/googleplay/android-developer/answer/9859455
