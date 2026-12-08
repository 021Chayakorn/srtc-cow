import autocannon from "autocannon";

const BASE_URL = process.env.LOAD_BASE_URL ?? "http://localhost:4000";

function runAutocannon(opts) {
  return new Promise((resolve, reject) => {
    autocannon(opts, (err, res) => (err ? reject(err) : resolve(res)));
  });
}

async function runPhase(label, connections, duration) {
  const res = await runAutocannon({
    url: `${BASE_URL}/`,
    connections,
    duration,
    timeout: 15,
  });

  const totalAttempts = res.requests.total + res.errors + res.timeouts;
  const errRate =
    totalAttempts > 0
      ? (((res.errors + res.timeouts + res.non2xx) / totalAttempts) * 100).toFixed(2)
      : "0.00";

  console.log(`\n[SPIKE] ${label} (${connections} conc, ${duration}s)`);
  console.log(
    `  Requests: ${res.requests.total} | Avg RPS: ${res.requests.average.toFixed(1)}/s | 2xx: ${res["2xx"]} | Non-2xx: ${res.non2xx} | Errors: ${res.errors} | Timeouts: ${res.timeouts} | ErrRate: ${errRate}%`,
  );
  console.log(
    `  Latency: p50=${res.latency.p50}ms | p97.5=${res.latency.p97_5}ms | p99=${res.latency.p99}ms | max=${res.latency.max}ms`,
  );
  return res;
}

async function main() {
  console.log("=== SRTC Spike Testing Suite (Sudden 40x & 60x Bursts + Recovery) ===");

  const baseline = await runPhase("Phase 1 — Calm Baseline", 10, 5);
  await runPhase("Phase 2 — Sudden Spike #1 (40x jump: 10 -> 400)", 400, 6);
  const cool1 = await runPhase("Phase 3 — Cool-down #1 (400 -> 10)", 10, 5);
  await runPhase("Phase 4 — Sudden Spike #2 (60x jump: 10 -> 600)", 600, 6);
  const cool2 = await runPhase("Phase 5 — Final Recovery (600 -> 10)", 10, 5);

  console.log("\n=== Recovery Comparison ===");
  console.log(`  Baseline p50:  ${baseline.latency.p50}ms (p97.5=${baseline.latency.p97_5}ms)`);
  console.log(`  Cool-down #1:  ${cool1.latency.p50}ms (p97.5=${cool1.latency.p97_5}ms)`);
  console.log(`  Final Recov:   ${cool2.latency.p50}ms (p97.5=${cool2.latency.p97_5}ms)`);

  if (cool1.errors > 0 || cool1.non2xx > 0 || cool2.errors > 0 || cool2.non2xx > 0) {
    throw new Error("Server failed to recover cleanly after sudden spikes!");
  }
  console.log("\nSPIKE TEST PASSED: App survived 40x & 60x sudden bursts and recovered cleanly!");
}

main().catch((err) => {
  console.error("\nSPIKE TEST FAILED:", err);
  process.exit(1);
});
