chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "GET_CANVAS_COURSES") return;
  let senderUrl;
  try { senderUrl = new URL(sender.url); } catch { sendResponse({ ok: false, error: "요청 화면을 확인할 수 없습니다." }); return; }
  if (sender.id !== chrome.runtime.id || !sender.tab?.id || senderUrl.protocol !== "http:" ||
      !["localhost", "127.0.0.1"].includes(senderUrl.hostname) || senderUrl.port !== "3000" || senderUrl.pathname !== "/courses" ||
      !/^[a-f0-9-]{36}$/.test(message.requestId ?? "")) {
    sendResponse({ ok: false, error: "허용되지 않은 요청입니다." }); return;
  }
  (async () => {
    try {
      const tabs = await chrome.tabs.query({ url: "https://ccanvas.joongbu.ac.kr/*" });
      const tab = tabs.find(item => item.id && item.status === "complete");
      if (!tab) return { ok: false, error: "Canvas 탭을 열고 학교 계정으로 로그인한 뒤 다시 시도해 주세요." };
      const result = await chrome.tabs.sendMessage(tab.id, { type: "READ_CANVAS_COURSES" });
      return result ?? { ok: false, error: "Canvas에서 응답을 받지 못했습니다." };
    } catch {
      return { ok: false, error: "Canvas 탭과 연결하지 못했습니다. Canvas 탭을 새로고침한 뒤 다시 시도해 주세요." };
    }
  })().then(sendResponse);
  return true;
});
