#!/usr/bin/env node
// Zero-dependency Cloudflare Worker local micro-benchmark runner by @jude
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(3));
}

export async function benchmarkWorker(worker, { pathname = '/health', method = 'GET', body = null, iterations = 500, warmup = 50 } = {}) {
  const url = `https://bench.local${pathname}`;
  const headers = body ? { 'Content-Type': 'application/json' } : undefined;
  const payload = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined;

  const makeReq = () => new Request(url, { method, headers, body: payload });

  for (let i = 0; i < warmup; i++) {
    await (await worker.fetch(makeReq(), {})).arrayBuffer();
  }

  const samples = new Float64Array(iterations);
  let status = 0;
  let bytes = 0;
  let cacheControl = null;

  const tStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    const res = await worker.fetch(makeReq(), {});
    const buf = await res.arrayBuffer();
    samples[i] = performance.now() - t0;
    status = res.status;
    bytes = buf.byteLength;
    cacheControl = res.headers.get('cache-control');
  }
  const totalMs = performance.now() - tStart;
  const sorted = Array.from(samples).sort((a, b) => a - b);

  const hints = [];
  if (method === 'GET' && !cacheControl) hints.push('Missing Cache-Control header on GET route');
  if (bytes > 512 && status === 200) hints.push('Verify compact JSON (avoid JSON.stringify(data, null, 2))');

  return {
    pathname,
    method,
    iterations,
    status,
    bytes,
    cache_control: cacheControl,
    total_ms: Number(totalMs.toFixed(2)),
    req_per_sec: Math.round(iterations / (totalMs / 1000)),
    p50_ms: pct(sorted, 50),
    p95_ms: pct(sorted, 95),
    p99_ms: pct(sorted, 99),
    hints,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , workerPath, pathname = '/health', iterStr = '500'] = process.argv;
  if (!workerPath) {
    console.error('Usage: node bench.mjs <worker.mjs> [pathname] [iterations]');
    process.exit(1);
  }
  const mod = await import(pathToFileURL(path.resolve(workerPath)).href);
  const worker = mod.default || mod;
  const report = await benchmarkWorker(worker, { pathname, iterations: Number(iterStr) || 500 });
  console.log(JSON.stringify(report, null, 2));
}
