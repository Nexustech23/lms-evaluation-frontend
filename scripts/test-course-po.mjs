import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.coursePo;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/course-po-matrix/${name}`, import.meta.url), "utf8"), {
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
const { Coverage, MatrixTable, CourseMapping, combineCourses, findGaps, strengthStyle } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
const groups = [{ id: "p", name: "B.Tech", columns: [
  { code: "PO1", statement: "Analyse", declared: true }, { code: "PO2", statement: "", declared: false }] }];
const courses = [{ id: "c", name: "Data <script>", code: "CS1", programme_id: "p", batch: "2026", semester: 1,
  status: "partial", issues: ["missing_pairs"], cells: {
    PO1: { mean: 0, recorded: 2, expected: 2 }, PO2: { mean: null, recorded: 0, expected: 2 } },
  co_rows: [{ code: "CO1", statement: "Explain", weights: { PO1: 0, PO2: null } }] }];
test("matrix page compiles", () => assert.ok(compile("page.js").length > 0));
test("each course shows its CO mapping as a heatmap with the course average as the last row", () => {
  const markup = render(MatrixTable, { courses, groups });
  assert.match(markup, /<strong>CO1<\/strong><small>Explain<\/small>/);
  assert.match(markup, /Course average/);
  assert.match(markup, /<strong>0<\/strong>/); assert.match(markup, /level0/); assert.match(markup, /unknown/);
  assert.match(markup, /CO1 → PO1: 0/); assert.match(markup, /CO1 → PO2: Not recorded/);
  assert.match(markup, /2 of 2 registered CO values recorded/); assert.match(markup, /0 of 2 registered CO values recorded/);
  assert.match(markup, /Some CO–PO pairs are not recorded/);
  assert.match(markup, /&lt;script&gt;/); assert.doesNotMatch(markup, /<script>/);
  assert.match(markup, /PO definition not recorded/);
  assert.match(markup, /Show course averages only/); assert.match(markup, /aria-expanded="true"/);
  assert.doesNotMatch(markup, /<dialog|barChart|Inspect CO mappings/);
});
test("each programme retains its own matrix and definitions", () => {
  const other = { id: "q", name: "MBA", columns: [{ code: "PO9", statement: "Business", declared: true }] };
  const markup = render(MatrixTable, { courses, groups: [...groups, other] });
  assert.doesNotMatch(markup, /PO9|Business/);
  assert.match(render(MatrixTable, { courses: [], groups }), /No courses match/);
});
test("coverage counts are not attainment and empty groups do not produce invalid widths", () => {
  const markup = render(Coverage, { groups: [{ id: "p", name: "B.Tech", recorded: 1, partial: 2, missing: 3 }] });
  assert.match(markup, /1 recorded · 2 need review · 3 missing/);
  assert.doesNotMatch(render(Coverage, { groups: [] }), /NaN|Infinity/);
});
test("all locale keys and variables match", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.coursePo;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
  }
});

test("fixed strength scale distinguishes zero, missing and invalid values", () => {
  assert.equal(strengthStyle(0).backgroundColor, "#ffffff");
  assert.notEqual(strengthStyle(0.2).backgroundColor, strengthStyle(0).backgroundColor);
  assert.notEqual(strengthStyle(1).backgroundColor, strengthStyle(3).backgroundColor);
  assert.equal(Object.keys(strengthStyle(null)).length,0);
  assert.equal(Object.keys(strengthStyle(9)).length,0);
});
const two = { ...courses[0], status: "recorded", cells: { PO1: { mean: 1.5, recorded: 2, expected: 2 }, PO2: { mean: 1, recorded: 2, expected: 2 } },
  co_rows: [{ code: "CO1", statement: "Explain", weights: { PO1: 3, PO2: 0 } }, { code: "CO2", statement: "", weights: { PO1: 0, PO2: 0 } }] };
const open = (course, extra = {}) => render(CourseMapping, { course, group: groups[0], open: true, onToggle: () => {}, ...extra });

test("open: CO rows use the fixed scale, the average row comes last, and partial coverage stays visible", () => {
  const course = { ...two, cells: { PO1: { mean: 1.5, recorded: 1, expected: 2 }, PO2: { mean: null, recorded: 0, expected: 2 } } };
  const markup = open(course);
  assert.match(markup, /CO1 → PO1: 3/); assert.match(markup, /CO2 → PO1: 0/);
  assert.match(markup, /Average uses incomplete CO coverage/); assert.match(markup, /partialFlag/);
  assert.match(markup, new RegExp(strengthStyle(3).backgroundColor.replace(/[()]/g, "\\$&")));
  assert.equal((markup.match(/<tr/g) || []).length, 4);   // course heading, CO1, CO2, course average
  assert.ok(markup.lastIndexOf("Course average") > markup.lastIndexOf("CO2 →"));
});

test("collapsed: a course is one row of course averages, like the overview table", () => {
  const markup = render(CourseMapping, { course: two, group: groups[0], open: false, onToggle: () => {} });
  assert.equal((markup.match(/<tr/g) || []).length, 1);
  assert.match(markup, /aria-expanded="false"/); assert.match(markup, /Course average · PO1: 1.5/);
  assert.doesNotMatch(markup, /CO1 →/);
});

test("identical mappings in different batches are shown once, naming the batches", () => {
  const a = { ...two, id: "a", batch: "DS 2022-2026" }, b = { ...two, id: "b", batch: "DS 2021-2025" };
  const c = { ...two, id: "c", batch: "DS 2023-2027", co_rows: [{ code: "CO1", statement: "Explain", weights: { PO1: 2, PO2: 0 } }] };
  const combined = combineCourses([a, b, c]);
  assert.equal(combined.length, 2);
  assert.equal(JSON.stringify(combined[0].batches), JSON.stringify(["DS 2021-2025", "DS 2022-2026"]));
  assert.match(open(combined[0]), /Same mapping in DS 2021-2025, DS 2022-2026/);
});

test("gaps: unmapped and weak outcomes, COs that map to nothing, and missing is never zero", () => {
  const course = { co_rows: [{ code: "CO1", weights: { PO1: 3, PO2: 1, PO3: 0, PO4: null } }, { code: "CO2", weights: { PO1: 0, PO2: 0, PO3: 0, PO4: null } }] };
  const columns = ["PO1", "PO2", "PO3", "PO4"].map(code => ({ code }));
  const gaps = findGaps(course, columns);
  assert.equal(JSON.stringify(gaps.unmapped), JSON.stringify(["PO3"])); assert.equal(JSON.stringify(gaps.weak), JSON.stringify(["PO2"]));
  assert.equal(JSON.stringify(gaps.noStrong), JSON.stringify(["PO2", "PO3"])); assert.equal(JSON.stringify(gaps.lonelyCos), JSON.stringify(["CO2"]));
  const markup = open(two);
  assert.match(markup, /PO2: no CO maps to it/); assert.match(markup, /CO2: maps to none of these outcomes/); assert.match(markup, /Gaps: 2/);
  assert.match(markup, /noStrong/);
});

test("a course without mappings shows one message and no CO rows", () => {
  const markup = open({ ...courses[0], status: "missing", cells: {}, co_rows: [] });
  assert.match(markup, /No usable mapping is recorded/);
  assert.doesNotMatch(markup, /CO1 →/);
});
