(() => {
  if (location.origin !== "https://ccanvas.joongbu.ac.kr") return;
  function readSyllabus(html) {
    const result = { name: "", code: "", credits: null, category: "", instructor: "", overview: "", meetings: [] };
    if (typeof html !== "string" || !html.trim() || html.length > 1000000) return result;
    try {
      // Keep the raw syllabus in the extension and return only the requested fields.
      const template = document.createElement("template");
      template.innerHTML = html;
      const fields = new Map();
      const labels = new Set(["교과목명", "교과목코드", "학점(시수)", "이수구분", "담당교수명", "수업시간"]);
      for (const row of template.content.querySelectorAll("tr")) {
        const cells = Array.from(row.children).filter(cell => cell.tagName === "TH" || cell.tagName === "TD");
        for (let i = 0; i < cells.length - 1; i++) {
          const label = (cells[i].textContent ?? "").replace(/\s+/g, "");
          if (labels.has(label)) {
            const values = fields.get(label) ?? new Set();
            const value = (cells[i + 1].textContent ?? "").replace(/\s+/g, " ").trim();
            if (value) values.add(value);
            fields.set(label, values);
          }
        }
      }
      function field(label, max) {
        const values = fields.get(label);
        if (!values || values.size !== 1) return "";
        const value = [...values][0];
        return value.length <= max ? value : "";
      }
      result.name = field("교과목명", 200);
      result.code = field("교과목코드", 100);
      result.category = field("이수구분", 100);
      result.instructor = field("담당교수명", 100);
      const credit = field("학점(시수)", 80).match(/^(\d{1,2}(?:\.\d+)?)\s*(?:\(\s*\d+\s*\/\s*\d+\s*\))?$/);
      if (credit) {
        const value = Number(credit[1]);
        if (Number.isFinite(value) && value >= 0 && value <= 30 && Number.isInteger(value * 2)) result.credits = value;
      }
      const heading = Array.from(template.content.querySelectorAll("h1,h2,h3,h4,h5,h6,p,div,td,th,strong,b,span"))
        .find(node => {
          const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
          return /^1\s*[.．)]\s*수업\s*개요\s*및\s*목표$/.test(text) &&
            !Array.from(node.children).some(child => (child.textContent ?? "").replace(/\s+/g, " ").trim() === text);
        });
      if (heading) {
        let cursor = heading;
        while (cursor && cursor !== template.content && !cursor.nextElementSibling) cursor = cursor.parentElement;
        const next = cursor?.nextElementSibling;
        const text = (next?.textContent ?? "").replace(/\s+/g, " ").trim();
        if (text && !/^\d+\s*[.．)]/.test(text) && !/(?:^|\s)2\s*[.．)]\s*교수\s*학습/.test(text)) result.overview = text.slice(0, 3000);
      }
      const value = field("수업시간", 300);
      if (!value) return result;
      const pattern = /([월화수목금토일])(?:요일)?\s*[（(]\s*(\d+(?:\s*[,，]\s*\d+)*)\s*[）)]/g;
      const matches = [...value.matchAll(pattern)];
      if (!matches.length || value.replace(pattern, "").replace(/[\s,，;/·]+/g, "")) return result;
      const byDay = new Map();
      for (const match of matches) {
        const periods = match[2].split(/[,，]/).map(part => Number(part.trim()));
        if (periods.some(period => !Number.isInteger(period) || period < 1 || period > 15)) return result;
        const current = byDay.get(match[1]) ?? new Set();
        for (const period of periods) current.add(period);
        byDay.set(match[1], current);
      }
      result.meetings = [...byDay].map(([day, periods]) => ({ day, start: "", end: "", location: "", periods: [...periods].sort((a, b) => a - b) }));
      return result;
    } catch { return result; }
  }
  async function fillFromSyllabusPage(courses) {
    // Only course IDs from the authenticated student's Canvas response are used.
    const candidates = courses.filter(course => !course.syllabus.name || !course.syllabus.code || course.syllabus.credits === null ||
      !course.syllabus.category || !course.syllabus.instructor || !course.syllabus.overview || !course.meetings.length).slice(0, 100);
    const deadline = Date.now() + 15000;
    let index = 0;
    async function worker() {
      while (index < candidates.length && Date.now() < deadline) {
        const course = candidates[index++];
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), Math.min(4000, Math.max(1, deadline - Date.now())));
        try {
          const url = new URL(`/courses/${course.id}/assignments/syllabus`, location.origin);
          const response = await fetch(url.href, { credentials: "same-origin", headers: { Accept: "text/html" }, redirect: "error", signal: controller.signal });
          if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) continue;
          const length = Number(response.headers.get("content-length") || 0);
          if (length > 1000000) continue;
          const page = await response.text();
          const extra = readSyllabus(page);
          if (course.syllabus.code && extra.code && course.syllabus.code !== extra.code) continue;
          for (const key of ["name", "code", "category", "instructor", "overview"]) {
            if (!course.syllabus[key] && extra[key]) course.syllabus[key] = extra[key];
          }
          if (course.syllabus.credits === null && extra.credits !== null) course.syllabus.credits = extra.credits;
          if (!course.meetings.length && extra.meetings.length) course.meetings = extra.meetings;
        } catch { /* Keep the course and leave unavailable fields for manual review. */ }
        finally { clearTimeout(timeout); }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, () => worker()));
  }
  async function getCourses() {
    let next = new URL("/api/v1/courses?enrollment_state=active&enrollment_type=student&include%5B%5D=term&include%5B%5D=syllabus_body&per_page=100", location.origin);
    const courses = [];
    const visited = new Set();
    while (next) {
      if (next.origin !== location.origin || next.pathname !== "/api/v1/courses" || visited.has(next.href) || visited.size >= 20) {
        throw new Error("과목 목록의 다음 페이지를 확인할 수 없습니다.");
      }
      visited.add(next.href);
      let response;
      try { response = await fetch(next.href, { credentials: "same-origin", headers: { Accept: "application/json" }, redirect: "error" }); }
      catch { throw new Error("Canvas에 연결하지 못했습니다. 학교 LMS 로그인과 네트워크 상태를 확인해 주세요."); }
      if (response.status === 401 || response.status === 403) throw new Error("Canvas 로그인이 필요하거나 만료됐습니다. Canvas에서 직접 로그인한 뒤 다시 시도해 주세요.");
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Canvas가 과목 목록을 반환하지 않았습니다.");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Canvas 과목 응답 형식이 예상과 다릅니다.");
      for (const course of data) {
        const id = String(course?.id ?? "");
        if (!/^\d{1,20}$/.test(id) || typeof course.name !== "string" || !course.name.trim()) continue;
        const termId = String(course.term?.id ?? course.enrollment_term_id ?? "");
        const syllabus = readSyllabus(course.syllabus_body);
        courses.push({ id, name: course.name.slice(0, 200), code: typeof course.course_code === "string" ? course.course_code.slice(0, 200) : "",
          termId: /^\d{1,20}$/.test(termId) ? termId : "unknown",
          termName: typeof course.term?.name === "string" ? course.term.name.slice(0, 200) : "학기 정보 없음",
          termStart: typeof course.term?.start_at === "string" ? course.term.start_at.slice(0, 40) : "",
          termEnd: typeof course.term?.end_at === "string" ? course.term.end_at.slice(0, 40) : "",
          meetings: syllabus.meetings, syllabus: { name: syllabus.name, code: syllabus.code, credits: syllabus.credits,
            category: syllabus.category, instructor: syllabus.instructor, overview: syllabus.overview } });
      }
      const links = response.headers.get("link") ?? "";
      const found = links.split(",").map(part => part.match(/<([^>]+)>\s*;\s*rel="?next"?/i)).find(Boolean);
      next = found ? new URL(found[1], location.origin) : null;
    }
    await fillFromSyllabusPage(courses);
    return courses;
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "READ_CANVAS_COURSES" || sender.id !== chrome.runtime.id) return;
    getCourses().then(courses => sendResponse({ ok: true, courses }), error => sendResponse({ ok: false, error: error.message || "Canvas에 연결하지 못했습니다." }));
    return true;
  });
})();
