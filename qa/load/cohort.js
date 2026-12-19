// สถานการณ์จริง: นักเรียนทั้งรุ่น 1,500 คน แห่สั่งจองพร้อมกัน ครั้งละไม่เกิน 300 คน
export { studentFlow, staffFlow } from "./order-flow.js";

export const options = {
  scenarios: {
    cohort: {
      executor: "ramping-vus",
      exec: "studentFlow",
      startVUs: 0,
      stages: [
        { duration: "1m", target: 10 },
        { duration: "1m", target: 50 },
        { duration: "1m", target: 100 },
        { duration: "1m", target: 300 },
        { duration: "4m", target: 300 },
        { duration: "30s", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
    staff: { executor: "constant-vus", exec: "staffFlow", vus: 5, duration: "8m30s" },
  },
  thresholds: {
    flow_errors: ["rate<0.01"],
    t_login: ["p(95)<2000"],
    t_shop: ["p(95)<2000"],
    t_order: ["p(95)<2000"],
    t_pay: ["p(95)<2000"],
    http_req_failed: ["rate<0.01"],
  },
};
