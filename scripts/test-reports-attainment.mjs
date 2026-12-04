import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url), React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { transformSync } = require("next/dist/compiled/babel/core");
const messages = JSON.parse(readFileSync(new URL("../src/messages/en.json", import.meta.url), "utf8"));
const compiled = transformSync(readFileSync(new URL("../src/app/admin/reports/attainment/attainmentUi.js", import.meta.url), "utf8"), {
  filename: "attainmentUi.js", babelrc: false, configFile: false,
  presets: [["next/babel", { "preset-env": { modules: "commonjs" }, "preset-react": { runtime: "automatic" } }]],
}).code;
const module = { exports: {} };
const mockRequire = name => {
  if (name === 'next/link') return { __esModule: true, default: ({ href, children }) => React.createElement('a', { href }, children) };
  if (name.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
  if (name === 'next-intl') return { useLocale: () => 'en', useTranslations: namespace => (key, args = {}) => {
    const value = `${namespace}.${key}`.split('.').reduce((object, field) => object?.[field], messages);
    assert.equal(typeof value, 'string', `Missing ${namespace}.${key}`);
    return value.replace(/\{(\w+)\}/g, (_, field) => { assert.ok(field in args, `${key}.${field}`); return String(args[field]); });
  } };
  return require(name);
};
vm.runInNewContext(compiled, { module, exports: module.exports, require: mockRequire });
const { AttainmentDashboard, courseMatches } = module.exports;
const fixture = () => ({
  counts: { computed: 1, in_scope: 2, with_po: 1, attention: 2, po_total: 1, po_met: 0, no_data: 1 },
  overall: { co_attained: 0, co_total: 1 }, po_target: 60, co_percent_target: null,
  programmes: [{ id: 'p1', name: 'B.Tech', subjects: 1, co_attained: 0, co_total: 1, po: { PO1: { percent: 0, level: 0, subjects: 1 } } }],
  subjects: [{ id: 'c1', name: 'Mathematics', code: 'M1', programme: 'B.Tech', programme_id: 'p1', batch: '2023', semester: 1, status: 'ok', co: [{ code: 'CO1', score: 0, target: 1.8, attained: false }], po: { PO1: { percent: 0 } } },
    { id: 'c2', name: 'Physics', code: 'PH1', status: 'no_data', co: [], po: {} }],
  generated_at: '2026-11-30T09:00:00Z', stamp: { run_ref: 'TEST-REF' }, report_id: 'a'.repeat(32),
});
const render = (data = fixture(), extra = {}) => renderToStaticMarkup(React.createElement(AttainmentDashboard, { data, busy: '', ...extra }));
test('real zero attainment stays visible while missing results and targets stay unavailable', () => {
  const html = render();
  for (const value of ['0%', '0 / 1', 'Mathematics', 'Physics', 'Coverage: CO results for 1/2', 'Target not set', 'No answer sheets']) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /NaN|undefined|Infinity|40 courses/);
  assert.match(html, /Programme–PO pairs/);
});
test('course filtering combines search, exact offering programme, status and addressed PO', () => {
  const [course] = fixture().subjects;
  assert.equal(courseMatches(course, { search: 'm1', programme: 'p1', status: 'attention', po: 'PO1' }, 60), true);
  assert.equal(courseMatches(course, { po: 'PO2' }, 60), false);
  assert.equal(courseMatches(course, { programme: 'other' }, 60), false);
  assert.equal(courseMatches(course, { status: 'no_data' }, 60), false);
  assert.equal(courseMatches(course, { status: 'co_below' }, 60), true);
  assert.equal(courseMatches(fixture().subjects[1], { status: 'co_below' }, 60), false);
});
test('one programme and eleven POs render a compact grid with actionable data gaps', () => {
  const data = fixture();
  data.po_target = null; data.counts.po_met = null; data.counts.no_data = 426;
  data.programmes[0].po = Object.fromEntries(Array.from({length:11}, (_,i) => [`PO${i+1}`, { percent: i, level: 0, subjects: 41 }]));
  const html = render(data);
  assert.match(html, /426 course offerings have no usable marks/);
  assert.match(html, /href="\/admin\/reports\/scorecard#targets-title"/);
  assert.match(html, /class="ranking poGrid"/);
  assert.match(html, /Each bar uses the same 0–100% scale/);
  assert.match(html, /Programme \/ batch \/ semester/);
  assert.doesNotMatch(html, /chartPicker/);
});
test('missing PO target and missing PO coverage never claim zero targets met; expired exports are disabled', () => {
  const data = fixture(); data.po_target = null; data.counts.po_met = null;
  const html = render(data, { expired: true });
  assert.match(html, /snapshot has expired/);
  assert.doesNotMatch(html, /Programme–PO pairs at or above/);
  assert.match(html, /disabled=""[^>]*>.*?Download Excel/s);
});
test('all languages have matching labels and interpolation fields', () => {
  for (const locale of ['hi', 'bn']) {
    const labels = JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), 'utf8')).reports.attainmentDashboard;
    assert.deepEqual(Object.keys(labels).sort(), Object.keys(messages.reports.attainmentDashboard).sort());
    for (const [key, value] of Object.entries(messages.reports.attainmentDashboard)) assert.deepEqual(labels[key].match(/\{\w+\}/g)?.sort(), value.match(/\{\w+\}/g)?.sort(), key);
  }
});
const { readAttainmentStream } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../src/lib/attainmentStream.js', import.meta.url), 'utf8')));
test('stream parser handles split UTF-8, CRLF, heartbeats and progress before completion', async () => {
  const text = ': keep-alive\r\n\r\nevent: progress\r\ndata: {"processed":1}\r\n\r\nevent: complete\r\ndata: {"name":"गणना"}\r\n\r\n';
  const bytes = new TextEncoder().encode(text), events = [];
  const stream = new ReadableStream({ start(controller) { for (const value of bytes) controller.enqueue(new Uint8Array([value])); controller.close(); } });
  await readAttainmentStream(new Response(stream), (kind, value) => events.push([kind, value]));
  assert.deepEqual(events, [['progress', { processed: 1 }], ['complete', { name: 'गणना' }]]);
});
test('interrupted or error streams cannot masquerade as completed reports', async () => {
  await assert.rejects(readAttainmentStream(new Response('event: progress\ndata: {"processed":1}\n\n'), () => {}), /incomplete/);
  await assert.rejects(readAttainmentStream(new Response('event: error\ndata: {}\n\n'), () => {}), /request/);
  await assert.rejects(readAttainmentStream(new Response('', { status: 403 }), () => {}), /college/);
});

test("linked course scope uses the exact offering ID", () => {
  const course={id:"course-a",name:"Physics",status:"ok",co:[],po:{}};
  assert.equal(courseMatches(course,{course:"course-a"},60),true);
  assert.equal(courseMatches(course,{course:"course-b"},60),false);
});
