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
const { SummaryCards, PeriodBars, DepartmentCoverage, Heatmap, FacultyTable, FreeTeachers, CourseTable } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, { onSelect() {}, ...props }));
const faculty = [{ id: "f1", name: "Dr. Test <script>", employee_code: "EMP1", courses: 2, subjects: 1, credits: 8, periods: 0, departments: ["CSE"],
  semesters: [{ semester: 3, courses: 1, periods: 0 }, { semester: null, courses: 1, periods: null }],
  inactive: true, periods_missing: 1, periods_invalid: 0, periods_zero: 1, credits_missing: 0, credits_invalid: 0 }];
const free = [{ id: "f9", name: "Dr. Free", employee_code: "", designation: "Lecturer" }];
test("faculty load page compiles", () => assert.ok(compile("page.js").length > 0));
test("cards open a list only when there is something to list", () => {
  const markup = render(SummaryCards, { summary: { faculty: 3, free: 0, gaps: 34, average_periods: null }, onFree() {}, onGaps() {} });
  assert.equal((markup.match(/<button/g) || []).length, 1); assert.match(markup, />34</); assert.match(markup, />-</);
});
test("bars include teachers without courses, keep zero and never judge the load", () => {
  const markup = render(PeriodBars, { faculty, free });
  assert.match(markup, /0 periods/); assert.match(markup, /Dr\. Free/); assert.match(markup, /No courses/);
  assert.doesNotMatch(markup, /Overloaded|NaN|Infinity|<script>/);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...faculty[0], id: `x${i}`, periods: i }));
  assert.match(render(PeriodBars, { faculty: many, free: [] }), /Show all 30 teachers/);
  assert.match(render(PeriodBars, { faculty: [], free: [] }), /No teachers have courses here/);
});
test("department graph shows gaps and hides the unused status", () => {
  const markup = render(DepartmentCoverage, { groups: [{ id: "d", name: "CSE", assigned: 4, unassigned: 34, unresolved: 0 }] });
  assert.match(markup, /4 of 38 have a teacher/); assert.match(markup, /See 34 without a teacher/); assert.doesNotMatch(markup, /not valid/);
  assert.match(render(DepartmentCoverage, { groups: [] }), /No courses here/);
});
test("heatmap keeps missing values as a dash and unknown semesters apart", () => {
  const markup = render(Heatmap, { faculty, free, allSessions: false });
  assert.match(markup, /Dr\. Free/);
  assert.match(markup, /Semester 3/); assert.match(markup, /Not recorded/); assert.match(markup, />-<\/button>/);
  assert.doesNotMatch(markup, /NaN|undefined/); assert.equal(render(Heatmap, { faculty: [] }), "");
});
test("teacher table shows identity, subjects and asks to check zero periods", () => {
  const markup = render(FacultyTable, { faculty });
  assert.match(markup, /Inactive profile/); assert.match(markup, /View courses/); assert.match(markup, /&lt;script&gt;/);
  assert.match(markup, /1 with 0, please check/); assert.match(markup, /1 without a value/);
  assert.match(render(FacultyTable, { faculty: [] }), /No teachers match/);
});
test("long tables keep every row and offer the rest on a phone", () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ ...faculty[0], id: `x${i}` }));
  const markup = render(FacultyTable, { faculty: many });
  assert.equal((markup.match(/<tr>/g) || []).length, 9); assert.match(markup, /Show 3 more/);
  assert.doesNotMatch(render(FacultyTable, { faculty }), /more</);
});
test("teachers without courses are listed, or the page says there are none", () => {
  assert.match(render(FreeTeachers, { faculty: free }), /Lecturer/);
  assert.match(render(FreeTeachers, { faculty: [] }), /Every active teacher has a course/);
});
test("courses without a valid teacher stay separate and missing values are a dash", () => {
  const markup = render(CourseTable, { courses: [{ id: "c", name: "Physics", allocation: "unresolved", credits: null,
    periods: null, credits_status: "missing", periods_status: "missing" }] });
  assert.match(markup, /Teacher link not valid/); assert.match(markup, />-</); assert.doesNotMatch(markup, /Dr\. Test/);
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
