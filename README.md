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

과목 기록은 브라우저 localStorage에만 저장되며 학교 데이터나 계정과 동기화되지 않습니다. 다른 브라우저·기기에서는 공유되지 않고 브라우저 데이터 삭제 시 사라집니다. `src/lib/courses.ts`의 공통 필드는 C 브랜치의 `CourseRecord`와 호환되지만 졸업 화면과 자동 연결되지는 않았습니다. 학과별 이수 구분, 동일·대체 과목 키와 자유교양 주제군은 사용자가 학교 기준을 확인해 입력해야 합니다.

```bash
node --test src/lib/courses.test.mjs
```

## 확인 명령

```bash
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```
