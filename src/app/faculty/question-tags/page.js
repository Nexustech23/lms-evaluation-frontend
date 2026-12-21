"use client";
import { useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import Navbar from "@/components/ui/Navbar";
import { AuthContext } from "@/app/AuthContext";
import { BLOOM, DIFFICULTY, statusLabel, filterPapers, editable, payload, changed, progress } from "./tagsUi";

const detail = e => (typeof e?.response?.data?.detail === "string" ? e.response.data.detail : "Something went wrong. Check the connection and try again.");
const badge = p => p.tagged_by === "faculty" ? "bg-green-100 text-green-800" : p.tagged_by === "demo_fill" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600";

export default function TagQuestions() {
  const { user } = useContext(AuthContext);
  const [papers, setPapers] = useState(null);
  const [listError, setListError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [current, setCurrent] = useState(null);
  const [rows, setRows] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadList = () => axios.get("/api/question-tags", { withCredentials: true })
    .then(r => { setPapers(r.data.papers); setListError(""); })
    .catch(e => setListError(detail(e)));
  useEffect(() => { loadList(); }, []);

  const dirty = current && changed(rows, saved);
  useEffect(() => {
    const warn = e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function show(data) {
    const next = editable(data.questions);
    setCurrent(data); setRows(next); setSaved(next);
  }
  async function open(id) {
    if (dirty && !window.confirm("You have unsaved tags. Discard them?")) return;
    setLoading(true);
    try { show((await axios.get(`/api/question-tags/${id}`, { withCredentials: true })).data); }
    catch (e) { toast.error(detail(e)); }
    finally { setLoading(false); }
  }
  async function save() {
    setSaving(true);
    try {
      const r = await axios.put(`/api/question-tags/${current.paper.id}`, { version: current.paper.version, questions: payload(rows) }, { withCredentials: true });
      show(r.data); toast.success("Tags saved. They now show in the Question Paper Quality report.");
      setPapers(list => list?.map(p => p.id === r.data.paper.id ? { ...p, tagged_by: "faculty" } : p));
    } catch (e) { toast.error(detail(e)); }
    finally { setSaving(false); }
  }
  const set = (i, key, value) => setRows(list => list.map((r, k) => k === i ? { ...r, [key]: value } : r));
  const fillDifficulty = () => setRows(list => list.map(r => r.bloom_level && !r.difficulty ? { ...r, difficulty: r.bloom_level <= 2 ? "easy" : r.bloom_level <= 4 ? "medium" : "hard" } : r));

  if (user && user.role !== 3) return <div className="p-8">This page is for faculty.</div>;
  const visible = papers ? filterPapers(papers, search, status) : [];
  const done = progress(rows);
  const input = "w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-300";

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title="Tag Questions" />
      <div className="px-4 md:px-6 pb-8 flex flex-col lg:flex-row gap-4">
        <section className="bg-white rounded-xl p-4 lg:w-80 shrink-0 self-start w-full">
          <h2 className="font-semibold text-gray-900">Your papers</h2>
          <p className="text-xs text-gray-500 mt-1">Pick a paper, then set each question&apos;s Bloom level and difficulty. Tags appear in the Question Paper Quality report.</p>
          <input className={`${input} mt-3`} placeholder="Search paper or course" aria-label="Search papers" value={search} onChange={e => setSearch(e.target.value)} />
          <select className={`${input} mt-2`} aria-label="Filter papers" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">All papers</option><option value="untagged">Not tagged by me</option><option value="tagged">Tagged by me</option>
          </select>
          {listError && <p role="alert" className="text-sm text-red-600 mt-3">{listError} <button className="underline" onClick={loadList}>Retry</button></p>}
          {!papers && !listError && <p className="text-sm text-gray-500 mt-3">Loading papers…</p>}
          {papers && !visible.length && <p className="text-sm text-gray-500 mt-3">{papers.length ? "No papers match." : "You have no question papers yet."}</p>}
          <ul className="mt-3 space-y-2 max-h-[60vh] overflow-y-auto">
            {visible.map(p => (
              <li key={p.id}>
                <button onClick={() => open(p.id)} className={`w-full text-left rounded-lg border px-3 py-2 hover:bg-orange-50 ${current?.paper.id === p.id ? "border-orange-400 bg-orange-50" : "border-gray-200"}`}>
                  <span className="block text-sm font-medium text-gray-900">{p.name}</span>
                  <span className="block text-xs text-gray-500">{p.course}{p.semester ? ` · Sem ${p.semester}` : ""} · {p.kind === "exam" ? "Uploaded exam" : "Generated paper"}</span>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs ${badge(p)}`}>{statusLabel(p)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-xl p-4 flex-1 min-w-0">
          {loading ? <p className="text-sm text-gray-500">Loading questions…</p> : !current ? (
            <div className="text-center py-16 text-gray-500"><p className="font-medium text-gray-700">Choose a paper on the left</p><p className="text-sm mt-1">Its questions will appear here for tagging.</p></div>
          ) : <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-900">{current.paper.name}</h2>
                <p className="text-sm text-gray-500">{current.paper.course} · {done.done} of {done.total} questions have Bloom level and difficulty</p>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-2 border rounded-lg text-sm hover:bg-gray-50" onClick={fillDifficulty} title="For questions with a Bloom level but no difficulty">Suggest difficulty from Bloom</button>
                <button className="px-4 py-2 rounded-lg text-sm text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50" disabled={!dirty || saving} onClick={save}>{saving ? "Saving…" : "Save tags"}</button>
              </div>
            </div>
            {current.paper.tagged_by === "demo_fill" && <p className="mt-3 text-sm rounded-lg bg-amber-50 text-amber-800 px-3 py-2">These tags were filled automatically from the question wording. Saving replaces them with your tags.</p>}
            {!!current.issues.length && <ul className="mt-3 text-sm rounded-lg bg-gray-50 text-gray-700 px-3 py-2 list-disc list-inside">{current.issues.map(i => <li key={i}>{i}</li>)}</ul>}
            {!rows.length ? <p className="mt-6 text-sm text-gray-500">No questions could be read from this paper, so there is nothing to tag. Check its marking scheme first.</p> : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-600 border-b">{["Question", "Marks", "CO", "Bloom level", "Difficulty", "Topic", "Unit"].map(h => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
                  <tbody>
                    {current.questions.map((q, i) => (
                      <tr key={q.id} className="border-b align-top">
                        <td className="py-2 pr-3 min-w-[14rem] max-w-md"><span className="font-medium">Q{String(q.label).replace(/^Q/i, "")}</span> <span className="text-xs text-gray-500">{q.section}</span><p className="text-gray-700 mt-0.5 line-clamp-3" title={q.text}>{q.text || "Question text not available"}</p></td>
                        <td className="py-2 pr-3">{q.marks ?? "—"}</td>
                        <td className="py-2 pr-3 whitespace-nowrap">{q.cos.join(", ") || "—"}</td>
                        <td className="py-2 pr-3 min-w-[9rem]"><select className={input} aria-label={`Bloom level for question ${q.label}`} value={rows[i]?.bloom_level || ""} onChange={e => set(i, "bloom_level", e.target.value ? Number(e.target.value) : null)}><option value="">Unknown</option>{BLOOM.map(([v, n]) => <option key={v} value={v}>{v} · {n}</option>)}</select></td>
                        <td className="py-2 pr-3 min-w-[7.5rem]"><select className={input} aria-label={`Difficulty for question ${q.label}`} value={rows[i]?.difficulty || ""} onChange={e => set(i, "difficulty", e.target.value || null)}><option value="">Unknown</option>{DIFFICULTY.map(d => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}</select></td>
                        <td className="py-2 pr-3 min-w-[9rem]"><input className={input} maxLength={120} aria-label={`Topic for question ${q.label}`} value={rows[i]?.topic || ""} onChange={e => set(i, "topic", e.target.value)} placeholder="Optional" /></td>
                        <td className="py-2 pr-3 min-w-[6rem]"><input className={input} maxLength={120} aria-label={`Unit for question ${q.label}`} value={rows[i]?.unit || ""} onChange={e => set(i, "unit", e.target.value)} placeholder="Optional" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-gray-500">Tags are saved separately and never change the paper, its marking scheme or any marks. If the paper is edited later, it needs tagging again.</p>
          </>}
        </section>
      </div>
    </div>
  );
}
