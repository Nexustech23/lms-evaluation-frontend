import axios from "axios";

// Roll out together with REPORT_VIEWS_ENABLED, only after deferred verification.
export const savedViewsEnabled = process.env.NEXT_PUBLIC_REPORT_VIEWS_ENABLED === "true";
const kinds = new Set(["overview", "result-analysis", "data-check", "backlog-at-risk", "board", "scorecard"]);

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

export async function loadReportView(path, params, signal, { onSnapshot, rebuild = false } = {}) {
  const kind = path.split("/").at(-1);
  if (!savedViewsEnabled || !kinds.has(kind)) {
    return (await axios.get(path, { params, signal, withCredentials: true })).data;
  }
  const endpoint = `/api/reports/views/${kind}`;
  if (rebuild) {
    const { programme, batch, semester } = params;
    await axios.post(`${endpoint}/rebuild`, null, {
      params: { programme, batch, semester }, signal, withCredentials: true, timeout: 15000,
    });
  }
  const deadline = Date.now() + 35 * 60 * 1000;
  let lastId;
  while (!signal?.aborted) {
    const { data: envelope } = await axios.get(endpoint, {
      params, signal, withCredentials: true, timeout: 15000,
    });
    if (envelope.data && envelope.report_id !== lastId) {
      lastId = envelope.report_id;
      onSnapshot?.(envelope.data);
    }
    if (envelope.state === "failed") throw new Error("Saved report update failed; retry to rebuild");
    if (envelope.state === "ready") return envelope.data;
    if (Date.now() >= deadline) throw new Error("Report update is taking longer than expected");
    await pause(document.visibilityState === "hidden" ? 15000 : 2000, signal);
  }
  throw new DOMException("Aborted", "AbortError");
}
