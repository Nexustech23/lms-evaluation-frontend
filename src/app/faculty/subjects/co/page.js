"use client";

import React, { useEffect, useState, useRef,useContext } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import Navbar from "@/components/ui/Navbar";
import Spinner from "@/components/ui/Spinner";
import toast from "react-hot-toast";
import { FaArrowLeft } from "react-icons/fa";
import { useTranslations } from "next-intl";
import { AuthContext } from "@/app/AuthContext";
import { mergeCoImport } from "@/lib/coImport";
import {editableCOs,normalizeMapping,mappingColumns,mappingDraft,changeMapping,normalOutcomeCode} from "@/lib/coMappingEditor";

// Lazy-load SheetJS (~500KB) — only when the user uploads a CO spreadsheet (Phase 5.3).
let _xlsxPromise;
const loadXLSX = () => (_xlsxPromise ||= import("xlsx"));
const Page = () => {
  const { user } = useContext(AuthContext);

  const router = useRouter();
  const searchParams = useSearchParams();
  const subjectId = searchParams.get("subject");

  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [parsing, setParsing]   = useState(false);

  const [programmePOs, setProgrammePOs] = useState([]);
  const [programmePSOs,setProgrammePSOs]=useState([]);
  const [definitionStatus,setDefinitionStatus]=useState({});
  const [mappingToken,setMappingToken]=useState(null);
  const [family,setFamily]=useState('PO');
  const [loadError,setLoadError]=useState('');
  const [reload,setReload]=useState(0);
  const [showMatrix, setShowMatrix]     = useState(false);
  const [matrix, setMatrix]             = useState({});

  const t = useTranslations("subjectDetails");
  const tc = useTranslations("common");

  const [subjectForm, setSubjectForm] = useState({
    subject_name: "",
    subject_code: "",
    teaching_periods: "",
    credits: ""
  });

  const [coList, setCoList] = useState([
    { co_code: "", description: "" }
  ]);

  const excelInputRef = useRef(null);
  const requestEpoch=useRef(0);

  /* ================= FETCH SUBJECT ================= */

  useEffect(() => {
    const controller=new AbortController();
    ++requestEpoch.current;
    setSaving(false);setParsing(false);
    setLoading(true);setMappingToken(null);setLoadError('');setMatrix({});setProgrammePOs([]);setProgrammePSOs([]);
    if(!subjectId){setLoadError('Choose a subject first.');setLoading(false);return ()=>controller.abort();}
    const fetchSubject = async () => {
    try {
      const res = await axios.get(
        `/api/subject/${subjectId}/outcome-mapping`,
        { withCredentials: true,signal:controller.signal,timeout:15000 }
      );

      const subject = res.data.subject;
      if(controller.signal.aborted)return;
      setProgrammePOs(res.data.po||[]);setProgrammePSOs(res.data.pso||[]);setDefinitionStatus(res.data.definition_status||{});setMappingToken(res.data.token);

      setSubjectForm({
        subject_name:     subject.subject_name     || "",
        subject_code:     subject.subject_code     || "",
        teaching_periods: subject.teaching_periods || "",
        credits:          subject.credits          || ""
      });

      setCoList(subject.co?.length?editableCOs(subject.co):[{co_code:'',description:'',__mappingKey:'draft-initial'}]);
      setMatrix(normalizeMapping(subject.co_po_matrix||{}));setShowMatrix(true);
    } catch(error) {
      if(!controller.signal.aborted)setLoadError(error.response?.data?.detail||error.message||'Failed to load subject');
    } finally {
      if(!controller.signal.aborted)setLoading(false);
    }
    };
    void fetchSubject();
    return ()=>{requestEpoch.current++;controller.abort();};
  }, [subjectId,user?.id,user?._id,reload]);

  /* ================= EXCEL UPLOAD ================= */

  const handleExcelUpload = (e) => {
    const generation=requestEpoch.current;
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be re-uploaded if needed
    e.target.value = "";

    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls)$/i)) {
      toast.error("Please upload a valid Excel file (.xlsx or .xls)");
      return;
    }

    setParsing(true);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const XLSX = await loadXLSX();
        if(requestEpoch.current!==generation)return;
        const workbook  = XLSX.read(evt.target.result, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const sheet     = workbook.Sheets[sheetName];

        // Convert to array-of-arrays (raw) to inspect headers
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        if (rows.length < 2) {
          toast.error("Excel file is empty or has no data rows.");
          setParsing(false);
          return;
        }

        const current=coList.some(co=>co.co_code?.trim()||co.description?.trim())?mappingDraft(coList,matrix):{coList:[],matrix:{}};
        const imported = mergeCoImport(rows, current.coList, current.matrix, programmePOs,programmePSOs);
        setCoList(editableCOs(imported.coList));
        setMatrix(imported.matrix);
        setShowMatrix(true);

        toast.success(
          `Imported ${imported.importedCount} COs. Existing mappings kept; supplied PO/PSO values applied.`
        );

      } catch (err) {
        if(requestEpoch.current!==generation)return;
        console.error(err);
        toast.error(err?.message || "Failed to parse Excel file. Check the format and try again.");
      } finally {
        if(requestEpoch.current===generation)setParsing(false);
      }
    };

    reader.onerror = () => {
      if(requestEpoch.current!==generation)return;
      toast.error("Could not read file.");
      setParsing(false);
    };

    reader.readAsBinaryString(file);
  };

  /* ================= CO HANDLERS ================= */

  const handleCoChange = (index, field, value) => {
    const updated = [...coList];
    updated[index]={...updated[index],[field]:value};
    setCoList(updated);
  };

  const addMoreCo = () => {
    setCoList([...coList, { co_code: "", description: "", threshold: 0,__mappingKey:crypto.randomUUID() }]);
  };

  const removeCo = (index) => {
    const updated = coList.filter((_, i) => i !== index);
    setCoList(updated);
  };

  /* ================= CREATE MATRIX ================= */

  const generateMatrix = () => {
    try{const draft=mappingDraft(coList,matrix);setMatrix(draft.matrix);setCoList(editableCOs(draft.coList));setShowMatrix(true);}
    catch(error){toast.error(error.message);}
  };

  const handleMatrixChange = (coCode, poCode, value) => {
    setMatrix(prev=>changeMapping(prev,coCode,poCode,value));
  };

  /* ================= SAVE ================= */

  const handleSave = async () => {
    const generation=requestEpoch.current;
    try {
      const draft=mappingDraft(coList,matrix);
      setSaving(true);
      const res=await axios.put(
        `/api/subject/${subjectId}/outcome-mapping`,
        { token:mappingToken,co_list:draft.coList,co_po_matrix:draft.matrix },
        { withCredentials: true }
      );
      if(requestEpoch.current!==generation)return;
      toast.success("Subject saved successfully");
      setMappingToken(res.data.token);setCoList(editableCOs(res.data.subject.co));setMatrix(normalizeMapping(res.data.subject.co_po_matrix||{}));
    } catch(error) {
      if(requestEpoch.current===generation)toast.error(typeof error.response?.data?.detail==='string'?error.response.data.detail:error.message||"Save failed");
    } finally {
      if(requestEpoch.current===generation)setSaving(false);
    }
  };

  /* ================= RENDER ================= */

  if (loading) {
    return (
      <div>
        <Navbar title="Subject Details" />
        <Spinner />
      </div>
    );
  }

  if(loadError)return <div><Navbar title="Subject Details"/><div role="alert" className="m-6 rounded border bg-white p-6"><p>{loadError}</p><button onClick={()=>setReload(n=>n+1)} className="mt-4 rounded border p-2">Retry</button></div></div>;
  const columns=mappingColumns(programmePOs,programmePSOs,matrix,family);

  return (
    <div className="min-h-screen " style={{ backgroundColor: user?.color || "#cc6600", minHeight: "100vh" }}>
      <Navbar title={t("title")} />

      {/* Back Button */}
      <div className="flex items-center justify-between px-4 md:px-6 lg:px-10 py-4">
        <button
          onClick={() => router.back()}
           style={{ color: user?.color || "#cc6600",}}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white text-orange-500 rounded hover:bg-orange-100"
        >
          <FaArrowLeft />
          {tc("back")}
        </button>
      </div>

      {/* Main Container */}
      <div className="p-6 max-w-6xl mx-auto bg-white rounded shadow">
        <h1 className="mb-1 text-xl font-semibold">{subjectForm.subject_name}</h1>
        <p className="mb-5 text-sm text-gray-500">{subjectForm.subject_code} · CO, PO and PSO mappings</p>

        {/* ── Excel Upload Banner ─────────────────────────────────────────── */}
        <div   style={{ backgroundColor: (user?.color)+"20",borderColor:user?.color }} className="mb-6 border-2 border-dashed  rounded-xl bg-orange-50 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-700">
                {t("importTitle")}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {t("importNote")}
                &nbsp;
                <code className="bg-white border border-gray-200 px-1 rounded text-orange-600">
                  co_code
                </code>
                &nbsp;
                <code className="bg-white border border-gray-200 px-1 rounded text-orange-600">
                  co_description
                </code>
                &nbsp;
                <code className="bg-white border border-gray-200 px-1 rounded text-orange-600">
                  PO1 PO2 PSO1 PSO2 …
                </code>
                &nbsp;{t("importNote2")}
              </p>
              <p className="text-sm text-gray-600 mt-2">
                Import updates or adds COs and keeps existing PO/PSO mappings. Blank spreadsheet cells keep saved values; enter 0 to record no mapping.
              </p>
            </div>

            {/* Hidden file input */}
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleExcelUpload}
            />

            <button
              onClick={() => excelInputRef.current?.click()}
              disabled={parsing || saving}
               style={{ backgroundColor: user?.color || "#cc6600",}}
              className="flex items-center rounded gap-2 px-4 py-2 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50 transition"
            >
              {parsing ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {t("parsing")}
                </>
              ) : (
                <>
                  <span>📂</span>
                  {t("uploadExcel")}
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── CO Section ─────────────────────────────────────────────────── */}
        <h2 className="text-lg text-gray-500 font-semibold mb-4">{t("courseOutcomes")}</h2>

        <div className="space-y-3">
          {coList.map((co, index) => (
            <div key={index} className="border p-3 rounded bg-gray-50 relative">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <input
                  disabled={parsing || saving || !mappingToken}
                  placeholder={t("coCode")}
                  value={co.co_code}
                  onChange={(e) => handleCoChange(index, "co_code", e.target.value)}
                  className="p-2 border rounded w-full"
                />
                <input
                  disabled={parsing || saving}
                  placeholder={t("coDescription")}
                  value={co.description}
                  onChange={(e) => handleCoChange(index, "description", e.target.value)}
                  className="md:col-span-4 p-2 border rounded w-full"
                />
              </div>
              {coList.length > 1 && (
                <button
                  disabled={parsing || saving}
                  onClick={() => removeCo(index)}
                  className="absolute top-2 right-2 text-red-500"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Add CO */}
        <button
          disabled={parsing || saving}
          onClick={addMoreCo}
          className="mt-4 bg-blue-500 text-white px-4 py-2 rounded"
        >
          {t("addMoreCO")}
        </button>

        {/* Generate Matrix Button */}
        <div className="mt-8">
          <button
            disabled={parsing || saving}
            onClick={generateMatrix}
            className="bg-green-600 text-white px-5 py-2 rounded"
          >
           {showMatrix ? t("regenerateMatrix") : t("createMatrix")}
          </button>
        </div>

        {/* ── Matrix Table ────────────────────────────────────────────────── */}
        {showMatrix && (
          <div className="mt-6 overflow-x-auto">
            <h2 className="mb-2 text-lg font-semibold">CO → PO / PSO mapping</h2>
            <div className="mb-3 flex gap-2" role="group" aria-label="Outcome mapping type">
              {['PO','PSO'].map(kind=><button key={kind} aria-pressed={family===kind} onClick={()=>setFamily(kind)} className={`rounded border px-4 py-2 ${family===kind?'bg-slate-800 text-white':'bg-white text-slate-800'}`}>{kind==='PO'?'Programme Outcomes (PO)':'Programme Specific Outcomes (PSO)'}</button>)}
            </div>
            <p className="mb-3 text-sm text-gray-600">Blank = not recorded. 0 = explicitly no mapping. Changes in one tab keep the other tab’s mappings.</p>
            {!columns.some(c=>c.declared)&&<p role="status" className="mb-3 rounded border bg-amber-50 p-3">No {family} definitions are configured. Ask the institute administrator to add them to this programme first.</p>}
            {definitionStatus[family]==='incomplete'&&<p role="alert" className="mb-3 rounded border bg-amber-50 p-3">Programme {family} definitions are incomplete or duplicated. Ask the administrator to correct them before saving mappings for this family.</p>}
            {columns.some(c=>!c.declared)&&<p role="alert" className="mb-3 rounded border bg-amber-50 p-3">Some saved outcomes are no longer defined in this programme. Clear their cells or ask the administrator to restore the definitions before saving.</p>}
            {columns.length>0&&<>
            <table className="min-w-full border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border p-2 text-gray-400">CO \ {family}</th>
                  {columns.map(column => (
                    <th key={column.code} title={column.description} className="border p-2">{column.code}{!column.declared?' ⚠':''}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {coList
                  .filter((co) => co.co_code?.trim())
                  .map((co) => (
                    <tr key={co.co_code}>
                      <td className="border p-2 font-medium">{co.co_code}</td>
                      {columns.map(column => {
                        const key=co.__mappingKey||normalOutcomeCode(co.co_code),value=matrix[key]?.[column.code];
                        return <td key={column.code} className="border p-2 text-center">
                          <select aria-label={`${normalOutcomeCode(co.co_code)} to ${column.code}`}
                            disabled={parsing || saving}
                            value={value===undefined?'':[0,1,2,3].includes(value)?String(value):'invalid'}
                            onChange={(e) =>
                              handleMatrixChange(key, column.code, e.target.value)
                            }
                            className="min-w-24 p-2 border rounded text-center"
                          ><option value="">— Blank</option><option value="invalid" disabled>Invalid saved value</option>{[0,1,2,3].map(weight=><option key={weight} value={weight} disabled={!column.declared}>{weight}</option>)}</select>
                        </td>;
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="text-sm text-gray-500 mt-2">
             {t("mappingNote")}
            </p>
            </>}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 mt-8">
          <button onClick={() => router.back()} className="px-4 py-2 border rounded">
            {tc("cancel")}
          </button>
          <button
            disabled={saving || parsing || !mappingToken}
            onClick={handleSave}
              style={{ backgroundColor: user?.color || "#cc6600",}}
            className=" text-white px-6 py-2 rounded"
          >
            {saving ? tc("saving") : tc("save")}
          </button>
        </div>

      </div>
    </div>
  );
};

export default Page;
