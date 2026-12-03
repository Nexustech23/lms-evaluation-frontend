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
  if (name === "next-intl") return { useTranslations: () => (key, args = {}) => {
    const value = key.split(".").reduce((obj, field) => obj?.[field], labels);
    assert.equal(typeof value, "string", key);
    return value.replace(/\{(\w+)\}/g, (_, field) => { assert.ok(field in args); return String(args[field]); });
  } };
  return require(name);
} });
const { Coverage, RegisterTable } = module.exports;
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
test("statements remain full, accessible, escaped and expandable, including malformed entries", () => {
  const course = { id: "x", name: "Course <script>", code: "S1", semester: 1, programme: "B.Tech", department: "CSE",
    batch: "2026", co_count: 2, status: "incomplete", outcomes: [
      { code: "CO1", statement: "Understand <b>algorithms</b> & prove correctness", issues: [] },
      { code: "", statement: "", issues: ["missing_code", "missing_statement"] },
    ] };
  const html = render(RegisterTable, { courses: [course] });
  assert.match(html, /<details>/); assert.match(html, /<summary>View outcomes \(2\)/);
  assert.match(html, /&lt;script&gt;/); assert.match(html, /&lt;b&gt;algorithms&lt;\/b&gt; &amp; prove correctness/);
  assert.match(html, /CO code missing/); assert.match(html, /Outcome statement missing/);
  assert.doesNotMatch(html, /<script>|Approved|Attainment %/);
});
test("courses with no CO entries remain in the table", () => {
  assert.match(render(RegisterTable, { courses: [{ id: "x", name: "Physics", co_count: 0, status: "missing", outcomes: [] }] }), /No CO entries saved/);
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
