import autocannon from "autocannon";
import { Pool } from "pg";

const BASE_URL = process.env.LOAD_BASE_URL ?? "http://localhost:4000";
const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://srtc:srtc_dev_password@localhost:5432/srtc_test";

function runAutocannon(opts) {
  return new Promise((resolve, reject) => {
    autocannon(opts, (err, res) => (err ? reject(err) : resolve(res)));
  });
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function runHttpScenario(name, urlPath, connections, duration) {
  const res = await runAutocannon({
    url: `${BASE_URL}${urlPath}`,
    connections,
    duration,
  });

  const summary = {
    scenario: name,
    endpoint: urlPath,
    connections,
    durationSec: duration,
    totalRequests: res.requests.total,
    rpsAvg: Number(res.requests.average.toFixed(1)),
    p50Ms: res.latency.p50,
    p95Ms: res.latency.p97_5,
    p99Ms: res.latency.p99,
    maxMs: res.latency.max,
    status2xx: res["2xx"],
    non2xx: res.non2xx,
    errors: res.errors,
    timeouts: res.timeouts,
  };

  console.log(`\n[HTTP] ${name} (${connections} conc, ${duration}s) -> ${BASE_URL}${urlPath}`);
  console.log(
    `  Requests: ${summary.totalRequests} | Avg RPS: ${summary.rpsAvg}/s | 2xx: ${summary.status2xx} | Non-2xx: ${summary.non2xx} | Errors: ${summary.errors} | Timeouts: ${summary.timeouts}`,
  );
  console.log(
    `  Latency: p50=${summary.p50Ms}ms | p97.5=${summary.p95Ms}ms | p99=${summary.p99Ms}ms | max=${summary.maxMs}ms`,
  );

  if (summary.errors > 0 || summary.timeouts > 0 || summary.non2xx > 0) {
    throw new Error(`HTTP load scenario "${name}" had failures (errors=${summary.errors}, non2xx=${summary.non2xx}, timeouts=${summary.timeouts})`);
  }
  return summary;
}

async function runDbConcurrentOrderStress(orderCount = 100) {
  const pool = new Pool({
    connectionString: TEST_DB_URL,
    max: 20,
    options: "-c search_path=srtc,public",
  });

  try {
    await pool.query(`
      TRUNCATE TABLE
        pickup_item, pickup, receipt, payment, cash_session,
        order_status_history, order_item, "order", upload_file,
        auth_session, login_attempt, audit_log, notification, doc_counter
      RESTART IDENTITY CASCADE
    `);

    const { rows: applicants } = await pool.query(
      `SELECT a.id::int, a.academic_year_id::int, a.phone, cd.catalog_id::int, ay.hold_minutes::int
         FROM applicant a
         JOIN academic_year ay ON ay.id = a.academic_year_id AND ay.is_active
         JOIN catalog_department cd ON cd.department_id = a.department_id
         JOIN catalog c ON c.id = cd.catalog_id AND c.academic_year_id = a.academic_year_id AND c.is_active
        WHERE a.is_active
        ORDER BY a.id
        LIMIT $1`,
      [orderCount],
    );

    // Pre-fetch one valid catalog item per catalog
    const catalogIds = [...new Set(applicants.map((a) => a.catalog_id))];
    const { rows: items } = await pool.query(
      `SELECT DISTINCT ON (ci.catalog_id)
              ci.catalog_id::int, ci.id::int AS catalog_item_id, ci.unit_price,
              p.id::int AS product_id, p.name_th,
              (SELECT ps.label FROM product_size ps WHERE ps.product_id = p.id AND ps.is_active ORDER BY ps.sort_order LIMIT 1) AS size_label
         FROM catalog_item ci
         JOIN product p ON p.id = ci.product_id AND p.is_active
        WHERE ci.catalog_id = ANY($1::int[]) AND ci.is_active
        ORDER BY ci.catalog_id, ci.line_no`,
      [catalogIds],
    );
    const itemByCatalog = new Map(items.map((i) => [i.catalog_id, i]));

    const t0 = performance.now();
    const latencies = [];
    const orderNos = await Promise.all(
      applicants.map(async (app) => {
        const start = performance.now();
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const { rows: nr } = await client.query(`SELECT next_doc_no($1,'ORDER') AS no`, [app.academic_year_id]);
          const { rows: or } = await client.query(
            `INSERT INTO "order" (order_no, academic_year_id, applicant_id, catalog_id, status, contact_phone, expires_at)
             VALUES ($1,$2,$3,$4,'PENDING_PAYMENT',$5, now() + ($6 || ' minutes')::interval)
             RETURNING id, order_no`,
            [nr[0].no, app.academic_year_id, app.id, app.catalog_id, app.phone, app.hold_minutes],
          );
          const it = itemByCatalog.get(app.catalog_id);
          await client.query(
            `INSERT INTO order_item (order_id, catalog_item_id, product_id, product_name, size_label, qty, unit_price)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [or[0].id, it.catalog_item_id, it.product_id, it.name_th, it.size_label, 1, it.unit_price],
          );
          await client.query("COMMIT");
          latencies.push(performance.now() - start);
          return or[0].order_no;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      }),
    );
    const totalMs = performance.now() - t0;

    latencies.sort((a, b) => a - b);
    const uniqueOrderNos = new Set(orderNos);
    const tps = Number(((orderCount / totalMs) * 1000).toFixed(1));

    console.log(`\n[DB STRESS] ${orderCount} Concurrent Order Transactions (pool max=20, srtc_test)`);
    console.log(
      `  Succeeded: ${orderNos.length}/${orderCount} | Unique order_no: ${uniqueOrderNos.size}/${orderCount} | Total: ${totalMs.toFixed(0)}ms | Throughput: ${tps} orders/s`,
    );
    console.log(
      `  Tx Latency: p50=${percentile(latencies, 50).toFixed(1)}ms | p95=${percentile(latencies, 95).toFixed(1)}ms | p99=${percentile(latencies, 99).toFixed(1)}ms | max=${latencies[latencies.length - 1].toFixed(1)}ms`,
    );

    if (uniqueOrderNos.size !== orderCount) {
      throw new Error(`Duplicate order_no detected under concurrency: ${uniqueOrderNos.size} != ${orderCount}`);
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  console.log("=== SRTC Load Testing Suite ===");
  await runHttpScenario("Applicant Landing Page", "/", 50, 10);
  await runHttpScenario("Staff Login Page", "/staff/login", 50, 10);
  await runHttpScenario("Peak Rush Burst (100 concurrent)", "/", 100, 10);
  await runDbConcurrentOrderStress(100);
  console.log("\nALL LOAD TESTS PASSED SLA (0 errors, 0 deadlocks, 100% unique order_no)!");
}

main().catch((err) => {
  console.error("\nLOAD TEST FAILED:", err);
  process.exit(1);
});
