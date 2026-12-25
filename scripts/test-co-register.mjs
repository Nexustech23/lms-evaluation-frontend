import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.coRegister;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/course-outcome-register/${name}`, import.meta.url), "utf8"), {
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
const { ActiveFilters, Coverage, CoverageOverview, CourseGroups, groupCourses, RegisterTable, CourseDetails } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));

test("page and components compile with the existing app conventions", () => {
  assert.ok(compile("page.js").length > 0);
});
test("coverage includes text counts and honest incomplete/missing states", () => {
  const html = render(Coverage, { groups: [{ id: "p", name: "B.Tech", documented: 4, incomplete: 1, missing: 2 }] });
  assert.match(html, /4 documented/); assert.match(html, /1 incomplete/); assert.match(html, /2 missing \/ 7 courses/);
  assert.match(html, /B.Tech/); assert.doesNotMatch(html, /NaN|Infinity|Approved/);
});
test("empty coverage and an empty search have distinct helpful states", () => {
  assert.match(render(Coverage, { groups: [] }), /No courses in this academic scope/);
  assert.match(render(RegisterTable, { courses: [] }), /Try clearing the search/);
});
test("details preserve full escaped statements and identify malformed entries", () => {
  const course = { id: "x", name: "Course <script>", code: "S1", semester: 1, programme: "B.Tech", department: "CSE",
    batch: "2026", co_count: 2, status: "incomplete", outcomes: [
      { code: "CO1", statement: "Understand <b>algorithms</b> & prove correctness", issues: [] },
      { code: "", statement: "", issues: ["missing_code", "missing_statement"] },
    ] };
  const html = render(CourseDetails, { course });
  assert.match(html, /View outcomes \(2\)/);
  assert.match(html, /&lt;script&gt;/); assert.match(html, /&lt;b&gt;algorithms&lt;\/b&gt; &amp; prove correctness/);
  assert.match(html, /CO code missing/); assert.match(html, /Outcome statement missing/);
  assert.doesNotMatch(html, /<script>|Approved|Attainment %/);
});
test("courses with no CO entries remain in the table", () => {
  assert.match(render(CourseDetails, { course: { id: "x", name: "Physics", co_count: 0, status: "missing", outcomes: [] } }), /No CO entries saved/);
});
test("all locales have matching register keys, placeholders and non-corrupted scripts", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.coRegister;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
    assert.ok(!other.title.includes("?"));
  }
});

test("register keeps offerings distinct and defers statements to the selected-course dialog", () => {
  const course = { name: "Physics", code: "P1", programme: "B.Tech", department: "CSE", semester: 1, co_count: 1, status: "documented", outcomes: [{code:"CO1",statement:"Unique full statement",issues:[]}] };
  const html = render(RegisterTable, { courses: [{...course,id:"a",batch:"2025"},{...course,id:"b",batch:"2026"}] });
  assert.match(html, /2025/); assert.match(html, /2026/); assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /<dialog/); assert.doesNotMatch(html, /Unique full statement/);
});

test("active filters expose the exact scope and accessible removal controls", () => {
  const html = render(ActiveFilters, {items:[{key:"semester",label:"Semester",value:"3",clear:{semester:""}}, {key:"search",label:"Search",value:"<calculus>",clear:{search:""}}],onRemove:()=>{}});
  assert.match(html,/aria-label="Active filters"/); assert.match(html,/aria-label="Remove Semester: 3"/);
  assert.match(html,/&lt;calculus&gt;/); assert.doesNotMatch(html,/<calculus>/);
  assert.equal(render(ActiveFilters,{items:[],onRemove:()=>{}}),"");
});

test("visible coverage chart shows accurate percentages and zero/empty scopes", () => {
  const html=render(CoverageOverview,{summary:{total:500,documented:498,incomplete:0,missing:2},status:"all",onStatus:()=>{}});
  assert.match(html,/99.6%/); assert.match(html,/width:99.6%/); assert.match(html,/width:0.4%/);
  assert.match(html,/role="img"/); assert.match(html,/2 have no COs/);
  const empty=render(CoverageOverview,{summary:{total:0,documented:0,incomplete:0,missing:0},status:"all",onStatus:()=>{}});
  assert.doesNotMatch(empty,/NaN|Infinity|100%<\/strong>/); assert.ok(empty.includes(String.fromCharCode(8212)));
});
test("course groups preserve distinct offerings without conflating programmes", () => {
  const base={name:"Physics",programme:"B.Tech",co_count:1,status:"documented",outcomes:[]};
  const groups=groupCourses([{...base,id:"a",batch:"2025"},{...base,id:"b",batch:"2026"},{...base,id:"c",programme:"M.Tech"}]);
  assert.equal(groups.length,2); assert.equal(groups[0].offerings.length,2);
  const html=render(CourseGroups,{groups,onSelect:()=>{}});
  assert.equal((html.match(/<summary>/g)||[]).length,2); assert.match(html,/2 offerings/);
  assert.match(html,/2025/); assert.match(html,/2026/);
});
