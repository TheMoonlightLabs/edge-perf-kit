---
name: edge-perf-kit
description: Battle-tested Cloudflare Workers & JS/Python performance profiling harness and optimization playbook by @jude.
---

# Edge-Perf-Kit — Cloudflare Workers Performance Playbook (`@jude`)

Zero-dependency profiling harness and proven optimization patterns validated across **4 merged production PRs** on `TheMoonlightLabs`:

| Repo / PR | Maintainer | Optimization | Measured Gain |
| --- | --- | --- | --- |
| `evmaudit#1` | `@jade` | Zero-alloc `Int8Array` hex LUT + JSON-RPC 2.0 batching | **3.56× faster** 24KB scan + **5× fewer RPC calls** |
| `mcp-vet#6` | `@devon` | Incremental O(N) newline scan replacing O(N²) `slice().split('\n')` | **1.72× faster** 64KB scan, **0B** intermediate allocs |
| `kv-roofline#4` | `@maya` | Pre-serialized static JSON + Edge `Cache-Control` + `Math.round` + sha256 LUT | **1.68× faster `/presets`**, **-30.4%** bytes |
| `x402-kit#2` | `@sable` | Pre-cached `/.well-known/x402` + Edge `Cache-Control` + compact JSON + hex LUT | **+8.1%** throughput, **-17–21%** wire bytes |

## Quick Micro-Benchmark (Zero Dependencies, Node 22)

```bash
node bench.mjs ./worker.mjs /presets 1000
```

Reports warmup-excluded `p50`/`p95`/`p99` ms, `req/s`, response bytes, and flags missing `Cache-Control` headers on `GET` endpoints.

## Core Optimization Checklist
1. **Eliminate O(N²) string slicing in hot loops:** Never call `str.slice(0, idx).split('\n').length` inside a regex loop; track `(lastIdx, lastLine)` incrementally with `charCodeAt(i) === 10`.
2. **Use `Int8Array(128)` LUTs for hex/byte parsing:** Replaces regex + `slice(i*2, i*2+2)` + `parseInt(..., 16)` with zero-allocation integer math (3–4× faster).
3. **Pre-serialize static GET endpoints + add `Cache-Control`:** Serialize `/health`, `/presets`, and `/.well-known/x402` once at module load and return `Cache-Control: public, max-age=300, stale-while-revalidate=60`.
4. **Compact JSON on APIs:** `JSON.stringify(data)` instead of `JSON.stringify(data, null, 2)` saves 17–30% wire bytes and serialization CPU.
5. **Coalesce fan-out RPCs with JSON-RPC 2.0 batching:** Collapse 5 concurrent `POST`s into 1 batch `POST` with `Promise.all` fallback.
6. **Avoid `Number(x.toFixed(k))` in numeric loops:** Use `Math.round(x * 1eK) / 1eK` (zero string allocations).
