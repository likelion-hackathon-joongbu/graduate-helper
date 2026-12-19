import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import type { SchoolItem, SchoolSection, SchoolTableDraft } from "../../types/graduation-table";

type HtmlNode = DefaultTreeAdapterMap["node"];
type Table = { section: SchoolSection | null; rows: string[][] };
const clean = (text: string) => text.normalize("NFKC").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const key = (text: string) => clean(text).replace(/[\s()[\]{}·:：_+\/\-]/g, "").toLowerCase();
const identityText = /성명|이름|학번|학적번호|연락처|전화번호|이메일/;
const labelHeader = /^(조건|구분|교과목명|과목명|필수과목|주제군|영역|항목|교양교과목명)$/;

// Decode inline HTML/entities in copied Markdown as inert text, then remove emphasis markers.
function copiedCell(text: string) {
  return clean(textContent(parseFragment(text.replace(/\*\*|__/g, ""))));
}

function sectionTitle(text: string): SchoolSection | null {
  const value = key(text.replace(/^#+\s*/, ""));
  if (value.length > 90) return null;
  if (/해당없음/.test(value)) return null;
  if (/다전공.*(현황|신청)|^다전공$/.test(value)) return "multi";
  if (/hexa|헥사/.test(value)) return "hexa";
  if (/핵심교양|교양.*핵심/.test(value)) return "core";
  if (/기초교양|교양.*기초/.test(value)) return "basic";
  if (/자유교양|주제군/.test(value)) return "topics";
  if (/^(전공|전공이수|전공이수현황|전공학점|전공학점현황)$/.test(value)) return "major";
  if (/^(교양|이수학점|교양이수현황|교양학점|교양학점현황|총이수학점|총이수현황)$/.test(value)) return "general";
  return null;
}

function children(node: HtmlNode): HtmlNode[] { return "childNodes" in node ? node.childNodes : []; }
function tag(node: HtmlNode) { return "tagName" in node ? node.tagName : ""; }
function textContent(node: HtmlNode): string {
  if (["script", "style", "noscript", "template", "iframe", "object"].includes(tag(node))) return "";
  if ("value" in node) return node.value;
  if (tag(node) === "br") return " ";
  return children(node).map(textContent).join("");
}
function descendants(node: HtmlNode, name: string): HtmlNode[] {
  return children(node).flatMap(child => tag(child) === name ? [child] : descendants(child, name));
}

function htmlTables(html: string): Table[] {
  const root = parseFragment(html);
  const tables: Table[] = [];
  let section: SchoolSection | null = null;
  function visit(node: HtmlNode) {
    if (["script", "style", "template", "noscript", "iframe", "object"].includes(tag(node))) return;
    if (tag(node) === "table" && !descendants(node, "table").length) {
      const caption = descendants(node, "caption")[0];
      section = (caption && sectionTitle(textContent(caption))) || section;
      const grid: string[][] = [];
      descendants(node, "tr").slice(0, 500).forEach((tr, rowIndex) => {
        grid[rowIndex] ??= [];
        let column = 0;
        for (const cell of children(tr).filter(child => ["th", "td"].includes(tag(child)))) {
          while (grid[rowIndex][column] !== undefined && column < 24) column++;
          if (column >= 24) break;
          const attrs = "attrs" in cell ? cell.attrs : [];
          const span = (name: string, limit: number) => Math.max(1, Math.min(limit, Number(attrs.find(attr => attr.name === name)?.value) || 1));
          const content = clean(textContent(cell));
          for (let down = 0; down < span("rowspan", 100); down++) {
            grid[rowIndex + down] ??= [];
            for (let across = 0; across < span("colspan", 24) && column + across < 24; across++) grid[rowIndex + down][column + across] = content;
          }
          column += span("colspan", 24);
        }
      });
      tables.push({ section, rows: grid.map(row => Array.from(row, value => value ?? "")) });
      return;
    }
    if (!descendants(node, "table").length) {
      const title = sectionTitle(clean(textContent(node)));
      if (/^h[1-6]$/.test(tag(node)) || title) { section = title; return; }
    }
    for (const child of children(node)) visit(child);
  }
  visit(root);
  return tables;
}

function textTables(text: string): { tables: Table[]; format: SchoolTableDraft["format"] } {
  const tables: Table[] = [];
  let section: SchoolSection | null = null;
  let rows: string[][] = [];
  let format: SchoolTableDraft["format"] = "unsupported";
  const flush = () => { if (rows.length) tables.push({ section, rows }); rows = []; };
  for (const line of text.split(/\r?\n/).slice(0, 2500)) {
    const trimmed = line.trim();
    if (line.includes("\t")) {
      format = "tsv";
      rows.push(line.split("\t").map(copiedCell).slice(0, 24));
    } else if (trimmed.includes("|")) {
      if (format === "unsupported") format = "markdown";
      const cells = trimmed.replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map(value => copiedCell(value.replace(/\\\|/g, "|")));
      if (!cells.every(value => /^:?-{2,}:?$/.test(value))) rows.push(cells.slice(0, 24));
    } else {
      flush();
      const nextSection = sectionTitle(copiedCell(trimmed));
      if (nextSection || /^#+\s/.test(trimmed)) section = nextSection;
      // The multi-major empty-state text is part of its table, even when copied without tabs.
      if ((section === "multi" && /신청.*없|신청내역.*없|미신청/.test(key(trimmed))) || /다전공신청.*없/.test(key(trimmed))) rows.push([trimmed]);
    }
  }
  flush();
  return { tables, format };
}

function numberValue(text: string): number | null {
  const value = clean(text).replace(/,/g, "");
  return /^(\d+(?:\.\d+)?)\s*(학점|점|개|과목|주제군)?$/.test(value) ? Number(value.match(/^\d+(?:\.\d+)?/)![0]) : null;
}
function ratioValue(text: string): [number, number] | null {
  const match = clean(text).replace(/,/g, "").match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*(학점|점|개|과목|주제군)?$/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}
function stateValue(text: string): SchoolItem["state"] {
  const value = key(text);
  if (/^(미이수|미충족|미인정|부족|불합격|미완료|n|x)$/.test(value)) return "short";
  if (/^(이수|이수완료|충족|완료|인정|인정완료|합격|면제|y|o|○)$/.test(value)) return "met";
  return "unknown";
}

const scalarLabels: Record<string, { section: SchoolSection; label: string; kind: SchoolItem["kind"]; unit: SchoolItem["unit"] }> = {
  "major-a": { section: "major", label: "전공(전공+전기+전선+학기+학공)", kind: "credits", unit: "학점" },
  "major-b": { section: "major", label: "전공필수", kind: "credits", unit: "학점" },
  "major-total": { section: "major", label: "전공 소계", kind: "credits", unit: "학점" },
  total: { section: "general", label: "졸업 총학점", kind: "credits", unit: "학점" },
  "general-basic": { section: "basic", label: "기초교양 학점", kind: "credits", unit: "학점" },
  "general-core": { section: "core", label: "핵심교양 학점", kind: "credits", unit: "학점" },
  "general-elective": { section: "topics", label: "자유교양 학점", kind: "credits", unit: "학점" },
  "general-total": { section: "general", label: "교양 소계", kind: "credits", unit: "학점" },
  topics: { section: "topics", label: "자유교양 이수 주제군", kind: "topic_count", unit: "주제군" },
  hexa: { section: "hexa", label: "JB-HEXA", kind: "hexa", unit: "점" },
};
const topicNames = ["언어와 문학", "역사와 철학", "사회와 공동체", "생명과 자연", "과학과 기술", "문화와 예술"];
export function schoolItemState(item: SchoolItem) {
  if (item.issue) return "unknown";
  if (item.acquired !== null && item.required !== null) return item.acquired >= item.required ? "met" : "short";
  return item.state;
}

function scalarId(label: string, section: SchoolSection | null): string | null {
  const value = key(label);
  if (/^(졸업총학점|졸업총이수학점|졸업이수학점|졸업최소이수학점|졸업학점|총취득학점|총이수학점|총학점)$/.test(value)) return "total";
  if (/^(수강예정학점|수강중학점|예정학점)$/.test(value)) return "total";
  if (/^(기초교양)(학점|이수학점)?$/.test(value)) return "general-basic";
  if (/^(핵심교양)(학점|이수학점)?$/.test(value)) return "general-core";
  if (/^자유교양(학점|이수학점|선택|교선)?$/.test(value)) return "general-elective";
  if (/^(주제군수|이수주제군|이수주제군수|주제군이수|주제군소계)$/.test(value)) return "topics";
  if (section === "major") {
    if (/^(전공a|전공학점a|전공기초전공선택전공필수|전공기초전공선택전공공통)$/.test(value) || /^전공a/.test(value)) return "major-a";
    if (/^(전필b|전공필수b|전필|전공필수)$/.test(value)) return "major-b";
    if (/^(소계|소계ab|총소계ab|전공소계|전공합계)$/.test(value)) return "major-total";
  }
  if ((section === "general" && /^(소계|교양소계|교양합계|교양이수학점)$/.test(value)) || /^교양(총)?(소계|합계)/.test(value)) return "general-total";
  if (section === "basic" && /^(기초교양소계|학점소계|소계|합계)$/.test(value)) return "general-basic";
  if (section === "core" && /^(핵심교양소계|학점소계|소계|합계)$/.test(value)) return "general-core";
  if (/^자유교양(교선)?총소계$/.test(value) || section === "topics" && /^(자유교양소계|소계학점|학점소계|이수학점|소계|합계)$/.test(value)) return "general-elective";
  if (/^(jbhexa|hexa|헥사)$/.test(value) || section === "hexa" && /^(인정점수|이수점수|인정완료)$/.test(value)) return "hexa";
  return null;
}

function courseSection(label: string): SchoolSection | null {
  const value = key(label);
  if (/^englishforglobalcitizens?[iv1-4]+$/.test(value) || ["말하기와사고", "글쓰기와독서", "컴퓨팅기반문제해결"].includes(value)) return "basic";
  if (["인성과소통", "자기탐색과성장비전", "미래설계와창직"].includes(value) || /jb지역(사랑|혁신)프로젝트/.test(value)) return "core";
  return null;
}

function inferSection(rows: string[][]): SchoolSection | null {
  const sections = new Set<SchoolSection>();
  for (const row of rows) {
    const value = key(row[0] ?? "");
    if (/^전공a|^전필b|^총소계ab/.test(value)) sections.add("major");
    else if (topicNames.some(name => key(name) === value) || /^위영역|^자유교양/.test(value)) sections.add("topics");
    else if (/^졸업(총)?이수학점|^교양총합계/.test(value)) sections.add("general");
    else if (/^jbhexa$/.test(value)) sections.add("hexa");
    else { const section = courseSection(value); if (section) sections.add(section); }
  }
  return sections.size === 1 ? [...sections][0] : null;
}

/** Thresholds are read only from condition cells, never from remarks or footnotes. */
function summaryCondition(label: string, section: SchoolSection | null) {
  const value = key(label);
  const credits = value.match(/^위(?:과목|영역역량|영역|역량)총이수학점(\d+(?:\.\d+)?)이상$/);
  if (credits && ["basic", "core", "topics"].includes(section ?? "")) return { id: section === "basic" ? "general-basic" : section === "core" ? "general-core" : "general-elective", target: Number(credits[1]) };
  const topics = value.match(/^위(?:영역역량|영역|역량)중(\d+)(?:개|이수)?이상이수$/);
  if (topics && section === "topics") return { id: "topics", target: Number(topics[1]) };
  if (/^위과목중각1과목이상이수$/.test(value) && (section === "basic" || section === "core")) return { id: `${section}-courses`, target: null };
  return null;
}

export function parseSchoolTable(input: { html?: string; text?: string }): SchoolTableDraft {
  if ((input.html?.length ?? 0) + (input.text?.length ?? 0) > 300000) throw new Error("표가 너무 큽니다. 졸업관리현황 표 부분만 복사해주세요.");
  const html = input.html || (/<table\b/i.test(input.text ?? "") ? input.text : "");
  const tables = html ? htmlTables(html) : [];
  // Browsers also attach HTML to code-block selections. Prefer actual HTML tables,
  // then parse the clipboard text when its HTML contains only wrappers such as <pre>.
  const fallbackText = input.text || (html ? textContent(parseFragment(html)) : "");
  const parsed = tables.length ? { tables, format: "html" as const } : textTables(fallbackText);
  const items = new Map<string, SchoolItem>();
  let multiMajor: SchoolTableDraft["multiMajor"] = "unknown";
  let multiConflict = false;
  let unsupported = parsed.format === "unsupported" || !parsed.tables.length;
  function setMulti(next: "none" | "applied") {
    if (multiConflict) return;
    if (multiMajor !== "unknown" && multiMajor !== next) { multiMajor = "unknown"; multiConflict = true; }
    else multiMajor = next;
  }
  function add(item: SchoolItem) {
    const existing = items.get(item.id);
    if (!existing) { items.set(item.id, item); return; }
    if (existing.issue === "conflict") return;
    const acquiredConflict = existing.acquired !== null && item.acquired !== null && existing.acquired !== item.acquired;
    const requiredConflict = existing.required !== null && item.required !== null && existing.required !== item.required;
    const stateConflict = existing.state !== "unknown" && item.state !== "unknown" && existing.state !== item.state;
    if (acquiredConflict || requiredConflict || stateConflict || existing.basis !== item.basis) {
      items.set(item.id, { ...existing, acquired: null, required: null, state: "unknown", issue: "conflict" });
      return;
    }
    const acquired = existing.acquired ?? item.acquired;
    const required = existing.required ?? item.required;
    const state = acquired !== null && required !== null ? acquired >= required ? "met" : "short" : existing.state !== "unknown" ? existing.state : item.state;
    items.set(item.id, { ...existing, acquired, required, state, issue: acquired === null && state === "unknown" ? "missing" : null });
  }

  for (const table of parsed.tables) {
    let section = table.section ?? inferSection(table.rows);
    let header: string[] = [];
    for (const cells of table.rows) {
      const nonEmpty = [...new Set(cells.filter(Boolean))];
      if (!nonEmpty.length) continue;
      if (nonEmpty.some(value => /다전공신청.*없/.test(key(value))) || section === "multi" && nonEmpty.some(value => /신청.*없|미신청/.test(key(value)))) { setMulti("none"); continue; }
      if (nonEmpty.length === 1 && sectionTitle(nonEmpty[0])) { section = sectionTitle(nonEmpty[0]); continue; }
      if (/^(※|\*|주[:：]|참고|주의|단[,，])/.test(nonEmpty[0]) || identityText.test(nonEmpty[0])) continue;
      const normalized = cells.map(key);
      const labelIndex = normalized.findIndex(value => labelHeader.test(value));
      if (labelIndex >= 0 && normalized.some(value => /^(취득|이수|학점|기준|상태|신청|비고|최소|필요)/.test(value))) { header = normalized; continue; }
      if (!header.length) {
        // A cropped ratio row still carries its own acquisition/threshold structure.
        if (scalarId(cells[0] ?? "", section) && (ratioValue(cells[1] ?? "") || numberValue(cells[1] ?? "") !== null)) header = ["구분", "이수학점", "비고"];
        else if (courseSection(cells[0] ?? "") || topicNames.some(name => key(name) === key(cells[0] ?? ""))) {
          header = cells.length >= 3 ? ["조건", "이수현황", "이수학점", "비고"] : ["조건", "이수학점"];
        }
        else { unsupported = true; continue; }
      }
      const indexOf = (pattern: RegExp) => header.findIndex(value => pattern.test(value));
      const labelColumn = indexOf(labelHeader);
      const label = clean(cells[labelColumn] ?? "");
      if (!label || label.length > 120 || identityText.test(label)) continue;
      const currentColumn = indexOf(/^(취득(학점|점수)?|이수(학점|점수|값)?|인정(학점|점수)?|현재(학점|점수)?|학점|이수학점최소(인증|이수)기준|취득기준|취득학점기준학점|이수학점기준학점)$/);
      const targetColumn = indexOf(/^(기준(학점|점수|값)?|최소(이수)?(학점|점수|기준)?|요구학점|필요(학점|점수)?|졸업기준)$/);
      const statusColumn = indexOf(/^(상태|이수여부|이수상태|인정상태|충족여부|신청여부)$/);
      const nameColumn = indexOf(/^(이수과목명|이수과목|이수명|이수현황)$/);
      const statusText = cells[statusColumn] ?? "";
      const acquiredText = cells[currentColumn] ?? "";
      const completedName = cells[nameColumn] ?? "";
      if (section === "multi") {
        if (/^(없음|미신청|신청안함)$/.test(key(statusText))) setMulti("none");
        else if (/^(신청|신청완료|승인|이수중)$/.test(key(statusText)) || /복수전공|부전공|연계전공|융합전공/.test(label)) setMulti("applied");
        continue;
      }
      if (!section) section = courseSection(label) ?? inferSection([cells]);
      const condition = summaryCondition(label, section);
      const ratio = ratioValue(acquiredText);
      const acquired = ratio?.[0] ?? numberValue(acquiredText) ?? (condition || /총소계/.test(key(label)) ? numberValue(completedName) : null);
      const separateTarget = numberValue(cells[targetColumn] ?? "");
      const required = ratio?.[1] ?? separateTarget ?? condition?.target ?? null;
      const basisText = key(statusText + label + completedName);
      const basis = /대기/.test(basisText) ? "pending" : /예정|수강중/.test(basisText) ? "planned" : "confirmed";
      let state = stateValue(statusText);
      if (state === "unknown") state = stateValue(completedName) !== "unknown" ? stateValue(completedName) : stateValue(acquiredText);
      if (state === "unknown" && completedName && key(completedName) === key(label)) state = "met";
      if (state === "unknown" && completedName && numberValue(completedName) === null &&
        !/^(없음|해당없음|확인필요|미표시|-|대기|예정|수강예정|수강중)$/.test(key(completedName)) && ["basic", "core", "topics"].includes(section ?? "")) state = "met";
      if (state === "unknown" && section === "topics" && acquired !== null && acquired > 0 && topicNames.some(name => key(name) === key(label))) state = "met";
      const numericState = acquired !== null && required !== null ? acquired >= required ? "met" : "short" : "unknown";
      const conflict = (ratio && separateTarget !== null && ratio[1] !== separateTarget) || (state !== "unknown" && numericState !== "unknown" && state !== numericState);
      if (state === "unknown") state = numericState;
      let id = condition?.id ?? scalarId(label, section);
      if (!id && section === "hexa" && /대기|예정/.test(label)) id = "hexa";
      if (id) {
        if (id === "basic-courses" || id === "core-courses") {
          add({ id, section: section!, label: `${section === "basic" ? "기초" : "핵심"}교양 필수과목 이수`, kind: "check", unit: "건", acquired: null, required: null, state, basis, issue: state === "unknown" ? "missing" : null });
          continue;
        }
        const definition = scalarLabels[id];
        add({ ...definition, id: basis === "confirmed" ? id : `${id}-${basis}`, acquired, required, state, basis, issue: conflict ? "conflict" : acquired === null && state === "unknown" ? "missing" : null });
      } else if (section === "basic" || section === "core") {
        if (/^제\d|소계|학점이상|주제군|기준/.test(key(label))) continue;
        add({ id: `${section}-course:${key(label)}`, section, kind: "course", label, acquired, required, unit: "학점", state, basis, issue: conflict ? "conflict" : state === "unknown" ? "missing" : null });
      } else if (section === "topics" && topicNames.some(name => key(name) === key(label))) {
        add({ id: `topic:${key(label)}`, section, kind: "topic", label: topicNames.find(name => key(name) === key(label))!, acquired, required, unit: "학점", state, basis, issue: state === "unknown" ? "missing" : null });
      } else if (!section && /^(조건|교과목명|과목명|필수과목)$/.test(header[labelColumn])) {
        add({ id: `unknown-course:${key(label)}`, section: "unknown", kind: "course", label, acquired, required, unit: "학점", state, basis, issue: "unsupported" });
        unsupported = true;
      } else { unsupported = true; }
    }
  }
  return { format: parsed.format, multiMajor, items: reconcileTopicItems(completeSchoolItems([...items.values()])), unsupported };
}

export function completeSchoolItems(input: SchoolItem[]): SchoolItem[] {
  const items = new Map(input.map(item => [item.id, item]));
  for (const [id, definition] of Object.entries(scalarLabels)) {
    if (!items.has(id)) items.set(id, { ...definition, id, acquired: null, required: null, state: "unknown", basis: "confirmed", issue: "missing" });
  }
  for (const section of ["basic", "core"] as const) {
    const hasCourses = [...items.values()].some(item => item.section === section && item.kind === "course");
    if (hasCourses && items.get(`${section}-courses`)?.issue === "missing") items.delete(`${section}-courses`);
    if (!hasCourses && !items.has(`${section}-courses`)) items.set(`${section}-courses`, { id: `${section}-courses`, section, kind: "check", label: `${section === "basic" ? "기초" : "핵심"}교양 필수과목 목록`, acquired: null, required: null, unit: "건", state: "unknown", basis: "confirmed", issue: "missing" });
  }
  for (const [id, label] of [["certification", "졸업자격인증"], ["thesis", "졸업논문·대체"]]) {
    if (!items.has(id)) items.set(id, { id, label, section: "major", kind: "check", acquired: null, required: null, unit: "건", state: "unknown", basis: "confirmed", issue: "missing" });
  }
  return [...items.values()];
}

/** Individual topic states constrain the count even after the preview is edited. */
export function reconcileTopicItems(items: SchoolItem[]): SchoolItem[] {
  const topics = items.filter(item => item.kind === "topic" && item.basis === "confirmed");
  if (!topics.length || topics.some(item => schoolItemState(item) === "unknown")) return items;
  const count = topics.filter(item => schoolItemState(item) === "met").length;
  return items.map(item => {
    if (item.id !== "topics" || item.issue === "conflict") return item;
    if (item.acquired === null) return { ...item, acquired: count, issue: item.required === null ? "missing" : null, state: item.required === null ? "unknown" : count >= item.required ? "met" : "short" };
    return item.acquired === count ? item : { ...item, acquired: null, state: "unknown", issue: "conflict" };
  });
}
