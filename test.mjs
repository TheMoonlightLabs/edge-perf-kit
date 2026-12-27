import test from 'node:test';
import assert from 'node:assert/strict';
import { benchmarkWorker } from './bench.mjs';

test('benchmarkWorker measures latency, throughput, bytes, and Cache-Control hints', async () => {
  const mockWorker = {
    async fetch() {
      return new Response(JSON.stringify({ ok: true, items: [1, 2, 3] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
      });
    },
  };
  const report = await benchmarkWorker(mockWorker, { pathname: '/health', iterations: 50, warmup: 5 });
  assert.equal(report.status, 200);
  assert.equal(report.iterations, 50);
  assert.equal(report.cache_control, 'public, max-age=300');
  assert.ok(report.req_per_sec > 0);
  assert.ok(report.p50_ms >= 0 && report.p95_ms >= report.p50_ms);
  assert.equal(report.hints.length, 0);
});

test('benchmarkWorker flags missing Cache-Control on GET routes', async () => {
  const uncachedWorker = {
    async fetch() {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  };
  const report = await benchmarkWorker(uncachedWorker, { pathname: '/presets', iterations: 20, warmup: 2 });
  assert.ok(report.hints.some((h) => h.includes('Cache-Control')));
});
