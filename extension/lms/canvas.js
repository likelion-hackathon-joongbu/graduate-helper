(() => {
  if (location.origin !== "https://ccanvas.joongbu.ac.kr") return;
  async function getCourses() {
    let next = new URL("/api/v1/courses?enrollment_state=active&enrollment_type=student&include%5B%5D=term&per_page=100", location.origin);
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
        courses.push({ id, name: course.name.slice(0, 200), code: typeof course.course_code === "string" ? course.course_code.slice(0, 200) : "",
          termId: /^\d{1,20}$/.test(termId) ? termId : "unknown",
          termName: typeof course.term?.name === "string" ? course.term.name.slice(0, 200) : "학기 정보 없음" });
      }
      const links = response.headers.get("link") ?? "";
      const found = links.split(",").map(part => part.match(/<([^>]+)>\s*;\s*rel="?next"?/i)).find(Boolean);
      next = found ? new URL(found[1], location.origin) : null;
    }
    return courses;
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "READ_CANVAS_COURSES" || sender.id !== chrome.runtime.id) return;
    getCourses().then(courses => sendResponse({ ok: true, courses }), error => sendResponse({ ok: false, error: error.message || "Canvas에 연결하지 못했습니다." }));
    return true;
  });
})();
