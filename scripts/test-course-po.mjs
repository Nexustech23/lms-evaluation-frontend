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
const { Coverage, MatrixTable, CourseChart, strengthStyle } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
const groups = [{ id: "p", name: "B.Tech", columns: [
  { code: "PO1", statement: "Analyse", declared: true }, { code: "PO2", statement: "", declared: false }] }];
const courses = [{ id: "c", name: "Data <script>", code: "CS1", programme_id: "p", batch: "2026", semester: 1,
  status: "partial", issues: ["missing_pairs"], cells: {
    PO1: { mean: 0, recorded: 2, expected: 2 }, PO2: { mean: null, recorded: 0, expected: 2 } },
  co_rows: [{ code: "CO1", statement: "Explain", weights: { PO1: 0, PO2: null } }] }];
test("matrix page compiles", () => assert.ok(compile("page.js").length > 0));
test("explicit zero is numeric, missing is a dash, and recorded coverage stays visible", () => {
  const markup = render(MatrixTable, { courses, groups });
  assert.match(markup, /<strong>0<\/strong>/); assert.match(markup, /level0/); assert.match(markup, /unknown/);
  assert.match(markup, /2 of 2 registered CO values recorded/); assert.match(markup, /0 of 2 registered CO values recorded/);
  const detail = render(CourseChart, { course: courses[0], group: groups[0] });
  assert.match(detail, /Some CO–PO pairs are not recorded/);
  assert.match(markup, /&lt;script&gt;/); assert.doesNotMatch(markup, /<script>/);
  assert.match(detail, /Inspect CO mappings/); assert.match(markup, /PO definition not recorded/);
  assert.doesNotMatch(markup, /class="barChart"/);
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
test("selected-course bars retain zero, missing and partial coverage", () => {
  const course={...courses[0], cells:{PO1:{mean:1.5,recorded:1,expected:2},PO2:{mean:null,recorded:0,expected:2}}};
  const markup=render(CourseChart,{course,group:groups[0]});
  assert.match(markup,/width:50%/); assert.match(markup,/Average uses incomplete CO coverage/);
  assert.match(markup,/Not recorded/); assert.match(markup,/fixed 0–3 scale/);
  const map=render(MatrixTable,{courses:[course],groups});
  assert.match(map,/partialFlag/); assert.match(map,/aria-pressed="false"/);
});

test("unmapped course details show one message without empty PO bars", () => {
  const markup=render(CourseChart,{course:{...courses[0],status:"missing",cells:{}},group:groups[0]});
  assert.match(markup,/No usable mapping is recorded/);
  assert.doesNotMatch(markup,/class="barRow"|class="barTrack"/);
});
