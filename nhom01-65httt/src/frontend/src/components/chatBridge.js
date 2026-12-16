// Kênh giao tiếp nhẹ để bất kỳ trang nào cũng có thể mở ChatWidget và hỏi theo ngữ cảnh.
export const ASK_AI_EVENT = "flowsense:ask-ai";

export function askAssistant(prompt) {
  if (typeof window === "undefined" || !prompt) return;
  window.dispatchEvent(new CustomEvent(ASK_AI_EVENT, { detail: { prompt } }));
}
