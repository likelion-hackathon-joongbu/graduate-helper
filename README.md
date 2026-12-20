# graduate-helper

## GradHelper

중부대학교 학생을 위한 졸업 준비 대시보드입니다. 로그인 후 확인·등록한 학교 현황과 직접 입력한 수강 기록을 각각 표시합니다. `/demo`와 교내 활동에 포함된 예시는 실제 학교 데이터나 모집 정보가 아닙니다.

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
| `/courses` | 직접 입력한 학기별 과목, 이수 상태, 시간표와 학점 집계 |
| `/activities` | 교내 활동 검색·추천 및 참여 기록 |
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

### B 수강·학점

`/courses`에서 과목을 추가·수정·삭제하고 여러 요일의 수업 시간을 입력합니다. 학점은 이수 완료만 확정, 수강 중·예정까지 계획 포함으로 계산합니다. 취소·미취득은 제외하며, 같은 과목코드 또는 동일·대체 키가 중복되거나 인정 확인이 필요한 기록은 해당 집계에서 보류합니다. 확정과 계획 집계는 각각 대상 과목을 기준으로 중복을 판정하므로 계획 포함 수치가 확정보다 낮아질 수 있습니다. 최종 인정 학점은 학교에서 확인해야 합니다.

과목 기록은 서버에서 확인한 로그인 사용자 ID별로 이 브라우저의 localStorage에 저장됩니다. 로그인 확인 전에는 읽거나 저장하지 않으며, 다른 브라우저·기기와 동기화되지 않고 브라우저 데이터 삭제 시 사라집니다. localStorage는 암호화된 계정 보안 저장소가 아니므로 같은 브라우저 저장소에 접근할 수 있는 사람은 기록을 볼 수 있습니다. 이전 버전의 공용 기록은 소유자를 확인할 수 없으므로 사용자가 본인 기록임을 확인한 뒤에만 현재 계정에 복사하고 원본은 보존합니다. 중복 ID 또는 Canvas 과목은 기존 입력을 유지합니다. `src/lib/courses.ts`는 C 브랜치의 `CourseRecord` 필드를 기준으로 합니다. LMS에서 학점과 구분을 읽더라도 이수·인정 상태는 확인되지 않으므로 C에 전달하기 전 검증이 필요합니다. 졸업 화면과는 아직 연결되지 않았습니다. 학과별 이수 구분, 동일·대체 과목 키와 자유교양 주제군은 사용자가 학교 기준을 확인해 입력해야 합니다.

홈에는 학교 졸업 현황표 기준 수치와 별도로, 직접 입력하거나 LMS에서 가져온 수강 기록의 확정·계획 학점을 표시합니다. 두 기록은 같은 과목을 포함할 수 있으므로 합산하지 않으며 졸업요건 판정은 학교 현황표를 기준으로 유지합니다. 학교 현황표를 다시 가져와도 수강 기록은 변경되지 않습니다.

```bash
node --test src/lib/courses.test.mjs
```

### Canvas 과목 가져오기 (개발용 Chrome 확장 프로그램)

수강 화면의 **확장 프로그램 다운로드** 버튼에서 설치용 ZIP을 받을 수 있습니다. 압축을 푼 뒤 화면에 표시되는 설치 방법을 따라 개발자 모드로 로드합니다. 스토어 등록 전 개발용 버전이며 로컬 3000번 포트에서만 연결됩니다.

`extension/lms`의 파일을 변경하면 다운로드 파일도 갱신합니다. 저장소 루트에서 다음 명령으로 ZIP 내부에 `manifest.json`과 스크립트가 바로 들어가도록 다시 만듭니다.

```bash
rm -f public/downloads/gradhelper-lms-extension.zip
zip -j -X public/downloads/gradhelper-lms-extension.zip extension/lms/manifest.json extension/lms/background.js extension/lms/canvas.js extension/lms/dashboard.js
```

이 기능은 [중부대 Canvas](https://ccanvas.joongbu.ac.kr/)의 로그인된 브라우저 세션을 사용합니다. 학교의 `/mypage`는 Canvas 앞단의 별도 사이트입니다. 아이디·비밀번호·OTP를 입력받지 않고, 과제와 성적은 별도 조회하지 않습니다. 활성 과목의 강의계획서를 확장 프로그램 안에서 읽어 과목명·코드·학점·이수구분·수업 요일과 교시·담당교수·수업 개요를 추출합니다. 연구실 전화번호와 상담시간은 사용하지 않으며, 강의계획서 원문과 로그인 쿠키·토큰은 GradHelper로 전달하지 않습니다. 사용자가 선택한 학기의 과목을 이 브라우저에 저장합니다.

Canvas 과목 API에서 계획서 코드나 교시를 읽지 못한 경우, 응답받은 활성 학생 과목의 동일 출처 수업계획서 페이지를 추가 조회합니다. 추가 조회는 최대 100과목·15초로 제한되며, 찾지 못한 정보는 가져오기 결과에 확인 필요로 표시합니다.

1. Chrome 또는 Edge에서 `chrome://extensions`(Edge는 `edge://extensions`)를 열고 개발자 모드를 켭니다.
2. **압축해제된 확장 프로그램을 로드합니다**를 선택해 이 저장소의 `extension/lms` 폴더를 지정합니다. 이미 열린 Canvas와 GradHelper 탭은 설치 후 새로고침합니다.
3. 같은 브라우저에서 학교 LMS/Canvas에 직접 로그인하고 Canvas 탭을 열어둡니다. 다른 Chrome 프로필 또는 시크릿 창의 로그인은 공유되지 않을 수 있습니다.
4. `http://localhost:3000/courses`에서 **LMS 과목 불러오기**를 누릅니다. 단일 학기가 명확하거나 Canvas의 학기 시작·종료일로 현재 학기를 식별할 수 있으면 자동으로 저장하고, 학기 정보가 불명확할 때만 선택을 요청합니다.
5. 인식된 과목 정보와 수업 요일·교시를 강의계획서와 대조합니다. `화(1,2)`는 1교시 09:10~10:00과 2교시 10:10~11:00 기준으로 09:10~11:00에 표시합니다. 비연속 교시는 분리하고 15교시 종료는 다음 날 00:00으로 표시합니다. 기존에 교시만 저장된 시간표도 LMS와 교시가 일치하면 자동으로 시각을 채웁니다. 직접 수정한 시간과 과목코드는 유지하며 계획서 코드가 다르면 알립니다.
6. 가져온 학점·이수구분과 실제 이수 상태는 학교 학사 정보와 대조해 **수정**합니다. 강의계획서만으로 이수 완료를 판단하지 않으며, 인정 여부를 확인한 뒤 집계 보류 체크를 해제하면 학점 계산에 반영됩니다. 알 수 없는 이수구분은 원본 표기를 보여 주고 임의로 분류하지 않습니다.

현재 확장 프로그램은 로컬 개발 주소 `http://localhost:3000/courses`와 `http://127.0.0.1:3000/courses`에서만 동작하며, 활성 학생 등록 목록만 가져옵니다. 서버가 다른 포트로 실행되었다면 3000번 포트를 확보하고 다시 실행해야 합니다. Canvas의 학기 정보가 없으면 사용자가 직접 확인해야 합니다. 다른 브라우저·기기와 자동 동기화되지 않습니다. 실제 학교 Canvas 계정으로의 검증은 별도로 필요합니다.

```sh
node --test src/lib/courses.test.mjs src/lib/lms-import.test.mjs src/lib/lms-extension.test.mjs
```

## 확인 명령

```bash
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```
