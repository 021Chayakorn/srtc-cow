import http from "k6/http";
import { check, sleep, fail } from "k6";
import { Trend, Rate, Counter } from "k6/metrics";
import { SharedArray } from "k6/data";
import exec from "k6/execution";

// รหัส Server Action ของ build ที่ทดสอบ (ดึงจากเบราว์เซอร์จริง)
const A_LOGIN = __ENV.A_LOGIN;
const A_ORDER = __ENV.A_ORDER;
const A_PAY = __ENV.A_PAY;
const A_STAFF_LOGIN = __ENV.A_STAFF_LOGIN;
const BASE = __ENV.BASE_URL || "http://host.docker.internal:3200";

const carts = new SharedArray("carts", () => JSON.parse(open("./carts.json")));

const loginT = new Trend("t_login", true);
const shopT = new Trend("t_shop", true);
const orderT = new Trend("t_order", true);
const payT = new Trend("t_pay", true);
const flowErrors = new Rate("flow_errors");
const ordersPlaced = new Counter("orders_placed");

export const options = {
  scenarios: {
    students: {
      executor: "ramping-vus",
      exec: "studentFlow",
      startVUs: 0,
      stages: [
        { duration: "3m", target: 10 },
        { duration: "3m", target: 50 },
        { duration: "3m", target: 100 },
        { duration: "3m", target: 300 },
        { duration: "15m", target: 300 },
        { duration: "30s", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
    staff: {
      executor: "constant-vus",
      exec: "staffFlow",
      vus: 5,
      duration: "27m30s",
    },
  },
  thresholds: {
    // เป้าหมาย: error < 1%, p95 < 2 วินาที (ไม่รวมอัปโหลด)
    flow_errors: ["rate<0.01"],
    "t_login": ["p(95)<2000"],
    "t_shop": ["p(95)<2000"],
    "t_order": ["p(95)<2000"],
    "t_pay": ["p(95)<2000"],
    "t_staff": ["p(95)<2000"],
    http_req_failed: ["rate<0.01"],
  },
};

const BOUNDARY = "----k6SrtcLoadTestBoundary";

/** ประกอบ multipart เอง เพราะ k6 ส่ง object เป็น urlencoded ซึ่ง Next ไม่รับ
 *  ต้องคุมลำดับฟิลด์ด้วย: ช่อง "0" ต้องอยู่ท้ายสุดเสมอ */
function actionBody(action, fields, withState) {
  const parts = [
    ["_1_$ACTION_REF_1", ""],
    ["_1_$ACTION_1:0", JSON.stringify({ id: action, bound: "$@1" })],
    ["_1_$ACTION_1:1", "[null]"],
    ["_1_$ACTION_KEY", `k${__VU}_${__ITER}`],
  ];
  for (const [k, v] of Object.entries(fields)) parts.push([`_1_${k}`, v]);
  parts.push(["0", withState === false ? JSON.stringify(["$K1"]) : JSON.stringify([null, "$K1"])]);

  let body = "";
  for (const [k, v] of parts) {
    body += `--${BOUNDARY}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`;
  }
  return body + `--${BOUNDARY}--\r\n`;
}

function actionHeaders(action, referer) {
  return {
    "Next-Action": action,
    Referer: referer,
    Origin: BASE,
    Accept: "text/x-component",
    "Content-Type": `multipart/form-data; boundary=${BOUNDARY}`,
  };
}

/** นักเรียนคนใหม่ทุกรอบ ไม่ซ้ำกันทั้งการทดสอบ (คนหนึ่งสั่งได้ใบเดียว) */
function nextApplicant() {
  if (__ENV.COHORT === "1") {
    // รายชื่อชุดเดียวกับของจริง: แผนกละ 58 คน รหัส <แผนก>90001..90058
    // ใช้ลำดับรวมของทั้งการทดสอบ เพื่อไม่ให้ VU สองตัวจับนักเรียนคนเดียวกัน
    const seq = exec.scenario.iterationInTest;
    const dept = carts[seq % carts.length];
    const n = 90001 + (Math.floor(seq / carts.length) % 58);
    return { code: `${dept.dept}${String(n).padStart(5, "0")}`, cart: dept.cart };
  }
  const offset = Number(__ENV.RUN_OFFSET || 0);
  const g = offset + (__VU - 1) * 600 + __ITER;
  const dept = carts[g % carts.length];
  const n = 500000 + Math.floor(g / carts.length);
  return { code: `${dept.dept}${String(n).padStart(6, "0")}`, cart: dept.cart };
}

export function studentFlow() {
  const jar = http.cookieJar();
  const who = nextApplicant();

  let r = http.get(`${BASE}/`, { tags: { step: "home" } });
  if (!check(r, { "หน้าแรก 200": (x) => x.status === 200 })) { flowErrors.add(1); return; }

  r = http.post(`${BASE}/`, actionBody(A_LOGIN, { code: who.code, phone: "0891234567" }), {
    headers: actionHeaders(A_LOGIN, `${BASE}/`), tags: { step: "login" },
  });
  loginT.add(r.timings.duration);
  if (!check(r, { "ล็อกอินสำเร็จ": (x) => x.status === 200 && !x.body.includes("ไม่พบรหัสผู้สมัคร") })) {
    flowErrors.add(1); return;
  }
  sleep(1 + Math.random() * 2); // ผู้ใช้อ่านหน้าจอ

  r = http.get(`${BASE}/shop`, { tags: { step: "shop" } });
  shopT.add(r.timings.duration);
  if (!check(r, { "หน้าสินค้า 200": (x) => x.status === 200 })) { flowErrors.add(1); return; }
  sleep(2 + Math.random() * 4); // เลือกของ/ไซซ์

  r = http.post(`${BASE}/shop`, actionBody(A_ORDER, { cart: JSON.stringify(who.cart) }), {
    headers: actionHeaders(A_ORDER, `${BASE}/shop`), tags: { step: "order" },
  });
  orderT.add(r.timings.duration);
  // placeOrderAction ใช้ redirect() → Next ส่งปลายทางมาในเฮดเดอร์
  const redir = r.headers["X-Action-Redirect"] || r.headers["x-action-redirect"] || "";
  const m = (redir + String(r.body)).match(/\/o\/(\d{2}-\d{6})/);
  if (__ENV.DEBUG === "1" && !m) {
    console.log("ORDER FAIL", r.status, JSON.stringify(r.headers), String(r.body).slice(0, 300));
  }
  if (!check(r, { "สั่งจองสำเร็จ": (x) => x.status === 200 && !!m })) { flowErrors.add(1); return; }
  ordersPlaced.add(1);
  const orderNo = m[1];
  sleep(1 + Math.random() * 2);

  r = http.post(`${BASE}/o/${orderNo}`, actionBody(A_PAY, { orderNo, method: "TRANSFER" }, false), {
    headers: actionHeaders(A_PAY, `${BASE}/o/${orderNo}`), tags: { step: "pay" },
  });
  payT.add(r.timings.duration);
  if (!check(r, { "เลือกวิธีชำระสำเร็จ": (x) => x.status === 200 })) { flowErrors.add(1); return; }

  r = http.get(`${BASE}/o/${orderNo}`, { tags: { step: "order_page" } });
  check(r, { "หน้าใบสั่งจอง 200": (x) => x.status === 200 }) || flowErrors.add(1);
  flowErrors.add(0);
  sleep(3 + Math.random() * 5);
}

const staffT = new Trend("t_staff", true);

/** เจ้าหน้าที่ 5 คนนั่งตรวจงาน: เข้าสู่ระบบแล้วรีเฟรชคิวสลิป/เงินสดไปเรื่อย ๆ */
export function staffFlow() {
  http.get(`${BASE}/staff/login`);
  let r = http.post(
    `${BASE}/staff/login`,
    actionBody(A_STAFF_LOGIN, { username: "teacher", password: "changeme" }),
    { headers: actionHeaders(A_STAFF_LOGIN, `${BASE}/staff/login`), tags: { step: "staff_login" } },
  );
  if (!check(r, { "เจ้าหน้าที่เข้าสู่ระบบได้": (x) => x.status === 200 })) flowErrors.add(1);

  for (let i = 0; i < 20; i++) {
    r = http.get(`${BASE}/staff?tab=slips`, { tags: { step: "staff_slips" } });
    staffT.add(r.timings.duration);
    check(r, { "คิวสลิป 200": (x) => x.status === 200 }) || flowErrors.add(1);
    sleep(3);
    r = http.get(`${BASE}/staff?tab=cash`, { tags: { step: "staff_cash" } });
    staffT.add(r.timings.duration);
    check(r, { "คิวเงินสด 200": (x) => x.status === 200 }) || flowErrors.add(1);
    sleep(3);
  }
}
