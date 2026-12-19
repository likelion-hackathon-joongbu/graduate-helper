/** Synthetic examples only. No names, student numbers, or real student history. */
export const schoolBlocks = [
  { title: "다전공 신청현황", rows: [["구분", "신청여부"], ["다전공", "없음"]] },
  { title: "전공", rows: [["구분", "이수학점", "기준학점", "비고"], ["전공(A)", "25", "", "각주 999학점"], ["전필(B)", "6", "", ""], ["소계(A+B)", "31 / 73", "", "비고 2026, 100"]] },
  { title: "기초교양 필수과목", rows: [["교과목명", "이수과목명", "이수학점", "기준학점", "이수여부", "비고"],
    ["공통과목", "공통과목", "2", "2", "이수", ""],
    ["English for Global Citizens Ⅳ", "미이수", "0", "2", "미이수", "2026학번 999"],
  ] },
  { title: "핵심교양 필수과목", rows: [["교과목명", "이수과목명", "이수학점", "기준학점", "이수여부"], ["공통과목", "미이수", "0", "1", "미이수"]] },
  { title: "자유교양 주제군", rows: [["주제군", "이수학점", "기준학점", "이수여부", "비고"],
    ["언어와 문학", "2", "", "이수", ""], ["역사와 철학", "2", "", "이수", ""], ["사회와 공동체", "2", "", "이수", ""],
    ["생명과 자연", "0", "", "미이수", ""], ["과학과 기술", "0", "", "미이수", ""], ["문화와 예술", "0", "", "미이수", ""],
    ["이수 주제군 수", "", "4", "", "6개 주제군, 4개 이수"], ["※ 2021학번 12학점", "999", "999", "", ""],
  ] },
  { title: "이수학점", rows: [["구분", "취득학점", "기준학점", "비고"], ["기초교양", "10 / 10", "", ""], ["핵심교양", "6 / 6", "", ""], ["자유교양", "12 / 12", "", ""], ["교양 소계", "28 / 28", "", ""], ["졸업이수학점", "59 / 135", "", ""], ["수강 예정 학점", "6", "", ""]] },
  { title: "JB-hexa", rows: [["구분", "이수학점", "기준값", "비고"], ["JB-hexa", "47 / 30", "", "2017학년도 이후 999"], ["JB-hexa 인정 대기", "8", "", "대기"]] },
];
const escapeHtml = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const schoolHtml = schoolBlocks.map(block => `<h3>${block.title}</h3><table>${block.rows.map((row, index) => `<tr>${row.map(cell => `<${index ? "td" : "th"}>${escapeHtml(cell)}</${index ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>`).join("");
export const schoolMarkdown = schoolBlocks.map(block => `### ${block.title}\n| ${block.rows[0].join(" | ")} |\n| ${block.rows[0].map(() => "---").join(" | ")} |\n${block.rows.slice(1).map(row => `| ${row.join(" | ")} |`).join("\n")}`).join("\n\n");
export const schoolTsv = schoolBlocks.map(block => `${block.title}\n${block.rows.map(row => row.join("\t")).join("\n")}`).join("\n\n");
