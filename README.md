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

1. GradHelper용 Supabase 프로젝트를 만들거나 사용할 프로젝트를 선택합니다. 프로젝트 ref와 이름을 확인해 다른 프로젝트에 연결하지 않도록 합니다.
2. 프로젝트의 **Connect** 화면에서 Project URL과 publishable key를 확인합니다.
3. `.env.example`을 `.env.local`로 복사하고 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 값을 입력합니다. 이 파일은 Git에서 제외됩니다.

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. `NEXT_PUBLIC_SITE_URL`을 로컬 주소로 설정합니다.
5. Supabase Auth의 URL Configuration에 Site URL `http://localhost:3000`과 Redirect URL `http://localhost:3000/auth/callback`을 등록합니다.
6. `npm.cmd run dev`를 다시 실행합니다. 프로덕션 빌드에서는 빌드 전에 환경변수를 설정합니다.

URL과 publishable key만 브라우저 공개 환경변수로 사용합니다. DB 암호, access token, `service_role` 또는 secret key를 `.env.local`, 명령 인자, Git, 채팅에 넣지 않습니다. 환경변수가 없으면 로그인·회원가입이 비활성화되며, 성공을 가장하지 않습니다. `proxy.ts`가 Supabase 세션 쿠키를 갱신합니다. 이메일 확인 설정에 따라 가입 후 확인 메일이 필요할 수 있습니다.

`/dashboard`, `/graduation`, `/courses`, `/activities`, `/planner`, `/settings`는 로그인한 사용자만 볼 수 있습니다. `/demo`는 로그인 없이 예시 화면을 확인할 수 있습니다.

## 사용자 데이터 DB 마이그레이션

`supabase/migrations/20261218114329_create_user_profiles.sql`은 `auth.users.id`에 연결된 `public.profiles` 테이블과 RLS 정책을 만듭니다. `supabase/migrations/20261219142614_graduation_snapshots.sql`은 로그인 사용자의 학교 졸업 현황을 보관하는 `public.graduation_snapshots` 테이블과 RLS 정책을 만듭니다. 설정·졸업 현황은 서버에서 현재 사용자를 확인하고 본인 행만 조회·저장합니다. `/dashboard`와 `/graduation`은 같은 현황을 사용하며, 새 계정에 예시 수치를 표시하지 않습니다. 기존 브라우저 localStorage 현황은 계정에 자동 연결하지 않습니다.

원격 DB에 연결하기 전에 PowerShell에서 CLI 로그인과 프로젝트 연결을 진행하고, 현재 migration 기록과 적용 예정 내용을 먼저 확인합니다. CLI 로그인·link가 암호 입력을 요구하면 로컬 터미널 입력란에만 입력하세요.

```powershell
npx.cmd --yes supabase@3.7.0 login
npx.cmd --yes supabase@3.7.0 link --project-ref <project-ref>
npx.cmd --yes supabase@3.7.0 migration list --remote
npx.cmd --yes supabase@3.7.0 db push --remote --dry-run
```

적용 전 Supabase Dashboard의 Table Editor 또는 연결된 Supabase 도구에서 기존 `public.profiles` 및 `public.graduation_snapshots` 테이블과 데이터를 확인합니다. 원격 migration 기록이나 기존 스키마가 예상과 다르면 `db push`를 진행하지 말고 먼저 스키마 차이를 검토합니다. 이 저장소의 사용자 데이터 migration에는 기존 테이블·데이터를 삭제하는 SQL이 없습니다. 대상 프로젝트와 dry-run 결과를 확인한 뒤에만 아래 명령으로 pending migration을 적용합니다.

```powershell
npx.cmd --yes supabase@3.7.0 db push --remote
```

`<project-ref>`는 Supabase 프로젝트 URL 또는 Dashboard URL에서 확인합니다. DB 암호나 token을 `--password`, `--token` 인자나 로그에 넣지 마세요. 연결이 완료되고 기존 스키마 및 dry-run 목록을 검토하기 전에는 원격 DB에 migration을 적용하지 마세요.

## 페이지 경로

| 경로 | 내용 |
| --- | --- |
| `/dashboard` | 로그인 사용자 졸업 현황 요약 및 연결된 데이터 빈 상태 |
| `/demo` | 인증 없이 볼 수 있는 예시 대시보드 |
| `/graduation` | 로그인 사용자 졸업 현황 조회·등록 |
| `/courses` | 수강·시간표 준비 화면 |
| `/activities` | 교내 활동 준비 화면 |
| `/planner` | 내 계획 준비 화면 |
| `/settings` | 로그인한 사용자 프로필 조회·저장 |
| `/login` | Supabase Auth 로그인 화면 |
| `/signup` | Supabase Auth 회원가입 화면 |

## 폴더 구조

```text
src/
  app/                 App Router 경로와 auth callback
  proxy.ts             Supabase 세션 갱신과 보호 경로 진입점
  components/          공통 레이아웃, 페이지 UI, 재사용 UI
  data/                대시보드 화면 예시 데이터
  lib/supabase/        Supabase 공개 설정과 서버 클라이언트
  types/               대시보드, profiles 및 졸업 현황 DB 타입
supabase/
  migrations/          사용자 테이블과 RLS migration
```

## 팀원 연결 지점

- **A 담당(기반·Auth·프로필)**: 공통 레이아웃·컴포넌트, Supabase Auth, 보호 경로, 사용자 프로필 설정. 인증 액션은 `src/app/actions/auth.ts`, 프로필 저장은 `src/app/actions/profile.ts`, Next.js Proxy 진입점은 `src/proxy.ts`, 세션 갱신 로직은 `src/lib/supabase/proxy.ts`, DB 정책은 `supabase/migrations/`에 있습니다.
- **졸업 현황 저장**: 표 파서는 `src/lib/graduation/table-parser.ts`, 서버 입력 검증과 공용 판정은 `src/lib/graduation/persistence-core.ts`, 사용자별 Supabase 조회·저장은 `src/lib/graduation/server.ts`와 `src/app/actions/graduation.ts`에 있습니다. RLS 정책은 `supabase/migrations/20261219142614_graduation_snapshots.sql`에 있습니다.
- **학점·졸업 담당**: `src/types/dashboard.ts`의 영역별 학점 타입을 실제 도메인 응답으로 연결하고, `/graduation`과 `/courses` 준비 화면을 확장합니다. 화면이 사용하는 예시 provider는 `src/data/dashboard-example.ts`입니다.
- **HEXA 담당**: `DashboardData.hexa`를 실제 인정·대기 데이터 응답으로 교체하고 교내 활동 영역에 연결합니다.
- **교내 활동 검색·추천 담당**: `DashboardData.recommendations` 타입을 검색 결과와 추천 API에 연결합니다. 모집 정보는 검증된 원본 데이터가 준비된 뒤 표시합니다.
- **일정·계획 연결**: `DashboardData.upcoming`과 `DashboardData.tasks` 타입을 실제 일정 및 할 일 데이터로 바꿉니다.

대시보드 UI는 `DashboardData` 타입을 읽고, 현재 데이터는 별도 파일의 명시적 예시 fixture에서 가져옵니다. 실제 학교 규정이나 데이터가 확정되기 전까지 예시 값을 그대로 운영 기준으로 사용하지 마세요.

## 확인 명령

```bash
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```
