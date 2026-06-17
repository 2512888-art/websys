# 숙명여대 국가근로장학생 선발 시스템

숙명여자대학교 국가근로장학생 채용 공고 게시, 학생 지원, 교직원 심사를 지원하는 웹 애플리케이션입니다.

---

## 목차

1. [기술 스택](#기술-스택)
2. [소스코드 구조](#소스코드-구조)
3. [페이지 흐름도](#페이지-흐름도)
4. [학생 페이지 상세](#학생-페이지-상세)
5. [교직원 페이지 상세 (정적 HTML)](#교직원-페이지-상세-정적-html)
6. [교직원 관리자 SPA (React)](#교직원-관리자-spa-react)
7. [백엔드 Cloud Functions](#백엔드-cloud-functions)
8. [인증 방식](#인증-방식)
9. [Firestore 컬렉션 구조](#firestore-컬렉션-구조)
10. [실행 방법](#실행-방법)

---

## 기술 스택

| 영역 | 기술 |
|------|------|
| 학생 UI | Vanilla HTML / CSS / JavaScript |
| 교직원 UI (정적) | Vanilla HTML / CSS / JavaScript |
| 교직원 UI (SPA) | React 18, Vite, Tailwind CSS, React Router DOM v6 |
| 데이터베이스 | Firebase Firestore |
| 인증 | Firebase Authentication (교직원 SPA), localStorage (교직원 정적) |
| 이메일 인증 | Firebase Cloud Functions + Nodemailer |
| 호스팅 | Firebase Hosting |

---

## 소스코드 구조

```
websys/
├── 학생/                         # 학생 전용 정적 HTML 페이지 (10개)
│   ├── 학생 로그인.html
│   ├── 회원가입.html
│   ├── 학생main.html
│   ├── 모집공고목록.html
│   ├── 모집공고지원.html
│   ├── 지원서작성.html
│   ├── 지원서보관.html
│   ├── 기본인적사항.html
│   ├── 관심부서설정.html
│   └── 알림.html
│
├── 교직원/                       # 교직원 전용 정적 HTML 페이지 (12개)
│   ├── 교직원로그인.html
│   ├── 교직원main.html
│   ├── 공고목록.html
│   ├── 공고작성.html
│   ├── 공고열람.html
│   ├── 공고상세.html
│   ├── 지원자관리.html
│   ├── 지원자상세.html
│   ├── 지원서열람.html
│   ├── 지원서보관함.html
│   ├── 합격자명단목록.html
│   └── 합격자명단상세.html
│
├── src/                          # React SPA (교직원 관리자 앱)
│   ├── main.jsx                  # React 앱 진입점
│   ├── index.jsx
│   ├── index.css                 # Tailwind CSS 임포트
│   ├── App.jsx                   # 라우팅 설정
│   ├── firebase.js               # Firebase 초기화 및 Firestore 인스턴스
│   ├── EmployeeLogin.jsx         # 교직원 로그인 (Firebase Auth)
│   ├── AdminMain.jsx             # 교직원 메인 대시보드
│   ├── ApplicantManagement.jsx   # 지원자 목록 및 필터 관리
│   └── components/
│       └── NotificationPanel.jsx # GNB 알림 벨 + 팝업 패널
│
├── functions/                    # Firebase Cloud Functions (백엔드 API)
│   ├── index.js                  # 이메일 인증 코드 발송/검증 API
│   └── package.json
│
├── public/                       # React 앱 HTML 진입점 (Vite 빌드 대상)
│   ├── index.html
│   └── 404.html
│
├── dist/                         # Vite 빌드 결과물 (자동 생성)
│   └── admin/
│
├── package.json                  # React 앱 의존성
├── vite.config.js                # Vite 빌드 설정 (포트 4173, 출력 dist/admin/)
├── tailwind.config.js
├── postcss.config.js
├── firebase.json                 # Firebase Hosting 설정
└── .firebaserc                   # Firebase 프로젝트 연결 설정
```

---

## 페이지 흐름도

### 학생 흐름

```
학생 로그인.html
    ├── 회원가입 → 회원가입.html (이메일 인증 → 가입 완료)
    └── 로그인 성공 → 학생main.html
                        ├── 모집공고목록.html
                        │       └── 모집공고지원.html (공고 상세 + 지원)
                        │               └── 지원서작성.html (작성/임시저장/제출)
                        ├── 지원서보관.html (제출 내역 + 임시보관함)
                        ├── 기본인적사항.html (프로필 수정)
                        ├── 관심부서설정.html (관심 부서 선택)
                        └── 알림.html (알림 센터)
```

### 교직원 흐름 (정적 HTML)

```
교직원로그인.html
    └── 로그인 성공 → 교직원main.html
                        ├── 공고목록.html
                        │       ├── 공고작성.html (신규 공고 등록)
                        │       ├── 공고열람.html (공고 목록 열람)
                        │       └── 공고상세.html (공고 수정/삭제)
                        ├── 지원자관리.html (지원자 목록 + 필터)
                        │       ├── 지원자상세.html (개별 지원자 정보)
                        │       └── 지원서열람.html (지원서 전체 내용)
                        ├── 지원서보관함.html (교직원용 지원서 보관)
                        ├── 합격자명단목록.html (합격자 공고별 목록)
                        └── 합격자명단상세.html (공고별 합격자 명단)
```

### 교직원 흐름 (React SPA)

```
/login  →  EmployeeLogin
              └── 로그인 성공 → /admin/main (AdminMain)
                                    └── /admin/applicants (ApplicantManagement)
```

---

## 학생 페이지 상세

### 1. 학생 로그인 (`학생/학생 로그인.html`)

학생이 시스템에 접속하는 첫 진입 화면입니다.

- 이메일 + 비밀번호 입력 필드
- Firebase Firestore `users` 컬렉션에서 이메일/비밀번호 일치 여부 확인
- 로그인 성공 시 `sessionStorage`에 `studentEmail`, `studentName`, `studentId` 저장 후 `학생main.html`로 이동
- 회원가입 링크 → `회원가입.html`로 이동
- 오류 발생 시 화면 상단 토스트 메시지 표시 (4.5초 후 자동 사라짐)

---

### 2. 회원가입 (`학생/회원가입.html`)

신규 학생 계정을 생성하는 페이지입니다.

- **이메일 인증**: `@sookmyung.ac.kr` 도메인 이메일 입력 후 `인증하기` 버튼 클릭
  - Cloud Functions `/send-code` API를 호출해 6자리 인증 코드를 이메일로 발송
  - 코드 입력 모달이 표시되며 유효시간은 15분
- 인증 완료 후 비밀번호, 이름, 학번, 학과, 학년 입력 필드 활성화
- 모든 항목 입력 후 `가입하기` 버튼 클릭 → Firestore `users` 컬렉션에 저장
- 외부 라이브러리: Tailwind CSS (CDN), Firebase SDK (CDN), EmailJS (CDN)

---

### 3. 학생 메인 (`학생/학생main.html`)

로그인 후 표시되는 학생 대시보드입니다.

- GNB(상단 내비게이션): 시스템명, 학생 이름, 알림 벨, 로그아웃 버튼
- 알림 벨에 읽지 않은 알림 개수 배지 표시 (Firestore `notifications` 실시간 반영)
- 메뉴 카드:
  - 모집 공고 목록
  - 지원 내역 / 임시 보관함
  - 기본 인적사항
  - 관심부서 설정
- 관심 부서 현황 표시 (Firestore `users` 컬렉션의 `interestDepts` 필드)

---

### 4. 모집공고 목록 (`학생/모집공고목록.html`)

현재 진행 중인 모집 공고를 탐색하는 페이지입니다.

- **관심부서 인디케이터**: 상단에 현재 설정된 관심 부서 표시 및 설정 바로가기 버튼
- **필터 툴바**:
  - 부서 드롭다운 필터 (전체 / 장학팀 / 중앙도서관 / TESOL 행정실 등)
  - 마감 상태 필터 (진행 중 / 마감)
  - 관심부서 공고만 보기 토글
  - 검색 입력창 (공고 제목 검색)
- Firestore `announcements` 컬렉션에서 데이터 로드
- 공고 카드 클릭 → `모집공고지원.html?id={공고ID}`로 이동
- D-day 뱃지 표시 (오늘 마감 / 임박 / 일반 / 마감)

---

### 5. 모집공고 지원 (`학생/모집공고지원.html`)

공고 상세 내용 확인 및 지원하기 페이지입니다.

- URL 파라미터 `?id=`로 공고 ID를 받아 Firestore에서 공고 데이터 로드
- **공고 상세 정보 표시**:
  - 부서명, D-day 뱃지, 공고 제목
  - 모집 인원, 근무 시간, 마감일, 근무 조건
  - 상세 내용 (자유 텍스트)
  - 우대 시간대 (시간표 형식으로 표시)
- **지원 상태 확인**: 이미 지원한 경우 `이미 지원한 공고입니다` 안내
- **지원하기 버튼**: 클릭 시 `지원서작성.html?id={공고ID}`로 이동

---

### 6. 지원서 작성 (`학생/지원서작성.html`)

실제 지원서를 작성하고 제출하는 페이지입니다.

- URL 파라미터 `?id=`로 공고 ID 수신
- **상단 정보 배너**: 지원 공고명, 마감일, 지원자 이름·학번 표시
- **좌측 패널: 지원서 입력**
  - 자기소개서 항목 (공고에서 정의한 질문 기반)
  - 가능 시간표 입력 (요일×시간대 선택형 그리드)
- **우측 패널: 공고 요약 및 지원 현황**
  - 공고 기본 정보 요약
  - 우대 시간대와 내 가능 시간의 매칭 점수 실시간 표시
- **액션 버튼**:
  - `임시저장`: Firestore `applications` 컬렉션에 `draft` 상태로 저장
  - `최종 제출`: `submitted` 상태로 변경 및 제출 확인 모달 표시
- 이미 임시저장된 지원서가 있으면 기존 내용 불러오기

---

### 7. 지원서 보관 (`학생/지원서보관.html`)

제출한 지원서와 임시저장 지원서를 한눈에 확인하는 페이지입니다.

- **좌우 2단 레이아웃**:
  - 왼쪽: **제출 완료 내역** — 제출된 지원서 목록 (공고명, 제출일, 합격 상태 배지)
  - 오른쪽: **임시 보관함** — 임시저장 지원서 목록 (공고명, 저장일, 마감 D-day)
- 각 행 클릭 시 해당 지원서 상세(지원서작성.html)로 이동
- 합격 상태 배지: 보류(amber), 합격(emerald), 불합격(rose)
- Firestore `applications` 컬렉션에서 `studentEmail` 기준으로 쿼리

---

### 8. 기본 인적사항 (`학생/기본인적사항.html`)

학생 계정의 개인 정보를 조회하고 수정하는 페이지입니다.

- 테이블 형식의 폼 카드
- **표시 항목**: 이름, 학번, 이메일(수정 불가), 학과, 학년, 연락처, 주소
- 수정 후 `저장` 버튼 클릭 → Firestore `users` 컬렉션 업데이트
- `sessionStorage`에 저장된 학생 이메일을 키로 데이터 조회

---

### 9. 관심부서 설정 (`학생/관심부서설정.html`)

알림 수신 및 공고 목록 필터링에 사용할 관심 부서를 설정하는 페이지입니다.

- **현재 관심 부서 인디케이터**: 상단에 설정된 부서명 표시
- 부서 카드 목록 (장학팀, 중앙도서관, TESOL 행정실 등)
  - 각 카드에 부서명, 설명, 체크박스
  - 복수 선택 가능
- `저장` 버튼 클릭 → Firestore `users.interestDepts` 필드 업데이트
- 저장 성공 시 토스트 메시지 표시

---

### 10. 알림 센터 (`학생/알림.html`)

수신한 모든 알림을 관리하는 전용 페이지입니다.

- GNB에 `← 돌아가기` 버튼 (학생main.html)
- **전체 읽음 처리** 버튼 (일괄 `isRead: true` 업데이트)
- **읽지 않은 알림** 섹션 (빨간 배경, 상단 배치)
- **읽은 알림** 섹션 (흰 배경, 하단 배치)
- 알림 유형별 아이콘: 관심부서(🔔), 마감임박(⏰), 결과발표(📋)
- 상대 시간 표시: `방금 전 / N분 전 / N시간 전 / N일 전`
- Firestore `notifications` 컬렉션 실시간 구독 (onSnapshot)

---

## 교직원 페이지 상세 (정적 HTML)

> 모든 교직원 정적 HTML 페이지는 Firebase SDK를 CDN으로 로드하며, `sessionStorage.adminStaffEmail`로 로그인 상태를 확인합니다.

### 1. 교직원 로그인 (`교직원/교직원로그인.html`)

교직원이 시스템에 접속하는 진입 화면입니다.

- 소속부서 드롭다운 (장학팀 / 중앙도서관 / TESOL 행정실)
- 비밀번호 입력
- **인증 로직**:
  - `localStorage`에 저장된 변경 비밀번호가 없으면 초기 비밀번호(`Sookmyung!`)와 비교
  - 변경된 비밀번호가 있으면 해당 비밀번호와 비교
- 초기 비밀번호로 로그인 시 `sessionStorage.adminInitialPasswordModal = 'true'` 설정
- 로그인 성공 시 `sessionStorage.adminStaffEmail` = 부서 이메일 저장 후 `교직원main.html`로 이동
- `학생 로그인` 버튼으로 학생 로그인 페이지 이동 가능

**부서 이메일 매핑:**

| 드롭다운 선택 | 이메일(Firestore 쿼리 키) |
|---|---|
| 장학팀 | scholarship@sookmyung.ac.kr |
| 중앙도서관 | library@sookmyung.ac.kr |
| TESOL 행정실 | tesol@sookmyung.ac.kr |

---

### 2. 교직원 메인 (`교직원/교직원main.html`)

로그인 후 표시되는 교직원 대시보드입니다.

- 상단 헤더: 시스템명, 부서명 태그, 알림 벨, 로그아웃 버튼
- **초기 비밀번호 변경 안내 팝업**: `adminInitialPasswordModal` 플래그가 `true`이면 팝업 1회 표시 후 플래그 삭제
- 메뉴 카드:
  - 공고 관리 (공고 목록)
  - 지원자 관리
  - 지원서 보관함
  - 합격자 명단

---

### 3. 공고 목록 (`교직원/공고목록.html`)

부서별 모집 공고를 조회하는 페이지입니다.

- Firestore `announcements` 컬렉션에서 `department == staffEmail` 조건으로 쿼리
- 공고 카드: 제목, 마감일, D-day, 모집 인원, 상태(진행 중/마감)
- `공고 작성` 버튼 → `공고작성.html`
- 각 카드 클릭 → `공고상세.html?id={공고ID}`

---

### 4. 공고 작성 (`교직원/공고작성.html`)

새 모집 공고를 등록하는 페이지입니다.

- **입력 항목**:
  - 공고 제목
  - 모집 부서 (자동 설정: 로그인한 부서 이메일)
  - 모집 인원
  - 근무 기간 (시작일 ~ 종료일)
  - 마감일
  - 우대 시간대 (시간표 그리드 형식 선택)
  - 공고 상세 내용 (자유 텍스트)
- 저장 버튼 클릭 → Firestore `announcements` 컬렉션에 신규 문서 추가
- 취소 버튼 → `공고목록.html`로 이동

---

### 5. 공고 열람 (`교직원/공고열람.html`)

공고 목록에서 특정 공고를 선택했을 때 전환되는 열람 전용 화면입니다.

- URL 파라미터 `?id=`로 공고 ID 수신 후 Firestore에서 데이터 로드
- **읽기 전용** 모드로 공고 내용 표시 (수정 불가)
- 공고 기본 정보, 상세 내용, 우대 시간대 표시
- `수정하기` 버튼 → `공고상세.html?id={공고ID}&mode=edit`으로 이동
- `← 목록으로` 버튼 → `공고목록.html`으로 이동

---

### 6. 공고 상세/수정 (`교직원/공고상세.html`)

기존 공고를 수정하거나 삭제하는 페이지입니다.

- URL 파라미터 `?id=`와 `?mode=` 수신
  - `mode=read`: 읽기 전용 배지 표시
  - `mode=edit`: 수정 가능 배지 표시, 입력 필드 활성화
- 수정 완료 시 Firestore 문서 업데이트
- `공고 삭제` 버튼: 확인 모달 후 Firestore 문서 삭제 → `공고목록.html`로 이동

---

### 7. 지원자 관리 (`교직원/지원자관리.html`)

부서에 지원한 학생 목록을 확인하고 심사 상태를 관리하는 페이지입니다.

- Firestore에서 해당 부서의 진행 중인 공고 및 지원서 목록을 동시 조회
- **상단 요약 카드**: 활성 공고 수, 전체 지원자 수, 미열람 지원서 수
- **필터**:
  - 공고별 필터 (체크박스 드롭다운)
  - 상태별 필터 (보류 / 합격 / 불합격)
  - 시간표 매칭 점수 높은 순 정렬 토글
- **지원자 테이블**: 공고 제목, 읽음 여부, 합격 상태, 시간표 매칭 점수, 지원자명·학번, 지원서 보기 버튼
- 지원서 보기 버튼 → `지원자상세.html?id={지원서ID}`

---

### 8. 지원자 상세 (`교직원/지원자상세.html`)

개별 지원자의 요약 정보와 심사 결과를 관리하는 페이지입니다.

- URL 파라미터 `?id=`로 지원서 ID 수신
- **상단 배너**: 공고명, 지원자 이름·학번, 읽음/미읽음 배지, 합격 상태 배지
- **좌측**: 지원자 기본 인적사항 (이름, 학번, 학과, 학년, 연락처)
- **우측**: 시간표 매칭 정보 + 가능 시간대 시각화
- **합격/불합격/보류 처리 버튼**: 클릭 시 Firestore `applications.selectionStatus` 업데이트
- `지원서 전체 보기` 버튼 → `지원서열람.html?id={지원서ID}`
- 페이지 진입 시 `isRead: true`로 자동 읽음 처리

---

### 9. 지원서 열람 (`교직원/지원서열람.html`)

지원자가 작성한 지원서 전문을 열람하는 페이지입니다.

- URL 파라미터 `?id=`로 지원서 ID 수신
- **상단 배너**: 공고명, 지원자 정보, 합격 상태 배지
- **인적사항 섹션**: 지원자 기본 정보 테이블
- **가능 시간대 섹션**: 시간표 그리드 형식 (우대 시간대와 비교 표시)
- **자기소개서 섹션**: 항목별 질문과 답변
- 상태 변경 버튼 (보류 / 합격 / 불합격)
- `← 지원자 목록` 버튼

---

### 10. 지원서 보관함 (`교직원/지원서보관함.html`)

교직원이 보관/참고용으로 별도 저장한 지원서를 관리하는 페이지입니다.

- 보관된 지원서 목록 표시 (공고명, 지원자명, 보관 날짜)
- 검색 및 정렬 기능
- 각 항목 클릭 → 지원서 상세로 이동
- 보관 해제 버튼

---

### 11. 합격자 명단 목록 (`교직원/합격자명단목록.html`)

공고별 합격자 명단을 조회하는 페이지입니다.

- Firestore에서 `selectionStatus == 'accepted'`인 지원서를 공고별로 그룹화
- 공고 카드: 공고명, 합격자 수, 마감일
- 각 카드 클릭 → `합격자명단상세.html?id={공고ID}`로 이동

---

### 12. 합격자 명단 상세 (`교직원/합격자명단상세.html`)

특정 공고의 합격자 전체 명단을 확인하는 페이지입니다.

- URL 파라미터 `?id=`로 공고 ID 수신
- **공고 정보 배너**: 공고명, 부서, 모집 인원, 마감일
- **합격자 테이블**: 이름, 학번, 학과, 학년, 연락처, 최종 선발 일시
- 엑셀/CSV 내보내기 버튼 (구현 예정)
- `← 명단 목록` 버튼

---

## 교직원 관리자 SPA (React)

> `src/` 폴더의 React 앱입니다. Firebase Authentication을 사용하며 Vite로 빌드합니다.

### 라우팅 구조 (`src/App.jsx`)

| 경로 | 컴포넌트 | 설명 |
|------|----------|------|
| `/login` | `EmployeeLogin` | 교직원 로그인 |
| `/admin/main` | `AdminMain` | 교직원 메인 대시보드 |
| `/admin/applicants` | `ApplicantManagement` | 지원자 목록 관리 |
| `/` | 리다이렉트 | 로그인 상태에 따라 자동 이동 |
| `*` | 리다이렉트 | `/`로 폴백 |

---

### EmployeeLogin (`src/EmployeeLogin.jsx`)

React 버전 교직원 로그인 페이지입니다.

- 소속부서 드롭다운 + 비밀번호 입력
- Firebase Authentication `signInWithEmailAndPassword`로 인증
- 초기 비밀번호(`Sookmyung!`) 로그인 감지 → `sessionStorage.adminInitialPasswordModal` 설정
- 로그인 성공 시 `/admin/main`으로 이동
- `학생 로그인` 버튼 → `/login` 재이동 (현재 페이지 새로고침)

---

### AdminMain (`src/AdminMain.jsx`)

React 버전 교직원 메인 대시보드입니다.

- 상단 헤더에 `NotificationBell` 컴포넌트 포함 (실시간 알림)
- 초기 비밀번호 감지 시 보안 모달 팝업 표시
  - `다음에 변경하기` / `비밀번호 변경하기` 버튼 (변경 기능은 확장 예정)
- 교직원 전용 안내 문구 및 부서별 기능 확장 영역 제공

---

### ApplicantManagement (`src/ApplicantManagement.jsx`)

지원자 관리의 핵심 페이지입니다. 정적 HTML 버전(`지원자관리.html`)의 React 구현체입니다.

- Firestore에서 활성 공고 및 지원서를 병렬 로드 (`Promise.all`)
- **필터**:
  - 공고별 체크박스 드롭다운 (`ㅁ 공고 제목 별 필터`)
  - 상태별 체크박스 드롭다운 (`ㅁ 상태 별 필터`: 보류/합격/불합격)
  - 시간표 매칭 점수 높은 순 정렬 토글
- **지원자 테이블 컬럼**: 공고 제목 / 읽음 여부 / 상태 / 시간표 매칭 점수 / 지원자명(학번) / 지원서 보기
- **페이지네이션**: 뷰포트 크기에 따라 자동 조정 (≥1280px: 10행, ≥1024px: 8행, 그 외: 6행)
- URL 파라미터 및 `location.state`로 특정 공고 사전 필터 적용 지원
- 로그아웃 시 `sessionStorage` 초기화 후 `/login`으로 이동

---

### NotificationPanel (`src/components/NotificationPanel.jsx`)

GNB에 배치되는 알림 벨 + 팝업 패널 컴포넌트입니다.

| Props | 타입 | 설명 |
|-------|------|------|
| `recipientId` | string | Firestore 알림 수신자 ID (미제공 시 목 데이터 동작) |

- **배지**: 읽지 않은 알림 수 표시, 99개 초과 시 `99+`
- **팝업 패널**:
  - 읽지 않은 알림 섹션 (빨간 배경)
  - 읽은 알림 섹션 (흰 배경)
  - 페이지네이션 (모바일 ≤640px: 5개, 데스크톱: 10개)
- **일괄 읽음 처리**: 팝업 열기 또는 `확인` 버튼 클릭 시 Firestore `writeBatch`로 일괄 처리
- **애니메이션**: 읽지 않음 → 읽음 이동 시 fade-out/fade-in 전환 (350ms)
- 외부 클릭 시 팝업 자동 닫힘

---

## 백엔드 Cloud Functions

### `functions/index.js`

Firebase Cloud Functions로 배포되는 Express 기반 API 서버입니다.

| 엔드포인트 | 메서드 | 파라미터 | 설명 |
|------------|--------|----------|------|
| `/send-code` | POST | `{ email }` | 6자리 인증 코드 생성 → Firestore `emailCodes` 저장 → 이메일 발송 |
| `/verify-code` | POST | `{ email, code }` | Firestore에서 코드 일치 및 만료 여부 확인 → 검증 완료 시 문서 삭제 |

- 인증 코드 유효시간: **15분**
- SMTP 설정은 환경 변수로 관리 (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
- CORS 허용 (`cors({ origin: true })`)

---

## 인증 방식

| 사용자 | 방식 | 저장 위치 |
|--------|------|-----------|
| 학생 | Firestore `users` 컬렉션 이메일/비밀번호 직접 비교 | `sessionStorage` |
| 교직원 (정적 HTML) | `localStorage` 저장 비밀번호 비교 (초기: `Sookmyung!`) | `sessionStorage` |
| 교직원 (React SPA) | Firebase Authentication | `sessionStorage` |

---

## Firestore 컬렉션 구조

| 컬렉션 | 주요 필드 | 설명 |
|--------|-----------|------|
| `users` | email, password, name, studentId, major, grade, interestDepts | 학생 계정 및 프로필 |
| `announcements` | title, department, quota, deadline, preferredTimetable, description, isClosed | 부서별 모집 공고 |
| `applications` | announcementId, department, studentEmail, studentName, studentId, selectionStatus, submittedAt, isRead, availableTimetable | 학생 지원서 |
| `notifications` | recipientId, type, message, isRead, createdAt | 학생/교직원 알림 |
| `emailCodes` | code, expiresAt, createdAt | 이메일 인증 코드 (자동 삭제) |

---

## 실행 방법

### 사전 요구사항

- Node.js 18 이상
- Firebase CLI: `npm install -g firebase-tools`

---

### 1. 의존성 설치

```bash
# 프로젝트 루트 (React SPA)
npm install

# Cloud Functions
cd functions && npm install
```

---

### 2. Firebase 설정

[`src/firebase.js`](src/firebase.js)와 [`src/EmployeeLogin.jsx`](src/EmployeeLogin.jsx)의 `firebaseConfig`를 본인의 Firebase 프로젝트 값으로 교체합니다.

```js
const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT.appspot.com',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};
```

학생·교직원 정적 HTML 파일 내 `firebaseConfig`도 동일하게 교체합니다.

---

### 3. 개발 서버 실행 (React SPA)

```bash
npm run dev
```

`http://localhost:4173` 접속 → 교직원 로그인 화면

---

### 4. 정적 HTML 파일 실행 (학생 / 교직원 정적)

별도 빌드 없이 브라우저에서 직접 파일을 열면 됩니다.

```
학생/학생 로그인.html     ← 학생 흐름 시작점
교직원/교직원로그인.html  ← 교직원 정적 흐름 시작점
```

> Firebase SDK를 CDN으로 불러오므로 인터넷 연결이 필요합니다.

---

### 5. 프로덕션 빌드

```bash
npm run build
# 빌드 결과: dist/admin/
```

---

### 6. Firebase Hosting 배포

```bash
firebase login
firebase deploy
```

---

### 7. Cloud Functions 배포 및 환경 변수 설정

```bash
# 환경 변수 설정
firebase functions:config:set \
  smtp.host="smtp.example.com" \
  smtp.port="587" \
  smtp.user="your@email.com" \
  smtp.pass="yourpassword" \
  smtp.secure="false" \
  from.email="no-reply@example.com"

# 배포
firebase deploy --only functions
```
