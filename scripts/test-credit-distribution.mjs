import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.creditDistribution;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/credit-distribution/${name}`, import.meta.url), "utf8"), {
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
const { Distribution, CourseTable } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
test("credit distribution page compiles", () => assert.ok(compile("page.js").length > 0));
test("semester and programme-batch totals stay separate and expose excluded values", () => {
  const markup = render(Distribution, { semesters: [{ semester: 1, credits: 3.5, courses: 2, needs_review: 1 }],
    programmeBatches: [{ programme_id: "p", batch_id: "b", programme: "B.Tech", batch: "2026", credits: 3.5, courses: 2, needs_review: 1 }] });
  assert.match(markup, /Semester 1/); assert.match(markup, /B.Tech · 2026/); assert.match(markup, /Credits: 3.5/);
  assert.match(markup, /Excluded credit values: 1/); assert.match(markup, /not degree credit requirements/);
});
test("zero credits stay numeric while unknown totals stay unavailable", () => {
  const markup = render(Distribution, { semesters: [{ semester: 1, credits: 0, courses: 1, needs_review: 0 },
    { semester: null, credits: null, courses: 1, needs_review: 1 }], programmeBatches: [] });
  assert.match(markup, /Credits: 0/); assert.match(markup, /Unavailable/); assert.match(markup, /Semester not recorded/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});
test("course table preserves fractional and zero values and safely displays invalid source values", () => {
  const courses = [
    { id: "a", name: "Mathematics", code: "M1", credits: 2.5, status: "positive" },
    { id: "b", name: "Non-credit seminar", credits: 0, status: "zero" },
    { id: "c", name: "Course <script>", credits: null, status: "invalid", saved_value: "<script>bad</script>" },
  ];
  const markup = render(CourseTable, { courses });
  assert.match(markup, />2.5<\/td>/); assert.match(markup, />0<\/td>/); assert.match(markup, /Zero credits/);
  assert.match(markup, /&lt;script&gt;bad&lt;\/script&gt;/); assert.doesNotMatch(markup, /<script>/);
  assert.match(render(CourseTable, { courses: [] }), /No courses match/);
});
test("locales preserve keys and variables", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.creditDistribution;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
  }
});
