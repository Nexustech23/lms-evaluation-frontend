import axios from "axios";

export const backgroundExportsEnabled = process.env.NEXT_PUBLIC_REPORT_EXPORTS_ENABLED === "true";
const savedExportPath = /^\/api\/reports\/(attainment|result-analysis|data-check|scorecard|backlog-at-risk)\/(pdf|export)$/;

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

export async function downloadReportResponse(path, params = {}, signal) {
  const match = savedExportPath.exec(path);
  if (!backgroundExportsEnabled || !match) {
    return axios.get(path, { params, signal, responseType: "blob", withCredentials: true });
  }
  if (!/^[0-9a-f]{32}$/.test(params.report_id || "")) {
    // Never quietly download a newly calculated report under the saved page's labels.
    throw new Error("Open a completed saved report before exporting");
  }
  const body = { kind: match[1], format: match[2] === "pdf" ? "pdf" : "xlsx",
    report_id: params.report_id, retry: true };
  for (const key of ["programme", "batch"]) if (params[key]) body[key] = params[key];
  if (params.semester) body.semester = Number(params.semester);
  if (body.kind === "backlog-at-risk") {
    for (const key of ["segment", "search", "failed_band", "gpa_band", "course"]) {
      if (params[key]) body[key] = params[key];
    }
  }
  let { data: status } = await axios.post("/api/reports/exports", body,
    { signal, withCredentials: true, timeout: 15000 });
  const exportId = status.export_id;
  if (!/^[0-9a-f]{64}$/.test(exportId || "")) throw new Error("Invalid export response");
  const deadline = Date.now() + 35 * 60 * 1000;
  while (!signal?.aborted) {
    if (status.export_id !== exportId || status.report_id !== body.report_id || status.kind !== body.kind || status.format !== body.format) {
      throw new Error("Export does not match the selected report");
    }
    if (status.state === "failed") throw new Error("Export could not be prepared; retry the download");
    if (status.state === "complete") {
      return axios.get(`/api/reports/exports/${exportId}/download`,
        { signal, responseType: "blob", withCredentials: true, timeout: 120000 });
    }
    if (!["queued", "running"].includes(status.state)) throw new Error("Invalid export state");
    if (Date.now() >= deadline) throw new Error("Export is taking longer than expected");
    await pause(document.visibilityState === "hidden" ? 15000 : 2000, signal);
    ({ data: status } = await axios.get(`/api/reports/exports/${exportId}`,
      { signal, withCredentials: true, timeout: 15000 }));
  }
  throw new DOMException("Aborted", "AbortError");
}
