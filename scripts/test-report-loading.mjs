import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const { transformSync } = require('next/dist/compiled/babel/core');
const clone = value => JSON.parse(JSON.stringify(value));

test('modified report page and hook modules compile, including JSX failure fallbacks', () => {
  for (const file of ['page.js', 'scope.js', 'backlog-at-risk/page.js', 'attainment/page.js',
                       'data-check/page.js', 'result-analysis/page.js', 'scorecard/page.js']) {
    assert.ok(transformSync(readFileSync(new URL(`../src/app/admin/reports/${file}`, import.meta.url), 'utf8'), {
      filename: file, babelrc: false, configFile: false,
      presets: [['next/babel', { 'preset-env': { modules: 'commonjs' }, 'preset-react': { runtime: 'automatic' } }]],
    }).code.length > 0);
  }
});

function load(file, axios, enabled = true) {
  const compiled = transformSync(readFileSync(new URL(`../src/lib/${file}.js`, import.meta.url), 'utf8'), {
    filename: `${file}.js`, babelrc: false, configFile: false,
    presets: [['next/babel', { 'preset-env': { modules: 'commonjs' } }]],
  }).code;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports,
    require: name => name === 'axios' ? { __esModule: true, default: axios } : require(name),
    process: { env: { NEXT_PUBLIC_REPORT_VIEWS_ENABLED: String(enabled), NEXT_PUBLIC_REPORT_EXPORTS_ENABLED: String(enabled) } },
    AbortController, DOMException, Date, document: { visibilityState: 'visible' },
    setTimeout: callback => { queueMicrotask(callback); return 1; }, clearTimeout() {},
  });
  return module.exports;
}

test('shared view loader observes a cold build, emits saved generations and never posts an automatic rebuild', async () => {
  const calls = [], snapshots = [], values = [
    { state: 'preparing' }, { state: 'updating', report_id: 'a', data: { value: 'old' } },
    { state: 'ready', report_id: 'b', data: { value: 'new' } },
  ];
  const axios = { get: async (url, options) => { calls.push([url, clone(options.params)]); return { data: values.shift() }; } };
  const { loadReportView } = load('reportViews', axios);
  assert.equal((await loadReportView('/api/reports/overview', { semester: '2' }, new AbortController().signal,
    { onSnapshot: data => snapshots.push(data.value) })).value, 'new');
  assert.deepEqual(snapshots, ['old', 'new']);
  assert.deepEqual(calls, Array(3).fill(['/api/reports/views/overview', { semester: '2' }]));
});

test('manual rebuild posts once and failure does not start an unbounded retry', async () => {
  let posts = 0, reads = 0;
  const axios = { post: async () => { posts++; }, get: async () => { reads++; return { data: { state: 'failed' } }; } };
  const { loadReportView } = load('reportViews', axios);
  await assert.rejects(loadReportView('/api/reports/overview', {}, new AbortController().signal, { rebuild: true }), /failed/);
  assert.equal(posts, 1); assert.equal(reads, 1);
});

test('aborting a scope change stops further view polling', async () => {
  let calls = 0; const controller = new AbortController();
  const { loadReportView } = load('reportViews', { get: async () => { calls++; controller.abort(); return { data: { state: 'preparing' } }; } });
  await assert.rejects(loadReportView('/api/reports/overview', {}, controller.signal), /Aborted/);
  assert.equal(calls, 1);
});

test('a failed update still delivers the last completed snapshot before reporting the error', async () => {
  const snapshots = [];
  const { loadReportView } = load('reportViews', { get: async () => ({ data: {
    state: 'failed', report_id: 'previous', data: { score: 7 },
  } }) });
  await assert.rejects(loadReportView('/api/reports/overview', {}, new AbortController().signal,
    { onSnapshot: data => snapshots.push(data.score) }), /failed/);
  assert.deepEqual(snapshots, [7]);
});

const reportId = 'a'.repeat(32), exportId = 'b'.repeat(64);
const status = (state = 'complete') => ({ state, export_id: exportId, report_id: reportId, kind: 'backlog-at-risk', format: 'xlsx' });
test('export request pins generation and filters, omits pagination, then reuses a completed file', async () => {
  const calls = [];
  const axios = { post: async (url, body) => { calls.push([url, clone(body)]); return { data: status() }; },
    get: async url => { calls.push(url); return { data: 'file' }; } };
  const { downloadReportResponse } = load('reportExports', axios);
  const result = await downloadReportResponse('/api/reports/backlog-at-risk/export',
    { report_id: reportId, semester: '2', segment: 'backlog', search: 'S1', page: 4, page_size: 6 }, new AbortController().signal);
  assert.equal(result.data, 'file');
  assert.deepEqual(calls, [['/api/reports/exports', { report_id: reportId, kind: 'backlog-at-risk', format: 'xlsx',
    retry: true, semester: 2, segment: 'backlog', search: 'S1' }], `/api/reports/exports/${exportId}/download`]);
});

test('exports reject missing or mismatched snapshots without a live-calculation fallback', async () => {
  let calls = 0;
  const axios = { post: async () => { calls++; return { data: { ...status(), report_id: 'wrong' } }; },
    get: async () => { throw new Error('Wrong file was requested'); } };
  const { downloadReportResponse } = load('reportExports', axios);
  await assert.rejects(downloadReportResponse('/api/reports/backlog-at-risk/export', {}), /completed saved report/);
  assert.equal(calls, 0);
  await assert.rejects(downloadReportResponse('/api/reports/backlog-at-risk/export', { report_id: reportId }), /does not match/);
});

test('queued exports poll to completion and failed exports stop with an actionable error', async () => {
  const replies = [status('running'), status('complete')], calls = [];
  const axios = { post: async () => ({ data: status('queued') }), get: async url => {
    calls.push(url); return { data: url.endsWith('/download') ? 'bytes' : replies.shift() };
  } };
  const { downloadReportResponse } = load('reportExports', axios);
  assert.equal((await downloadReportResponse('/api/reports/backlog-at-risk/export', { report_id: reportId })).data, 'bytes');
  assert.equal(calls.length, 3);
  axios.post = async () => ({ data: status('failed') });
  await assert.rejects(downloadReportResponse('/api/reports/backlog-at-risk/export', { report_id: reportId }), /retry/);
});

test('disabled flags preserve existing routes, including issued evidence packs', async () => {
  const calls = [], axios = { get: async url => { calls.push(url); return { data: 'legacy' }; } };
  const { downloadReportResponse } = load('reportExports', axios, false);
  await downloadReportResponse('/api/reports/attainment/export', {});
  await downloadReportResponse('/api/reports/packs/id/pdf', {});
  assert.deepEqual(calls, ['/api/reports/attainment/export', '/api/reports/packs/id/pdf']);
});
