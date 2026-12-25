import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const labels = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8")).reports.poRegister;
function compile(name) {
  return transformSync(readFileSync(new URL(`../src/app/admin/reports/programme-outcome-register/${name}`, import.meta.url), "utf8"), {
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
const { Coverage, OutcomeTable } = module.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
const fixture = { id: "p1", name: "B.Tech <script>", code: "BT", states: { PO: "documented", PSO: "missing" },
  outcomes: { PO: [{ code: "PO1", statement: "Analyse <b>problems</b> & propose solutions", issues: [] }], PSO: [] } };

test("programme register page compiles", () => assert.ok(compile("page.js").length > 0));
test("PO/PSO definitions are separate and missing PSOs never become copied POs", () => {
  const markup = render(OutcomeTable, { programmes: [fixture] });
  assert.match(markup, /PO entries/); assert.match(markup, /PSO entries/);
  assert.match(markup, /No PSO definitions recorded/);
  assert.match(markup, /View PO statements \(1\)/);
  assert.doesNotMatch(markup, /PSO1|Attainment %|Approved/);
  assert.match(markup, /&lt;script&gt;/); assert.match(markup, /&lt;b&gt;problems&lt;\/b&gt; &amp;/);
});
test("a single outcome type hides the other family", () => {
  const po = render(OutcomeTable, { programmes: [fixture], kind: "PO" });
  const pso = render(OutcomeTable, { programmes: [fixture], kind: "PSO" });
  assert.doesNotMatch(po, /PSO/); assert.doesNotMatch(pso, /View PO statements/);
  assert.match(pso, /No PSO definitions recorded/);
});
test("zero count bars and empty scopes are honest and accessible", () => {
  const markup = render(Coverage, { groups: [{ id: "p", name: "MBA", po: 0, pso: 0, po_status: "missing", pso_status: "missing" }] });
  assert.match(markup, /MBA/); assert.match(markup, /0 · Missing/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
  assert.match(render(Coverage, { groups: [] }), /No programmes in this scope/);
  assert.match(render(OutcomeTable, { programmes: [] }), /No programmes match/);
});
test("locales preserve register keys, variables and native scripts", () => {
  const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([key, value]) => typeof value === "object"
    ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
  for (const locale of ["hi", "bn"]) {
    const other = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8")).reports.poRegister;
    const values = Object.fromEntries(flatten(other));
    assert.deepEqual(Object.keys(values).sort(), flatten(labels).map(([key]) => key).sort());
    for (const [key, value] of flatten(labels)) {
      assert.deepEqual((values[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort());
    }
    assert.ok([...other.title].some(c => c.codePointAt(0) > 127));
    assert.ok(!other.title.includes("?"));
  }
});
