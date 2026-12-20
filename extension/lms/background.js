async function requestFromCanvasTab(tabId, attempts) {
  for (let i = 0; i < attempts; i++) {
    try {
      const result = await chrome.tabs.sendMessage(tabId, { type: "READ_CANVAS_COURSES" });
      if (result) return result;
    } catch { /* 탭이 아직 열리는 중이거나 확장 스크립트가 적용되기 전일 수 있습니다. */ }
    if (i + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error("Canvas 탭에 연결할 수 없습니다.");
}

async function readCanvasCourses() {
  const tabs = await chrome.tabs.query({ url: "https://ccanvas.joongbu.ac.kr/*" });
  const existing = tabs.find(item => typeof item.id === "number" && item.status === "complete") ??
    tabs.find(item => typeof item.id === "number");
  if (existing) {
    try { return await requestFromCanvasTab(existing.id, 3); }
    catch { /* 설치 전에 열린 탭에는 스크립트가 없을 수 있어 새 탭에서 다시 시도합니다. */ }
  }

  const helper = await chrome.tabs.create({ url: "https://ccanvas.joongbu.ac.kr/", active: false });
  if (typeof helper.id !== "number") throw new Error("Canvas 탭을 열지 못했습니다.");
  try { return await requestFromCanvasTab(helper.id, 30); }
  finally { try { await chrome.tabs.remove(helper.id); } catch { /* 사용자가 이미 닫았을 수 있습니다. */ } }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "GET_CANVAS_COURSES") return;
  let senderUrl;
  try { senderUrl = new URL(sender.url); } catch { sendResponse({ ok: false, error: "요청 화면을 확인할 수 없습니다." }); return; }
  // The content script checks the current route. sender.url may still be the
  // document's initial URL after Next.js client-side navigation.
  const allowedApp = senderUrl.origin === "https://gradhelper.vercel.app" ||
    (senderUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(senderUrl.hostname) && senderUrl.port === "3000");
  if (sender.id !== chrome.runtime.id || typeof sender.tab?.id !== "number" || sender.frameId !== 0 || !allowedApp ||
      !/^[a-f0-9-]{36}$/.test(message.requestId ?? "")) {
    sendResponse({ ok: false, error: "허용되지 않은 요청입니다." }); return;
  }
  (async () => {
    try {
      return await readCanvasCourses();
    } catch {
      return { ok: false, error: "Canvas 탭과 연결하지 못했습니다. 웨일 확장앱 관리에서 이 확장 프로그램의 Canvas 사이트 접근 권한을 확인하고 다시 시도해 주세요." };
    }
  })().then(sendResponse);
  return true;
});
