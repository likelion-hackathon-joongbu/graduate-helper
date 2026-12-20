# 졸업요건 · HEXA

로그인 사용자의 졸업관리현황 저장·조회와 표 복사·붙여넣기 흐름은 [표 가져오기 안내](graduation-table-import.md)에 정리했습니다. `/dashboard`와 `/graduation`은 같은 Supabase 현황 행을 사용하며, 새 계정에는 예시 수치 대신 최초 등록 안내를 표시합니다. 예시 대시보드는 `/demo`에서만 표시합니다.

## 실행 및 재현

A의 Next.js 앱 기반과 공통 레이아웃·UI를 사용합니다. `npm.cmd run dev` 후 로그인하고 `/graduation`에서 학교 표를 등록합니다. 저장 전 미리보기와 수정이 가능하며, 확인된 정규화 현황만 사용자 계정에 저장합니다. 판정은 `evaluateSchoolSnapshot`을 사용하고 홈도 같은 결과를 보여줍니다. 공식 출처와 기준은 코드에 보관합니다.

```sh
node --test src/lib/graduation/evaluate.test.mjs
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

Node.js 22.18 이상에서 내장 TypeScript 타입 제거 기능으로 도메인 테스트를 실행합니다. 기존 앱의 Node 22 이상 실행 요건도 따릅니다.

기존 `createGraduationExample` fixture는 도메인 판정 회귀 테스트용으로 남아 있으며 로그인 사용자 화면에는 표시하지 않습니다. B의 실제 수강 데이터와 D의 활동·일정 연결 전까지 해당 홈 영역은 빈 상태로 표시합니다. 예정 과목·인정 상태 변경과 공식 과목 목록 미확정 처리는 도메인 테스트에서 검증합니다.

## 확인한 공식 자료

사용자가 제공한 PDF를 확인했습니다. 자료 확인일은 2026-12-18입니다. 문서별 기준일과 위치는 각 규칙의 `source`에 저장합니다. 충돌 시 정보보호학전공 자료를 우선합니다. 제공 자료 간 전공 자격인증·논문 기준은 일치합니다.

| 자료 | 위치 | 확인 내용 |
| --- | --- | --- |
| 2026년+중부대학교+교육과정+졸업기준+가이드.pdf | 인쇄 4~5쪽, PDF 7~8쪽 | 총 130, 기초교양 14, 핵심교양 7, 자유교양 12, 교양 33~46, 전공기초 기초 9·진로 4, 전공필수 15, 전공 합계 73학점 |
| 같은 가이드 | 인쇄 36쪽, PDF 39쪽 | 자유교양 6개 주제군 중 4개 이수 및 12학점 |
| 같은 가이드 | 인쇄 47쪽, PDF 50쪽 | 2017학번 이후 HEXA 30점 이상, 편입생·외국인 제외 |
| 정보보호학전공+학번별+졸업자격인증+및+졸업논문+대체기준표(2026.4월+기준).pdf | PDF 2쪽, 2023년 이후 입학자 | 자격증 16종 중 택1, 인증 대체, 논문·논문 대체 기준 |

전공기초·전공필수는 전공 합계 73에 포함됩니다. 교양 46학점 제한과 필수 최소학점 미충족 시 예외는 임의 차감하지 않고 초과 시 확인 필요로 처리합니다. 전공필수 목록·과목코드는 PDF에 없어 확인 필요입니다. 교양필수 표(인쇄 32쪽, PDF 35쪽)는 2025학년도 입학자 열로 표시되어 있어 2026학번 적용·코드 대조가 확인 필요입니다. 후보 과목명을 별도 보관하고 공식 필수 충족 판정에 사용하지 않습니다.

졸업자격인증과 논문은 독립적인 별도 요건입니다. 정보보안(산업)기사의 논문 대체 시험 면제도 학교의 실제 인정 기록으로 전달합니다. 취업 증빙 경로는 학과별 적용 여부를 확인해야 합니다. 논문/실기발표/보고서는 지정 분야 택1에 80점 이상, 논문 대체 시험은 지정 세 과목 각각 60점 이상입니다. 졸업자격인증시험과 논문 대체 시험은 별도입니다.

## 파일 및 팀 연결

- `src/types/graduation.ts`가 C의 최소 입력·출력 계약입니다. A에는 학점 합계 표시 타입만 있어 B의 원시 과목·D의 인정 기록을 위한 계약을 추가했습니다.
- `src/data/graduation-criteria.ts`는 공식 규칙·출처·적용 범위와 별도 시연 규칙을 제공합니다. 공식 필수 목록을 받으면 `manual_review` 두 항목을 실제 `required_course` 규칙으로 교체합니다. 데모의 가상 필수과목은 공식 모드에서 사용하지 않습니다.
- `src/data/graduation-example.ts`는 도메인 회귀 테스트용 가상 학생입니다. 로그인 사용자 화면에서 사용하지 않습니다.
- `src/lib/graduation/evaluate.ts`의 `evaluateGraduation(criteria, student, mode)`를 UI와 A 홈이 공용합니다. `summary`에 남은 총학점·필수과목·HEXA가 있습니다. `null`은 확인 필요이며 0으로 표시하지 않습니다. `status`, `issues`, `isExample`, `dataMode`도 함께 표시합니다.
- `/dashboard`와 `/graduation`은 `src/lib/graduation/server.ts`에서 인증된 사용자 현황을 읽습니다. `createSchoolDashboardData`가 학교 표를 다시 합산하지 않고 기존 판정 함수를 사용합니다. 하위 영역과 합계 영역은 서로 포함 관계이므로 `creditAreas` 행을 다시 합산하지 않습니다.
- B는 `CourseRecord`의 코드·학점·이수구분·주제군·상태를 전달합니다. `equivalenceKey`는 동일/대체 과목에 같은 키로 제공합니다. 재수강·인정 불명확 기록에는 `recognitionUncertain`을 사용합니다. 이수 완료만 확정에 반영하며 수강 중·예정은 계획에 반영합니다. 취소·미취득은 제외합니다. 중복 코드/키/ID가 있으면 해당 기록 모두 집계 보류하고 확인 필요로 표시합니다.
- D의 공지 `ActivityOffer.advertisedHexaPoints`와 학생 `HexaRecord`는 별도입니다. 저장·신청만으로 인정 기록을 만들지 않습니다. 실제 인정 완료 시 `recognizedPoints`, 대기·예정 시 `expectedPoints`를 전달합니다. 상태 변경은 기존 ID의 기록을 교체합니다. 한 활동에 중복 기록이 있으면 집계를 보류합니다. 반복 참여를 학교에서 별개 인정했다면 활동 참여 회차별 고유 `activityId`를 전달합니다.
- 별도 요건은 `SeparateRecord.ruleId`를 `certification`/`thesis`에 연결합니다. `recognized`만 충족으로 판정하며 자격증 기록을 논문 기록으로 자동 복사하지 않습니다.
- 화면은 A의 `/graduation` 준비 화면을 대체하고 `src/components/graduation/graduation-view.tsx`에서 공통 `Card`, `Badge`, `Button`, `SelectInput`, `SectionHeading`을 사용합니다.

## 저장 보안

`supabase/migrations/20261219142614_graduation_snapshots.sql`이 계정별 JSONB 현황 행과 RLS 정책을 정의합니다. `snapshot`과 `personal_requirements`는 같은 사용자 행에 분리해 저장합니다. 첫 저장은 INSERT, 후속 저장은 조회한 revision과 일치할 때만 UPDATE하며 성공 시 revision과 `updated_at`을 갱신합니다. 다른 탭이 먼저 저장한 경우 충돌 안내를 표시하고 기존 행을 덮어쓰지 않습니다. Server Action은 세션의 `auth.getUser()`로 사용자 ID를 얻고, 서버 검증 후 본인 행만 저장합니다. 공개 service-role 키나 브라우저 `localStorage`를 사용하지 않습니다. 예전 localStorage 값은 자동 가져오지 않습니다. 최종 졸업사정은 학교 확인이 필요하다고 화면에 안내합니다.

## 검증 범위

자동 테스트는 `npm.cmd run test`로 실행하며 졸업 판정, 표 추출, 서버 입력 검증, 계정 분리, 빈 상태, `/demo` 예시 데이터 범위를 검사합니다. 실제 Supabase 테스트 계정이 준비되지 않은 경우 로그인 계정으로 저장·재조회하는 수동 검증은 미검증으로 남깁니다.
