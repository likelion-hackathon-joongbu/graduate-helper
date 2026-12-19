# graduate-helper

## GradHelper

중부대학교 학생을 위한 졸업 준비 대시보드의 공통 기반입니다. 현재 홈의 학점·HEXA·일정·활동은 **UI 확인용 예시 데이터**이며, 공식 졸업 기준이나 실제 모집 정보가 아닙니다.

## 실행 방법

Node.js 22 이상과 npm을 사용합니다.

```bash
npm.cmd install
npm.cmd run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. 앱 루트는 `/dashboard`로 이동합니다. Supabase 연결 전에는 `/demo`에서 예시 화면을 바로 확인할 수 있습니다.

이 저장소는 Windows PowerShell 기준으로 안내합니다. 다른 셸에서는 같은 스크립트를 `npm install`, `npm run dev`처럼 실행하면 됩니다.

## 환경변수와 Supabase Auth

1. Supabase 프로젝트의 **Connect** 화면에서 프로젝트 URL과 publishable key를 확인합니다.
2. `.env.example`을 `.env.local`로 복사하고 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 값을 입력합니다.

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. `NEXT_PUBLIC_SITE_URL`을 로컬 주소로 설정합니다.
4. Supabase Auth의 URL Configuration에 `http://localhost:3000`과 `http://localhost:3000/auth/callback`을 허용 주소로 등록합니다.
5. `npm.cmd run dev`를 다시 실행합니다. 프로덕션 빌드에서는 빌드 전에 환경변수를 설정합니다.

URL과 publishable key만 브라우저 공개 환경변수로 사용합니다. `service_role` 또는 secret key는 만들거나 클라이언트에 포함하지 않습니다. 환경변수가 없으면 로그인·회원가입이 비활성화되며, 성공을 가장하지 않습니다. `proxy.ts`가 Supabase 세션 쿠키를 갱신합니다. 이메일 확인 설정에 따라 가입 후 확인 메일이 필요할 수 있습니다.

계정별 설정 저장, 로그인 사용자 전용 라우트, 프로필 데이터베이스는 별도 연결이 필요합니다. 현재 설정 화면은 입력 검증 후 브라우저 로컬 저장만 제공합니다.

## 페이지 경로

| 경로 | 내용 |
| --- | --- |
| `/dashboard` | 홈 대시보드와 예시 데이터 |
| `/demo` | 인증 없이 볼 수 있는 명시적 데모 진입 경로 |
| `/graduation` | 졸업 체크 준비 화면 |
| `/courses` | 직접 입력한 학기별 과목, 이수 상태, 시간표와 학점 집계 |
| `/activities` | 교내 활동 준비 화면 |
| `/planner` | 내 계획 준비 화면 |
| `/settings` | 학과·입학연도·관심 분야 입력 및 기본 검증 |
| `/login` | Supabase Auth 로그인 화면 |
| `/signup` | Supabase Auth 회원가입 화면 |

## 폴더 구조

```text
src/
  app/                 App Router 경로와 auth callback
  components/          공통 레이아웃, 페이지 UI, 재사용 UI
  data/                대시보드 화면 예시 데이터
  lib/supabase/        Supabase 공개 설정과 서버 클라이언트
  types/               대시보드 연결 타입
```

## 팀원 연결 지점

- **A 담당(초기 기반)**: 공통 레이아웃·컴포넌트, Auth, 설정 화면. 인증 서버 액션은 `src/app/actions/auth.ts`, 서버 클라이언트는 `src/lib/supabase/server.ts`에 있습니다.
- **학점·졸업 담당**: `src/types/dashboard.ts`의 영역별 학점 타입을 실제 도메인 응답으로 연결하고, `/graduation`과 `/courses` 준비 화면을 확장합니다. 화면이 사용하는 예시 provider는 `src/data/dashboard-example.ts`입니다.
- **HEXA 담당**: `DashboardData.hexa`를 실제 인정·대기 데이터 응답으로 교체하고 교내 활동 영역에 연결합니다.
- **교내 활동 검색·추천 담당**: `DashboardData.recommendations` 타입을 검색 결과와 추천 API에 연결합니다. 모집 정보는 검증된 원본 데이터가 준비된 뒤 표시합니다.
- **일정·계획 연결**: `DashboardData.upcoming`과 `DashboardData.tasks` 타입을 실제 일정 및 할 일 데이터로 바꿉니다.

대시보드 UI는 `DashboardData` 타입을 읽고, 현재 데이터는 별도 파일의 명시적 예시 fixture에서 가져옵니다. 실제 학교 규정이나 데이터가 확정되기 전까지 예시 값을 그대로 운영 기준으로 사용하지 마세요.

### B 수강·학점

