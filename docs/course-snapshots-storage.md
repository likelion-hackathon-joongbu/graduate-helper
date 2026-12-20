# 수강 과목 저장 계약

`public.course_snapshots`는 사용자당 한 행에 과목 배열을 저장합니다. 이 변경은 DB 준비만 하며 기존 브라우저 저장 흐름, `public.courses`(기존 별도 스키마), `profiles`, `graduation_snapshots` 및 HEXA 집계에는 영향을 주지 않습니다. 새 UI에서 두 과목 테이블에 동시에 쓰거나 기록을 자동 복사하지 않습니다.

## 읽기와 저장

일반 로그인 세션과 publishable key를 사용합니다. 서버에서 사용자를 확인하고 아래 `$1`은 인증된 계정의 ID로 정합니다. 접속이 실패한 것과 조회에 성공했지만 행이 없는 것을 구분합니다. 저장 요청에는 방금 읽어 둔 revision(행이 없으면 null)을 붙입니다. 요청을 받자마자 다시 읽은 revision으로 바꾸면 안 됩니다.

```sql
-- 읽기: $1 = 로그인 사용자 ID
select courses, revision, updated_at
from public.course_snapshots
where user_id = $1::uuid;

-- 최초 저장만: $2 = 검증된 과목 JSON 배열. 기본 revision은 1.
insert into public.course_snapshots (user_id, courses)
values ($1::uuid, $2::jsonb)
returning courses, revision, updated_at;

-- 기존 행 저장: $3 = 편집 시작 시 읽은 revision
update public.course_snapshots
set courses = $2::jsonb, revision = revision + 1, updated_at = now()
where user_id = $1::uuid and revision = $3::integer
returning courses, revision, updated_at;
```

- 최초 INSERT의 해당 PK 중복 오류(`23505`) 또는 UPDATE 결과 0행은 충돌입니다. 같은 계정의 최신 행을 다시 읽고, 현재 편집안을 보존하세요. 사용자가 최신값을 확인하기 전에는 재시도하거나 덮어쓰지 않습니다. 일반 네트워크·검증 오류는 충돌과 구분합니다.
- Supabase JS로 연결할 때 UPDATE 값에 화면이 제출한 `expectedRevision + 1`과 새 `updated_at`을 넣고, 같은 요청에 `.eq("user_id", userId).eq("revision", expectedRevision)` 및 `.select("courses, revision, updated_at").maybeSingle()`을 붙입니다. `error` 없이 `data === null`이면 충돌입니다. **upsert하지 않습니다.** revision 증분과 비교는 모든 호출자가 따르는 저장 계약이며, 테이블 CHECK 자체는 양수만 검증합니다.
- 과목 삭제는 전체 배열을 한 번에 교체하는 UPDATE로 처리합니다. `[]`도 유효한 저장값입니다. 성공 응답으로 편집 기준 revision을 갱신합니다.

## 호환과 가져오기

- 테이블은 JSON 최상위가 배열인지 확인합니다. 앱에서 `Course[]`를 allowlist로 검사·직렬화하고 다시 읽을 때도 검사합니다. 원본 LMS HTML, 쿠키·토큰·비밀번호나 허용되지 않은 필드는 보내지 않습니다. DB 컬럼 타입 `Json[]` 자체가 항목 검증을 대체하지는 않습니다.
- 문자열 ID, 중복 과목코드를 가진 별도 수강 기록, 미확인 학점·분류의 null과 `unknown`, 빠진 선택 필드, 빈 start/end와 교시 배열, 종료 `24:00`, 선택 수업계획서 필드를 그대로 보존합니다. 과목코드만으로 삭제하거나 합치지 않습니다.
- 브라우저 키 `gradhelper.courses.v2.${userId}`는 현재 계정 것만 사용합니다. 과거 공용 키 `gradhelper.courses.v1`는 소유자 확인 없이 읽어 계정에 귀속하지 않습니다. 가져오기는 사용자 확인과 저장 성공 전에는 기존 값을 지우지 않습니다.
- 수강 기록은 사용자가 수집·입력한 기록입니다. 저장 자체로 학교 졸업 현황의 총학점이나 HEXA를 변경하지 않습니다.

## 적용 전

이 PR은 migration만 준비합니다. 적용 전 대상 프로젝트를 확인하고 현재 저장소의 migration 파일을 원격 기록과 대조한 후 dry-run 하세요. 원격에만 존재하는 별도 migration은 팀이 검토·정리하기 전 임의로 다시 실행하거나 repair하지 않습니다. 실제 로그인 계정과 API를 사용하는 검증은 격리된 테스트 환경에서 진행합니다.
