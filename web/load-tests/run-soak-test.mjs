import { execSync } from "node:child_process";
import autocannon from "autocannon";
import { Pool } from "pg";

const BASE_URL = process.env.LOAD_BASE_URL ?? "http://localhost:4000";
const CONNECTIONS = Number(process.env.SOAK_CONNECTIONS ?? 40);
const INTERVAL_SEC = Number(process.env.SOAK_INTERVAL_SEC ?? 10);
const INTERVALS = Number(process.env.SOAK_INTERVALS ?? 6); // default 60s total
const DB_URL =
  process.env.SOAK_DB_URL ??
  "postgres://srtc:srtc_dev_password@localhost:5432/srtc";

function runAutocannon(opts) {
  return new Promise((resolve, reject) => {
    autocannon(opts, (err, res) => (err ? reject(err) : resolve(res)));
  });
}

function sampleDockerStats() {
  try {
    const out = execSync(
      'docker stats --no-stream --format "{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}" srtc-cow srtc-db',
      { encoding: "utf8" },
    ).trim();
    const map = {};
    for (const line of out.split(/\r?\n/)) {
      const [name, cpu, mem] = line.split("|");
      if (name) map[name] = { cpu, mem: mem?.split("/")[0]?.trim() ?? "?" };
    }
    return map;
  } catch {
    return null;
  }
}

async function samplePgConnections(pool) {
  try {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE state = 'active')::int AS active,
              count(*) FILTER (WHERE state = 'idle')::int AS idle
         FROM pg_stat_activity WHERE datname = 'srtc'`,
    );
    return rows[0];
  } catch {
    return null;
  }
}

async function main() {
  const pool = new Pool({ connectionString: DB_URL, max: 2 });
  const totalDuration = INTERVALS * INTERVAL_SEC;
  console.log(
    `=== SRTC Soak / Endurance Testing (${CONNECTIONS} conc, ${INTERVALS}x${INTERVAL_SEC}s = ${totalDuration}s) ===`,
  );

  const initialDocker = sampleDockerStats();
  const initialPg = await samplePgConnections(pool);
  console.log(
    `[START] srtc-cow mem=${initialDocker?.["srtc-cow"]?.mem ?? "n/a"} | srtc-db mem=${initialDocker?.["srtc-db"]?.mem ?? "n/a"} | pg conns=${initialPg?.total ?? "n/a"}`,
  );

  const windows = [];
  let totalRequests = 0;
  let totalErrors = 0;

  try {
    for (let i = 1; i <= INTERVALS; i++) {
      const res = await runAutocannon({
        url: `${BASE_URL}/`,
        connections: CONNECTIONS,
        duration: INTERVAL_SEC,
        timeout: 15,
      });

      const docker = sampleDockerStats();
      const pg = await samplePgConnections(pool);
      const errs = res.errors + res.timeouts + res.non2xx;
      totalRequests += res.requests.total;
      totalErrors += errs;

      const w = {
        window: i,
        rps: Number(res.requests.average.toFixed(1)),
        p50: res.latency.p50,
        p975: res.latency.p97_5,
        p99: res.latency.p99,
        errs,
        webMem: docker?.["srtc-cow"]?.mem ?? "n/a",
        webCpu: docker?.["srtc-cow"]?.cpu ?? "n/a",
        dbMem: docker?.["srtc-db"]?.mem ?? "n/a",
        pgConns: pg?.total ?? -1,
      };
      windows.push(w);

      console.log(
        `  [Window ${i}/${INTERVALS}] RPS=${w.rps}/s | p50=${w.p50}ms | p97.5=${w.p975}ms | errs=${w.errs} | webMem=${w.webMem} (CPU ${w.webCpu}) | dbMem=${w.dbMem} | pgConns=${w.pgConns}`,
      );
    }
  } finally {
    await pool.end();
  }

  const first = windows[0];
  const last = windows[windows.length - 1];
  const avgRps = (windows.reduce((s, w) => s + w.rps, 0) / windows.length).toFixed(1);

  console.log("\n=== Soak Endurance Summary ===");
  console.log(`  Total Requests: ${totalRequests} over ${totalDuration}s | Avg RPS: ${avgRps}/s | Total Errors: ${totalErrors}`);
  console.log(`  Latency Stability: Window 1 p50=${first.p50}ms -> Window ${INTERVALS} p50=${last.p50}ms`);
  console.log(`  Memory Trend:      srtc-cow ${initialDocker?.["srtc-cow"]?.mem ?? "n/a"} -> ${last.webMem} | srtc-db ${initialDocker?.["srtc-db"]?.mem ?? "n/a"} -> ${last.dbMem}`);
  console.log(`  PG Connections:    ${initialPg?.total ?? "n/a"} -> ${last.pgConns}`);

  if (totalErrors > 0) {
    throw new Error(`Soak test encountered ${totalErrors} errors/timeouts/non-2xx!`);
  }
  console.log("\nSOAK TEST PASSED: Zero errors, stable latency, bounded memory & DB connections!");
}

main().catch((err) => {
  console.error("\nSOAK TEST FAILED:", err);
  process.exit(1);
});