`/courses`에서 과목을 추가·수정·삭제하고 여러 요일의 수업 시간을 입력합니다. 학점은 이수 완료만 확정, 수강 중·예정까지 계획 포함으로 계산합니다. 취소·미취득은 제외하며, 같은 과목코드 또는 동일·대체 키가 중복되거나 인정 확인이 필요한 기록은 해당 집계에서 보류합니다. 확정과 계획 집계는 각각 대상 과목을 기준으로 중복을 판정하므로 계획 포함 수치가 확정보다 낮아질 수 있습니다. 최종 인정 학점은 학교에서 확인해야 합니다.

과목 기록은 서버에서 확인한 로그인 사용자 ID별로 이 브라우저의 localStorage에 저장됩니다. 로그인 확인 전에는 읽거나 저장하지 않으며, 다른 브라우저·기기와 동기화되지 않고 브라우저 데이터 삭제 시 사라집니다. localStorage는 암호화된 계정 보안 저장소가 아니므로 같은 브라우저 저장소에 접근할 수 있는 사람은 기록을 볼 수 있습니다. 이전 버전의 공용 기록은 소유자를 확인할 수 없으므로 사용자가 본인 기록임을 확인한 뒤에만 현재 계정에 복사하고 원본은 보존합니다. 중복 ID 또는 Canvas 과목은 기존 기록을 유지합니다. `src/lib/courses.ts`는 C 브랜치의 `CourseRecord` 필드를 기준으로 하지만 LMS에서 가져온 미확인 과목은 학점·구분·상태가 비어 있으므로, C로 전달하기 전에 확인된 데이터만 변환해야 합니다. 졸업 화면과는 아직 연결되지 않았습니다. 학과별 이수 구분, 동일·대체 과목 키와 자유교양 주제군은 사용자가 학교 기준을 확인해 입력해야 합니다.

홈에는 학교 졸업 현황표 기준 수치와 별도로, 직접 입력하거나 LMS에서 가져온 수강 기록의 확정·계획 학점을 표시합니다. 두 기록은 같은 과목을 포함할 수 있으므로 합산하지 않으며 졸업요건 판정은 학교 현황표를 기준으로 유지합니다. 학교 현황표를 다시 가져와도 수강 기록은 변경되지 않습니다.

```bash
node --test src/lib/courses.test.mjs
```

### Canvas 과목 가져오기 (개발용 Chrome 확장 프로그램)

이 기능은 [중부대 Canvas](https://ccanvas.joongbu.ac.kr/)의 로그인된 브라우저 세션을 사용합니다. 학교의 `/mypage`는 Canvas 앞단의 별도 사이트입니다. 아이디·비밀번호·OTP를 입력받지 않고, 과제와 성적을 별도 조회하지 않습니다. Canvas 과목 목록 응답에서 과목명·Canvas 코드·학기 정보만 사용하며 사용자가 선택한 학기의 과목을 이 브라우저에 저장합니다. 로그인 쿠키나 토큰은 GradHelper로 전달하지 않습니다.

1. Chrome 또는 Edge에서 `chrome://extensions`(Edge는 `edge://extensions`)를 열고 개발자 모드를 켭니다.
2. **압축해제된 확장 프로그램을 로드합니다**를 선택해 이 저장소의 `extension/lms` 폴더를 지정합니다. 이미 열린 Canvas와 GradHelper 탭은 설치 후 새로고침합니다.
3. 같은 브라우저에서 학교 LMS/Canvas에 직접 로그인하고 Canvas 탭을 열어둡니다. 다른 Chrome 프로필 또는 시크릿 창의 로그인은 공유되지 않을 수 있습니다.
4. `http://localhost:3000/courses`에서 **LMS 과목 불러오기**를 누릅니다. 응답한 Canvas 학기와 실제 기록할 연도·학기를 확인하고 **선택 학기 과목 추가**를 누릅니다.
5. 가져온 과목의 학점·이수구분·이수 상태·수업시간은 자동으로 알 수 없으므로 학교 학사 정보와 대조해 **수정**합니다. 인정 여부를 확인한 뒤 집계 보류 체크를 해제하면 학점 계산에 반영됩니다. Canvas 코드는 실제 학사 과목코드와 다를 수 있습니다.

현재 확장 프로그램은 로컬 개발 주소 `http://localhost:3000/courses`와 `http://127.0.0.1:3000/courses`에서만 동작하며, 활성 학생 등록 목록만 가져옵니다. 서버가 다른 포트로 실행되었다면 3000번 포트를 확보하고 다시 실행해야 합니다. Canvas의 학기 정보가 없으면 사용자가 직접 확인해야 합니다. 다시 가져와도 기존 Canvas 과목 기록을 덮어쓰지 않습니다. 다른 브라우저·기기와 자동 동기화되지 않습니다. 실제 학교 Canvas 계정으로의 검증은 별도로 필요합니다.

```sh
node --test src/lib/courses.test.mjs src/lib/lms-import.test.mjs src/lib/lms-extension.test.mjs
```

## 확인 명령

```bash
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```
