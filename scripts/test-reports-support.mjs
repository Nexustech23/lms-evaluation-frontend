import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const messages = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8"));
function load(file, overrides = {}) {
  const compiled = transformSync(readFileSync(new URL(file, import.meta.url), "utf8"), {
    filename: file, babelrc: false, configFile: false,
    presets: [["next/babel", { "preset-env": { modules: "commonjs" }, "preset-react": { runtime: "automatic" } }]],
  }).code;
  const module = { exports: {} };
  const mockRequire = name => {
    if (name in overrides) return overrides[name];
    if (name.endsWith(".css")) return { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
    if (name === "next-intl") return { useLocale: () => "en", useTranslations: namespace => (key, args = {}) => {
      const value = `${namespace}.${key}`.split('.').reduce((obj, field) => obj?.[field], messages);
      assert.equal(typeof value, "string", `Missing translation ${namespace}.${key}`);
      return value.replace(/\{(\w+)\}/g, (_, field) => String(args[field]));
    } };
    return require(name);
  };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: mockRequire });
  return module.exports;
}
const { StudentSupport } = load("../src/app/admin/reports/backlog-at-risk/supportUi.js", { "../scope": { ScopeBar: () => null } });
const data = {
  summary: { with_results: 1, at_risk_students: 1, backlog_students: 1, listed: 1 },
  rules: { at_risk_failed_papers: 2, at_risk_min_cgpa: 5, fail_grades: ["F", "U"] },
  scope: { semester: 6 }, filters: {}, labels: { backlog: "Backlog" }, not_cleared: { total: 0, items: [] },
  charts: { failures: [{ key: "2", count: 1 }], cgpa: [{ key: "unknown", count: 1 }], subjects: [] },
  students: { total: 1, items: [{ student_id: "EN1", roll_no: "ROLL42", enrollment_no: "EN1", name: "Asha Sen", failed: 2, cgpa: null, subjects: [], reasons: [], programme: "B.Tech", batch: "2023–2027" }] },
};
function render(extra = {}) { return renderToStaticMarkup(React.createElement(StudentSupport, {
  data, params: { segment: "at-risk" }, page: 1, requestedScope: {}, ...extra,
})); }
test("student support shows real names and roll numbers without inventing clearance results", () => {
  const html = render();
  for (const text of ["Who needs academic support?", "Asha Sen", "ROLL42", "Enrollment: EN1", "Recorded failures", "Unknown", "View results"]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Cleared on repeat|Open \(sample\)|NaN|Infinity|undefined/);
  assert.match(html, /cannot confirm which backlogs are still pending/);
});
test("a pending filter request hides old named rows while retaining search and scope controls", () => {
  const html = render({ loading: true, search: "new roll" });
  assert.doesNotMatch(html, /Asha Sen|ROLL42/);
  assert.match(html, /value="new roll"/);
  assert.match(html, /aria-busy="true"/);
});
test("empty and missing chart data have explicit states; zero students remain zero", () => {
  const html = render({ data: { ...data, charts: null, summary: { with_results: 0, at_risk_students: 0, backlog_students: 0 }, students: { total: 0, items: [] } } });
  assert.match(html, /Chart summaries are unavailable/);
  assert.match(html, /0–0 of 0 students/);
  assert.doesNotMatch(html, /Asha Sen|NaN/);
});
test("all three languages have the same student support keys and preserve substitutions", () => {
  for (const locale of ["hi", "bn"]) {
    const labels = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.studentSupport;
    assert.deepEqual(Object.keys(labels).sort(), Object.keys(messages.reports.studentSupport).sort());
    for (const [key, value] of Object.entries(messages.reports.studentSupport)) {
      assert.deepEqual(labels[key].match(/\{\w+\}/g)?.sort(), value.match(/\{\w+\}/g)?.sort(), key);
    }
  }
});

test("a student who cannot be matched shows the roll number and why the name is missing", () => {
  const unmatched = { ...data.students.items[0], student_id: "ECE23006", roll_no: "ECE23006", enrollment_no: null, name: null };
  const html = render({ data: { ...data, students: { total: 1, items: [unmatched] } } });
  assert.match(html, /Name unavailable/);
  assert.match(html, /Not linked to this batch/);
  assert.match(html, /ECE23006/);
  assert.doesNotMatch(render(), /Not linked to this batch/);
});
