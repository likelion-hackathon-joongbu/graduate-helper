/** Reproduction of the user-provided school table format, without any identity fields. */
export const providedSchoolMarkdown = `#### 다전공 신청현황

| 구분 | 전공(학과)명 | 신청일 |
| --- | --- | --- |
| 다전공 신청 내용이 없습니다. | | |

#### 졸업관리현황
#### 전공

| 구분 | 이수학점 | 비고 |
| --- | --- | --- |
| 전 공(A)<br>(전공+전기+전선+학기+학공) | 25 | |
| 전 필(B) | 6 | |
| 총 소계(A+B) | 31/73 | 이수학점/최소이수기준 |
| **※ 학부 모집단위 입학자의 동일학부 전공인정여부 확인**<br>**※ 사범계 간 복수전공 : 38학점 + 38학점 + 42학점** | | |

#### 교양 - 21년도 이후 입학자 해당없음(성적정보-졸업예정성적조회-영역별 이수현황 기초교양/핵심교양 확인)
#### [자유교양(교양선택)]

| 조건 | 이수현황 | 이수학점 | 비고 |
| --- | --- | --- | -- |
| 언어와문학 | 언어와문학 | 1학점 | |
| 역사와철학 | 역사와철학 | 2학점 | |
| 사회와공동체 | | 미이수 | |
| 생명과자연 | | 미이수 | |
| 과학과기술 | 과학과기술 | 9학점 | |
| 문화와예술 | | 미이수 | |
| **위 영역(역량) 중 4이수 이상 이수** | | **미이수** | |
| **위 영역(역량) 총이수 학점 12 이상** | **12학점** | **이수** | |
| **자유교양(교선) 총 소계** | **12학점** | | |
| **※ 2016~2020학번 6개이상 주제군 충족**<br>**※ 2021학번 이후 예외사항**<br>**&#xA0; - 간호학과 3개주제군 9학점이상** | | | |

#### [기초교양] 2021입학자부터

| 조건 | 이수현황 | 이수학점 | 비고 |
| --- | --- | --- | -- |
| 말하기와사고 | 말하기와사고 | 2학점 | |
| 글쓰기와독서 | 글쓰기와독서 | 2학점 | |
| 컴퓨팅기반문제해결 | 컴퓨팅기반문제해결 | 2학점 | |
| English for Global Citizens Ⅰ | English for Global Citizens Ⅰ | 1학점 | |
| English for Global Citizens Ⅱ | English for Global Citizens Ⅱ | 1학점 | |
| English for Global Citizens Ⅲ | English for Global Citizens Ⅲ | 2학점 | |
| English for Global Citizens Ⅳ | | 미이수 | |
| **위 과목 중 각 1과목 이상 이수** | | **미이수** | |
| **위 과목 총이수 학점 10 이상** | **10학점** | **이수** | |

#### [핵심교양] 2021입학자부터

| 조건 | 이수현황 | 이수학점 | 비고 |
| --- | --- | --- | -- |
| JB지역사랑프로젝트, JB지역혁신프로젝트 | JB지역사랑프로젝트 | 2학점 | |
| 인성과소통 | 인성과소통 | 2학점 | |
| 자기탐색과성장비전 | 자기탐색과성장비전 | 1학점 | |
| 미래설계와창직 | 미래설계와창직 | 1학점 | |
| **위 과목 중 각 1과목 이상 이수** | | **이수** | |
| **위 과목 총이수 학점 6 이상** | **6학점** | **이수** | |

#### 총 이수현황

| 구분 | 이수학점 | 비고 |
| --- | --- | --- |
| 기초교양 | 10 | |
| 핵심교양 | 6 | |
| 자유교양(교선) | 12 | |
| 교양 총 합계<br>(교필+교선+계기+지교+기교+핵교+자교) | 28 | |
| 졸업총이수학점 | 59/135 | 이수학점/최소이수기준 |
| **※ 과목별 이수현황확인 종합정보-성적정보-성적조회(학기별 검색) 참조** | | |

#### JB-hexa

| 구분 | 이수학점 | 비고 |
| --- | --- | --- |
| JB-hexa | 47/30 | - 이수학점/최소인증기준<br>- 외국인 및 편입생 제외<br>- 2017학년도 이후 입학자부터 적용 |
`;

// Independent HTML rendering of the provided Markdown, approximating a browser table selection.
let inTable = false;
const htmlLines = [];
for (const line of providedSchoolMarkdown.split("\n")) {
  if (line.startsWith("|")) {
    const cells = line.slice(1, -1).split("|").map(cell => cell.trim());
    if (cells.every(cell => /^-+$/.test(cell))) continue;
    if (!inTable) { htmlLines.push("<table><tbody>"); inTable = true; }
    htmlLines.push(`<tr>${cells.map(cell => `<td>${cell.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")}</td>`).join("")}</tr>`);
  } else {
    if (inTable) { htmlLines.push("</tbody></table>"); inTable = false; }
    if (line.startsWith("#### ")) htmlLines.push(`<h4><span>${line.slice(5)}</span></h4>`);
  }
}
if (inTable) htmlLines.push("</tbody></table>");
export const providedSchoolHtml = htmlLines.join("");
