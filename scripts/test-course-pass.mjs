import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.coursePass;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/course-pass-percentage/${name}`, import.meta.url), "utf8"), {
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
const { Comparison, CourseTable } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
test("locales preserve keys and variables", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.coursePass;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
  }
});

test("page compiles", () => assert.ok(compile("page.js").length > 0));
test("numeric zero pass rate stays zero; missing and protected rates stay dashes", () => {
  const markup = render(CourseTable, { courses: [
    {id:"a",name:"Physics <script>",code:"P1",appeared:12,passed:0,failed:12,pass_pct:0,status:"available",unclassified:0,stale:0,conflicts:0},
    {id:"b",name:"Maths",status:"suppressed",pass_pct:null},
    {id:"c",name:"Chemistry",status:"no_results",pass_pct:null}] });
  assert.match(markup, />0%<\/strong>/); assert.match(markup, /Small group/); assert.match(markup, /No classified results/);
  assert.match(markup, /&lt;script&gt;/); assert.doesNotMatch(markup, /<script>/);
  assert.match(markup, /—/); assert.match(render(CourseTable,{courses:[]}), /No courses match/);
});
test("chart labels give the denominator and do not fabricate missing rates", () => {
  const summary={courses:4,available:2,suppressed:1,no_results:1};
  const markup=render(Comparison,{rows:[{id:"a",name:"Physics",pass_pct:0,passed:0,appeared:12,low_n:true}],total:2,target:60,summary});
  assert.match(markup, /0 passed \/ 12 classified/); assert.match(markup,/60% report benchmark/);
  assert.match(markup,/Limited sample/); assert.match(markup,/width:0%/);
  assert.match(render(Comparison,{rows:[],total:0,target:60,summary}),/No course has enough/);
});
