import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.facultyLoad;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/faculty-teaching-load/${name}`, import.meta.url), "utf8"), {
    filename: name, babelrc: false, configFile: false,
    presets: [["next/babel", { "preset-env": { modules: "commonjs" }, "preset-react": { runtime: "automatic" } }]],
  }).code;
}
const module = { exports: {} };
vm.runInNewContext(compile("registerUi.js"), { module, exports: module.exports, require: name => {
  if (name.endsWith(".css")) return { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
  if (name === "next-intl") return { useLocale: () => "en", useTranslations: () => (key, args = {}) => {
    const value = key.split(".").reduce((obj, field) => obj?.[field], labels);
    assert.equal(typeof value, "string", key);
    return value.replace(/\{(\w+)\}/g, (_, field) => { assert.ok(field in args); return String(args[field]); });
  } };
  return require(name);
} });
const { LoadCharts, FacultyTable, CourseTable } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
const faculty = [{ id: "f1", name: "Dr. Test <script>", employee_code: "EMP1", courses: 2, credits: 8, periods: 0,
  inactive: true, periods_missing: 0, periods_invalid: 0, periods_zero: 2, credits_missing: 0, credits_invalid: 0 }];
test("faculty load page compiles", () => assert.ok(compile("page.js").length > 0));
test("charts preserve zero periods and allocation gaps without inventing hours or limits", () => {
  const markup = render(LoadCharts, { faculty, coverage: [{ id: "p", name: "B.Tech", assigned: 2, unassigned: 1, unresolved: 1 }] });
  assert.match(markup, /Periods: 0/); assert.match(markup, /Assigned: 2 · Unassigned: 1 · Unresolved: 1/);
  assert.match(markup, /EMP1/); assert.doesNotMatch(markup, /Overloaded|NaN|Infinity|<script>/);
  const empty = render(LoadCharts, { faculty: [], coverage: [] });
  assert.match(empty, /No resolved faculty allocations/);
});
test("faculty table shows identity, credits and recorded periods with inactive context", () => {
  const markup = render(FacultyTable, { faculty, onSelect() {} });
  assert.match(markup, /Inactive profile/); assert.match(markup, /View courses/);
  assert.match(markup, /&lt;script&gt;/); assert.match(markup, />0<\/td>/);
  assert.match(render(FacultyTable, { faculty: [], onSelect() {} }), /No faculty allocations match/);
});
test("unresolved courses remain separate and missing values stay unavailable", () => {
  const markup = render(CourseTable, { courses: [{ id: "c", name: "Physics", allocation: "unresolved", credits: null,
    periods: null, credits_status: "missing", periods_status: "missing" }] });
  assert.match(markup, /Unresolved link/); assert.match(markup, /Missing/); assert.doesNotMatch(markup, /Dr\. Test/);
  assert.match(render(CourseTable, { courses: [] }), /No courses match/);
});
test("all locale keys and variables match", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.facultyLoad;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
  }
});
