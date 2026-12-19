import { test } from "node:test";
import assert from "node:assert/strict";
import { providedSchoolMarkdown } from "./provided-school-table.fixture.mjs";
import { parseSchoolTable } from "./table-parser.ts";
import { normalizeSchoolSnapshot } from "./school-snapshot.ts";
import { loadSchoolSnapshotForUser, maxSchoolSnapshotBytes, saveSchoolSnapshotForUser, validateSchoolSnapshotInput } from "./persistence-core.ts";

const makeSnapshot = (overrides = {}) => normalizeSchoolSnapshot({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19", ...overrides });
const replace = (snapshot, expectedRevision = null) => ({ operation: "replace_school", snapshot, expectedRevision });
const personal = (patch, expectedRevision) => ({ operation: "update_personal", patch, expectedRevision });
function repository() {
  const rows = new Map(); const calls = [];
  return { rows, calls,
    async findByUserId(userId) { return { row: structuredClone(rows.get(userId) ?? null), error: null }; },
    async saveForUser(userId, snapshot, expectedRevision, operation) {
      calls.push({userId, expectedRevision, operation});
      const row = rows.get(userId);
      if ((row?.revision ?? null) !== expectedRevision) return { error: null, conflict: true };
      const { personalRequirements, ...school } = snapshot;
      rows.set(userId, {
        snapshot: operation === "replace_school" ? school : row.snapshot,
        personalRequirements: personalRequirements ?? {certification:null, thesis:"unknown"},
        revision: (expectedRevision ?? 0) + 1,
      });
      return { error: null, conflict: false };
    }
  };
}
const save = (r, request, user = "a") => saveSchoolSnapshotForUser(user, request, r);

test("서버 검증: 원문/식별자 제거 및 숫자·날짜·분류·개인입력·크기 검증", () => {
  const s = makeSnapshot();
  const result = validateSchoolSnapshotInput({...s, raw:"private",user_id:"b"});
  assert.equal(result.ok,true); assert.equal('raw' in result.snapshot,false); assert.equal('user_id' in result.snapshot,false);
  for (const invalid of [ {...s,raw:'x'.repeat(maxSchoolSnapshotBytes)}, {...s,observedOn:'2026-02-31'},
    {...s,items:[s.items[0],s.items[0]]}, {...s,items:[{...s.items[0],acquired:-1}]},
    {...s,items:[{...s.items[0],section:'admin'}]}, {...s,personalRequirements:{certification:'invalid',thesis:'met'}}]) {
    assert.equal(validateSchoolSnapshotInput(invalid).ok,false);
  }
});
test("조회 결과는 화면에서 읽은 revision을 포함하고 계정 키를 분리", async () => {
  const r=repository(); await save(r, replace({...makeSnapshot(),user_id:'b'}));
  assert.equal((await loadSchoolSnapshotForUser('a',r)).revision,1);
  assert.deepEqual(await loadSchoolSnapshotForUser('b',r),{ok:true,snapshot:null,revision:null});
  await save(r,replace(makeSnapshot({observedOn:'2026-12-18'})), 'b');
  assert.equal((await loadSchoolSnapshotForUser('a',r)).snapshot.observedOn,'2026-12-19');
});
test("revision 누락·문자열·음수·0·범위 초과와 작업 구분 없는 요청 거부", async () => {
  const r=repository();
  for (const request of [makeSnapshot(),replace(makeSnapshot(),0),replace(makeSnapshot(),-1),replace(makeSnapshot(),'1'),
    replace(makeSnapshot(),2147483647), {operation:'replace_school',snapshot:makeSnapshot()}, personal({thesis:'met'},null)]) {
    assert.equal((await save(r,request)).ok,false);
  }
  assert.equal(r.rows.size,0);
});
test("첫 탭 자격증 저장 후 이전 탭의 논문 저장은 순차 실행이어도 충돌", async () => {
  const r=repository(); await save(r,replace(makeSnapshot()));
  const tabA=await loadSchoolSnapshotForUser('a',r); const tabB=await loadSchoolSnapshotForUser('a',r);
  assert.equal((await save(r,personal({certification:'CCNA'},tabA.revision))).ok,true);
  const late=await save(r,personal({thesis:'met'},tabB.revision));
  assert.equal(late.reason,'conflict'); assert.equal(late.latest.revision,2);
  assert.deepEqual(late.latest.snapshot.personalRequirements,{certification:'CCNA',thesis:'unknown'});
  assert.deepEqual(r.rows.get('a').personalRequirements,{certification:'CCNA',thesis:'unknown'});
  const retry=await save(r,personal({thesis:'met'},late.latest.revision));
  assert.equal(retry.ok,true); assert.deepEqual(retry.snapshot.personalRequirements,{certification:'CCNA',thesis:'met'});
});
test("자격증·논문 작업은 각 필드만 바꾸고 학교 현황을 유지", async () => {
  const r=repository(); await save(r,replace(makeSnapshot())); const school=structuredClone(r.rows.get('a').snapshot);
  await save(r,personal({thesis:'met'},1)); await save(r,personal({certification:'CCNA'},2));
  assert.deepEqual(r.rows.get('a').personalRequirements,{certification:'CCNA',thesis:'met'});
  assert.deepEqual(r.rows.get('a').snapshot,school);
  await save(r,personal({certification:null},3));
  assert.deepEqual(r.rows.get('a').personalRequirements,{certification:null,thesis:'met'});
});
test("학교 표 교체는 전달된 개인값을 무시하고 저장된 자격증·논문 유지", async () => {
  const r=repository(); await save(r,replace(makeSnapshot()));
  await save(r,personal({certification:'CCNA'},1)); await save(r,personal({thesis:'met'},2));
  const next=makeSnapshot({observedOn:'2026-12-18',personalRequirements:{certification:'none',thesis:'short'}});
  const result=await save(r,replace(next,3));
  assert.equal(result.ok,true); assert.equal(result.revision,4);
  assert.deepEqual(result.snapshot.personalRequirements,{certification:'CCNA',thesis:'met'});
  assert.equal(result.snapshot.observedOn,'2026-12-18');
});
test("오래된 학교 표 교체 요청도 최신 개인 입력을 덮어쓰지 않음", async () => {
  const r=repository(); await save(r,replace(makeSnapshot())); await save(r,personal({certification:'CCNA'},1));
  assert.equal((await save(r,replace(makeSnapshot({observedOn:'2026-12-18'}),1))).reason,'conflict');
  assert.equal(r.rows.get('a').personalRequirements.certification,'CCNA');
});
for (const initial of [true,false]) test(`동시 ${initial?'최초 INSERT':'UPDATE'}는 한 요청만 성공`,async()=>{
  const r=repository(); if(!initial) await save(r,replace(makeSnapshot()));
  const original=r.findByUserId.bind(r); let reads=0; let release;
  const gate=new Promise(resolve=>{release=resolve;});
  r.findByUserId=async user=>{const result=await original(user); if(++reads<=2){if(reads===2)release();await gate;}return result;};
  const results=await Promise.all([save(r,replace(makeSnapshot(),initial?null:1)),save(r,replace(makeSnapshot({observedOn:'2026-12-18'}),initial?null:1))]);
  assert.equal(results.filter(x=>x.ok).length,1); assert.equal(results.find(x=>!x.ok).reason,'conflict');
  assert.equal(r.rows.get('a').revision,initial?1:2);
});
test("유효 revision으로 최신 row를 읽어도 UPDATE 전 경쟁은 CAS로 거부",async()=>{
  const r=repository(); await save(r,replace(makeSnapshot())); const original=r.saveForUser.bind(r);
  r.saveForUser=async (...args)=>{r.rows.get('a').revision=2;return original(...args);};
  assert.equal((await save(r,personal({thesis:'met'},1))).reason,'conflict');
});
test("빈 개인 patch/두 필드/알 수 없는 필드/유효하지 않은 값은 저장하지 않음",async()=>{
  const r=repository(); await save(r,replace(makeSnapshot()));
  for(const patch of [{},{certification:'CCNA',thesis:'met'},{role:'admin'},{thesis:'invalid'},{certification:'invalid'}]) assert.equal((await save(r,personal(patch,1))).ok,false);
  assert.equal(r.rows.get('a').revision,1);
});
test("DB 오류는 기존 데이터 보존, 깨진 row나 조회 실패에 쓰기 금지",async()=>{
  const r=repository();await save(r,replace(makeSnapshot()));const old=structuredClone(r.rows.get('a'));
  r.saveForUser=async()=>({error:new Error('offline'),conflict:false});
  assert.equal((await save(r,personal({thesis:'met'},1))).reason,'error');assert.deepEqual(r.rows.get('a'),old);
  r.findByUserId=async()=>({row:null,error:new Error('offline')});assert.equal((await save(r,replace(makeSnapshot()))).ok,false);
  r.findByUserId=async()=>({row:{snapshot:{},personalRequirements:{},revision:1},error:null});
  assert.equal((await loadSchoolSnapshotForUser('a',r)).ok,false);
});
