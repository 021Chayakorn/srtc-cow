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

async function runHttpStep(label, connections, duration) {
  const res = await runAutocannon({
    url: `${BASE_URL}/`,
    connections,
    duration,
    timeout: 15,
  });

  const errorRate =
    res.requests.total + res.errors + res.timeouts > 0
      ? (((res.errors + res.timeouts + res.non2xx) / (res.requests.total + res.errors + res.timeouts)) * 100).toFixed(2)
      : "0.00";

  console.log(`\n[HTTP STRESS] ${label} (${connections} conc, ${duration}s)`);
  console.log(
    `  Requests: ${res.requests.total} | Avg RPS: ${res.requests.average.toFixed(1)}/s | 2xx: ${res["2xx"]} | Non-2xx: ${res.non2xx} | Errors: ${res.errors} | Timeouts: ${res.timeouts} | ErrRate: ${errorRate}%`,
  );
  console.log(
    `  Latency: p50=${res.latency.p50}ms | p97.5=${res.latency.p97_5}ms | p99=${res.latency.p99}ms | max=${res.latency.max}ms`,
  );
  return res;
}

async function runDbStress() {
  const pool = new Pool({
    connectionString: TEST_DB_URL,
    max: 25,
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

    // 1) 500 concurrent orders from 500 different applicants
    const ORDER_COUNT = 500;
    const { rows: applicants } = await pool.query(
      `SELECT a.id::int, a.academic_year_id::int, a.phone, cd.catalog_id::int, ay.hold_minutes::int
         FROM applicant a
         JOIN academic_year ay ON ay.id = a.academic_year_id AND ay.is_active
         JOIN catalog_department cd ON cd.department_id = a.department_id
         JOIN catalog c ON c.id = cd.catalog_id AND c.academic_year_id = a.academic_year_id AND c.is_active
        WHERE a.is_active
        ORDER BY a.id
        LIMIT $1`,
      [ORDER_COUNT + 1],
    );

    const raceApplicant = applicants[ORDER_COUNT];
    const bulkApplicants = applicants.slice(0, ORDER_COUNT);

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
      bulkApplicants.map(async (app) => {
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
    const uniqueCount = new Set(orderNos).size;
    const tps = ((ORDER_COUNT / totalMs) * 1000).toFixed(1);

    console.log(`\n[DB STRESS 1] ${ORDER_COUNT} Simultaneous Orders (pool max=25, srtc_test)`);
    console.log(
      `  Succeeded: ${orderNos.length}/${ORDER_COUNT} | Unique order_no: ${uniqueCount}/${ORDER_COUNT} | Total: ${totalMs.toFixed(0)}ms | Throughput: ${tps} orders/s`,
    );
    console.log(
      `  Tx Latency: p50=${percentile(latencies, 50).toFixed(1)}ms | p95=${percentile(latencies, 95).toFixed(1)}ms | p99=${percentile(latencies, 99).toFixed(1)}ms | max=${latencies[latencies.length - 1].toFixed(1)}ms`,
    );
    if (uniqueCount !== ORDER_COUNT) throw new Error("Duplicate order_no under 500x concurrency!");

    // 2) Same-applicant race condition attack: 50 simultaneous attempts by the SAME applicant
    const RACE_ATTEMPTS = 50;
    const raceResults = await Promise.allSettled(
      Array.from({ length: RACE_ATTEMPTS }, async () => {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          // Same FOR UPDATE lock used in orders.ts
          await client.query(`SELECT id FROM applicant WHERE id = $1 FOR UPDATE`, [raceApplicant.id]);
          const { rows: existing } = await client.query(
            `SELECT order_no FROM "order" WHERE applicant_id = $1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW','PAID')`,
            [raceApplicant.id],
          );
          if (existing.length) throw new Error("DUPLICATE_ACTIVE_ORDER");
          const { rows: nr } = await client.query(`SELECT next_doc_no($1,'ORDER') AS no`, [raceApplicant.academic_year_id]);
          const { rows: or } = await client.query(
            `INSERT INTO "order" (order_no, academic_year_id, applicant_id, catalog_id, status, contact_phone, expires_at)
             VALUES ($1,$2,$3,$4,'PENDING_PAYMENT',$5, now() + ($6 || ' minutes')::interval)
             RETURNING order_no`,
            [nr[0].no, raceApplicant.academic_year_id, raceApplicant.id, raceApplicant.catalog_id, raceApplicant.phone, raceApplicant.hold_minutes],
          );
          await client.query("COMMIT");
          return or[0].order_no;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      }),
    );

    const won = raceResults.filter((r) => r.status === "fulfilled").length;
    const blocked = raceResults.filter((r) => r.status === "rejected").length;
    const { rows: dbCount } = await pool.query(`SELECT count(*)::int AS n FROM "order" WHERE applicant_id = $1`, [
      raceApplicant.id,
    ]);

    console.log(`\n[DB STRESS 2] Same-Applicant Race Condition (${RACE_ATTEMPTS} simultaneous clicks)`);
    console.log(`  Won: ${won} | Safely Blocked: ${blocked} | Actual DB Orders for Applicant: ${dbCount[0].n}`);

    if (won !== 1 || blocked !== RACE_ATTEMPTS - 1 || dbCount[0].n !== 1) {
      throw new Error(`Race condition invariant broken! won=${won}, blocked=${blocked}, dbCount=${dbCount[0].n}`);
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  console.log("=== SRTC Stress Testing Suite (Ramp-Up + Breaking Point + Recovery + Race Safety) ===");
  await runHttpStep("Step 1 — Elevated Load", 100, 8);
  await runHttpStep("Step 2 — Heavy Stress", 250, 8);
  await runHttpStep("Step 3 — Extreme Spike", 500, 8);
  const recovery = await runHttpStep("Step 4 — Post-Spike Recovery Check", 20, 5);
  if (recovery.errors > 0 || recovery.timeouts > 0 || recovery.non2xx > 0) {
    throw new Error("Server failed to recover cleanly after 500-connection spike!");
  }

  await runDbStress();
  console.log("\nSTRESS TEST COMPLETE: Server recovered cleanly & DB concurrency invariants held 100%!");
}

main().catch((err) => {
  console.error("\nSTRESS TEST FAILED:", err);
  process.exit(1);
});
