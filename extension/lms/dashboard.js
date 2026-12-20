(() => {
  const origin = window.location.origin;
  if (origin !== "https://gradhelper.vercel.app" && !/^http:\/\/(localhost|127\.0\.0\.1):3000$/.test(origin)) return;
  window.addEventListener("message", event => {
    if (window.location.pathname !== "/courses" || event.source !== window || event.origin !== origin || event.data?.source !== "gradhelper-page" ||
        event.data?.type !== "GET_CANVAS_COURSES" || !/^[a-f0-9-]{36}$/.test(event.data?.requestId ?? "")) return;
    const requestId = event.data.requestId;
    chrome.runtime.sendMessage({ type: "GET_CANVAS_COURSES", requestId }, result => {
      const error = chrome.runtime.lastError;
      window.postMessage({ source: "gradhelper-extension", type: "CANVAS_COURSES_RESULT", requestId,
        result: error ? { ok: false, error: "확장 프로그램과 통신하지 못했습니다. 확장 프로그램을 다시 불러오고 페이지를 새로고침해 주세요." } : result }, origin);
    });
  });
})();
