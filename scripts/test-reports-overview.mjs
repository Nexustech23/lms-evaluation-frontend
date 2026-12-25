import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const messages = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8"));
const charts = [];

function translate(namespace) {
  return (key, args = {}) => {
    const value = `${namespace}.${key}`.split(".").reduce((obj, field) => obj?.[field], messages);
    assert.equal(typeof value, "string", `Missing translation: ${namespace}.${key}`);
    return value.replace(/\{(\w+)\}/g, (_, field) => {
      assert.ok(field in args, `Missing translation argument ${field} for ${key}`);
      return String(args[field]);
    });
  };
}

function load(path, overrides = {}) {
  const compiled = transformSync(readFileSync(new URL(path, import.meta.url), "utf8"), {
    filename: path, babelrc: false, configFile: false,
    presets: [["next/babel", { "preset-env": { modules: "commonjs" }, "preset-react": { runtime: "automatic" } }]],
  }).code;
  const sandboxModule = { exports: {} };
  const mockRequire = (name) => {
    if (name in overrides) return overrides[name];
    if (name === './reportLibraryModel') return libraryModel;
    if (name === './reportLibrary') return {__esModule:true,default:()=>null};
    // These rendering/key tests never fetch; request behavior has its own suite.
    if (name === "@/lib/reportViews") return { loadReportView() { throw new Error("Unexpected report request in rendering test"); } };
    if (name.endsWith(".css")) return { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
    if (name === "next-intl") return { useLocale: () => "en", useTranslations: translate };
    if (name === "next/link") return { __esModule: true,
      default: ({ href, children, ...rest }) => React.createElement("a", { href, ...rest }, children) };
    if (name === "recharts") return new Proxy({}, { get: (_, key) => {
      if (key === "__esModule") return true;
      return ({ children, data, connectNulls }) => {
        if (data) charts.push({ type: key, data });
        if (key === "Line") charts.push({ type: key, connectNulls });
        return React.createElement("div", null, children);
      };
    } });
    return require(name);
  };
  vm.runInNewContext(compiled, { module: sandboxModule, exports: sandboxModule.exports, require: mockRequire });
  return sandboxModule.exports;
}
const libraryModel = load('../src/app/admin/reports/reportLibraryModel.js');
const ui = load("../src/app/admin/reports/overviewUi.js");
const scope = { programme: "p1", batch: "b1", semester: 6 };
const tile = (value, of, extra = {}) => ({ value, of, previous: null, reason: null, ...extra });
const fixture = () => ({
  scope: { ...scope }, stamp: { institute: "Test University", data_as_of: "2026-11-29T09:00:00Z" },
  filters: { programmes: [{ id: "p1", name: "B.Tech" }], batches: [{ id: "b1", name: "2024", programme_id: "p1" }], semesters: [1, 2, 3, 4, 5, 6] },
  coverage: { with_results: 500, students: 520 }, labels: { backlog: "Arrear" },
  tiles: { pass_percent: tile(88.4, 500, { previous: 85.2 }), average_cgpa: tile(7.62, 500, { previous: 7.48 }),
    backlogs: tile(58, 500, { papers: 73 }), evaluation: tile(1178, 1240) },
  rules: { fail_grades: ["F", "U"], pass_target_percent: 60, at_risk_failed_papers: 2, at_risk_min_cgpa: 5 },
  pass_trend: { batch: "2024", points: [{ semester: 1, pass_pct: 72, n: 500 }, { semester: 3, pass_pct: 88.4, n: 500 }], hidden_semesters: [2] },
  grade_distribution: { semester: 6, items: [{ grade: "A", count: 90, percent: 90 }, { grade: "F", count: 10, percent: 10 }] },
  attention: { all_clear: false, items: [{ key: "at_risk", count: 12, report: "backlog-at-risk" }] },
});
const analysis = () => ({ scope: { ...scope }, subjects: [
  { name: "Python", pass_pct: 96, appeared: 100, state: "normal" },
  { name: "Physics", pass_pct: 58, appeared: 100, state: "normal" },
  { name: "Private group", pass_pct: null, appeared: null, state: "suppressed" },
] });
const selection = { programme: "p1", batch: "b1", semester: "6", query: "?programme=p1&batch=b1&semester=6", update() {} };
function render(data = fixture(), subjectData = analysis(), extra = {}) {
  charts.length = 0;
  return renderToStaticMarkup(React.createElement(ui.ReportsDashboard, {
    data, analysis: subjectData, requestedScope: selection, onRetry() {}, ...extra,
  }));
}

test("performance overview renders real response values, four KPIs and scoped drilldown links", () => {
  const html = render();
  assert.equal((html.match(/class="metric(?: primaryMetric)?\s*"/g) || []).length, 4);
  for (const text of ["88.4%", "7.62", "95%", "1,178 of 1,240", "Arrear", "Semester performance", "Subject performance", "Needs attention"]) assert.ok(html.includes(text), text);
  for (const path of ["result-analysis", "backlog-at-risk"]) {
    assert.ok(html.includes(`/admin/reports/${path}?programme=p1&amp;batch=b1&amp;semester=6`), path);
  }
  assert.match(html, /segment=at-risk/);
  assert.doesNotMatch(html, /SAMPLE DATA|DESIGN PREVIEW|NaN|Infinity|undefined/);
});

test("missing and suppressed metrics stay unavailable; genuine zeroes remain visible", () => {
  const data = fixture();
  data.tiles.pass_percent = tile(null, null, { reason: "small_group" });
  data.tiles.average_cgpa = tile(null, null, { reason: "no_results" });
  data.tiles.backlogs = tile(0, 100, { papers: 0 });
  data.tiles.evaluation = tile(null, 0, { reason: "no_answers" });
  const html = render(data, null);
  assert.match(html, /Fewer than 10 students: not shown/);
  assert.match(html, /No answer sheets yet/);
  assert.equal((html.match(/class="metricValue">—/g) || []).length, 3);
  assert.match(html, /class="metricValue">0</);
  assert.doesNotMatch(html, /NaN|Infinity|0%/);
});

test("subject selection rejects another scope, hides suppressed values and never mutates API order", () => {
  const data = analysis(), original = JSON.stringify(data);
  assert.deepEqual(Array.from(ui.overviewSubjects(fixture(), data), (s) => s.name), ["Physics", "Python"]);
  assert.equal(JSON.stringify(data), original);
  data.scope.semester = 5;
  assert.equal(ui.overviewSubjects(fixture(), data).length, 0);
  data.scope = { ...scope }; data.subjects[2].pass_pct = 20;
  assert.equal(ui.overviewSubjects(fixture(), data).length, 2);
});

test("suppressed semesters become gaps and the line never connects across them", () => {
  render();
  const trend = charts.find((chart) => chart.type === "LineChart");
  assert.deepEqual(Array.from(trend.data, (point) => point.semester), [1, 2, 3]);
  assert.equal(trend.data[1].pass_pct, null);
  assert.equal(charts.find((chart) => chart.type === "Line").connectNulls, false);
});

test("subject endpoint failure keeps the overview useful and offers retry", () => {
  const html = render(fixture(), null, { analysisFailed: true });
  assert.match(html, /role="alert"/);
  assert.match(html, /Subject performance could not be loaded/);
  assert.match(html, />Retry<\/button>/);
  assert.match(html, /88.4%/);
});

test("request keys separate accounts and filters; tab-only navigation retains its request key", () => {
  const page = load("../src/app/admin/reports/reportsHome.js", {
    "axios": {}, "@/app/AuthContext": { AuthContext: React.createContext(null) },
    "@/institute/instituteKind": {}, "@/components/LocaleSwitcher": () => null,
    "./scope": {}, "./overviewUi": ui,
  });
  const key = page.overviewRequestKey("admin1", selection);
  assert.notEqual(key, page.overviewRequestKey("admin2", selection));
  assert.notEqual(key, page.overviewRequestKey("admin1", { ...selection, semester: "5" }));
  assert.equal(key, page.overviewRequestKey("admin1", { ...selection, view: "subjects" }));
});

test("English, Hindi and Bengali contain the same dashboard labels", () => {
  const keys = Object.keys(messages.reports.executive).sort();
  for (const locale of ["hi", "bn"]) {
    const local = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8"));
    assert.deepEqual(Object.keys(local.reports.executive).sort(), keys);
    assert.ok(Object.values(local.reports.executive).every((value) => typeof value === "string" && value.length));
    assert.ok(local.reports.executive.reportingPeriod.codePointAt(0) > 127, `${locale} labels retain their script`);
  }
});

test("the ribbon uses the returned institute and semester, with honest loading fallbacks", () => {
  const page = load("../src/app/admin/reports/reportsHome.js", {
    "axios": {}, "@/app/AuthContext": { AuthContext: React.createContext(null) },
    "@/institute/instituteKind": {}, "@/components/LocaleSwitcher": () => null,
    "./scope": {}, "./overviewUi": ui,
  });
  const header = (props) => renderToStaticMarkup(React.createElement(page.ReportsHeader, props));
  const html = header({ institute: "Demo University", semester: 5, refreshDisabled: true, onRefresh() {} });
  assert.equal((html.match(/Demo University/g) || []).length, 1);
  assert.match(html, /Reporting period/);
  assert.match(html, /Semester 5/);
  assert.match(html, /disabled=""/);
  assert.match(html, /<h1>Academic performance<\/h1>/);
  const loading = header({ refreshDisabled: true, onRefresh() {} });
  assert.match(loading, /Institute workspace/);
  assert.doesNotMatch(loading, /Demo University|Semester 5|2026|SAMPLE DATA|DESIGN PREVIEW/);
});

test('report library access requires a college Institute Admin without starting academic requests',()=>{
  for(const [user,allowed] of [[{id:'a',role:2,institute_type:'college'},true],[{id:'a',role:'2',institute_type:'college'},true],[{id:'a',role:3,institute_type:'college'},false],[{id:'a',role:2,institute_type:'school'},false],[null,false]]){
    const page=load('../src/app/admin/reports/reportsHome.js',{
      '@/app/AuthContext':{AuthContext:React.createContext({user})},
      '@/institute/instituteKind':{COLLEGE:'college',instituteTypeOf:value=>value?.institute_type||'college'},
      '@/components/LocaleSwitcher':()=>null,'next/navigation':{useSearchParams:()=>new URLSearchParams()},
      './scope':{useScope:()=>selection},'./overviewUi':ui,
      './reportLibrary':{__esModule:true,default:()=>React.createElement('p',null,'catalogue-rendered')},
    });
    const html=renderToStaticMarkup(React.createElement(page.default));
    assert.equal(html.includes('catalogue-rendered'),allowed);
  }
});

test("the subject table preserves full names and real zeroes while excluding suppressed subjects", () => {
  const subjects = analysis();
  subjects.subjects[0].name = "A complete course name that should remain readable";
  subjects.subjects[0].pass_pct = 0;
  const html = render(fixture(), subjects);
  assert.match(html, /<th scope="row">A complete course name that should remain readable<\/th>/);
  assert.match(html, /<strong>0%<\/strong>/);
  assert.match(html, /class="belowTarget"/);
  assert.doesNotMatch(html, /Private group/);
  assert.match(html, /view=subjects/);
  assert.match(html, /Amber bars mark subjects below the report&#x27;s 60% pass target/);
});


test("a change from the previous semester is an arrow, a signed number and a colour that follows what is good", () => {
  const data = fixture();
  let html = render(data);
  assert.match(html, /class="delta delta_good"[^>]*>[^]*?\+3\.2 pp/);
  assert.match(html, /class="delta delta_good"[^>]*>[^]*?\+0\.14</);
  assert.match(html, /vs Semester 5/);
  assert.match(html, /Up 3\.2 percentage points, vs Semester 5/);
  data.tiles.pass_percent = tile(70, 120, { previous: 72.5 });
  html = render(data);
  assert.match(html, /class="delta delta_bad"[^>]*>[^]*?-2\.5 pp/);
  assert.match(html, /Down 2\.5 percentage points/);
});

test("no change, a low-number group and an unfair comparison stay neutral or silent", () => {
  const data = fixture();
  data.tiles.pass_percent = tile(70, 120, { previous: 70 });
  data.tiles.average_cgpa = tile(7.5, 120, { previous: 7.2, state: "low_n" });
  let html = render(data);
  assert.match(html, /delta_flat[^>]*>[^]*?0 pp/);
  assert.match(html, /delta_flat[^>]*>[^]*?\+0\.3</);
  assert.doesNotMatch(html, /delta_good|delta_bad/);
  data.tiles.pass_percent = tile(70, 120, { previous: 60, previous_mixes_batches: true });
  data.tiles.average_cgpa = tile(7.5, 120, { previous: null });
  html = render(data);
  assert.doesNotMatch(html, /class="delta /);
  assert.deepEqual({ ...ui.deltaBadge(tile(5, 10, { previous: 7 }), { higherIsBetter: false }) }, { diff: -2, direction: "down", tone: "good" });
});

test("backlog change is red when more students have a backlog, green when fewer, and absent without a previous figure", () => {
  const data = fixture();
  data.tiles.backlogs = tile(58, 500, { papers: 73, previous: 50 });
  let html = render(data);
  assert.match(html, /class="delta delta_bad"[^>]*>[^]*?\+8</);
  assert.match(html, /Up 8, vs Semester 5/);
  data.tiles.backlogs = tile(40, 500, { papers: 60, previous: 50 });
  html = render(data);
  assert.match(html, /class="delta delta_good"[^>]*>[^]*?-10</);
  data.tiles.backlogs = tile(40, 500, { papers: 60, previous: null });
  assert.equal((render(data).match(/class="delta /g) || []).length, 2);   // only pass % and CGPA
});
