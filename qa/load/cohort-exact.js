// ทั้งรุ่น 1,500 คน สั่งจองพร้อมกัน 300 คน จบพอดีเมื่อครบทุกคน
export { studentFlow, staffFlow } from "./order-flow.js";

export const options = {
  scenarios: {
    cohort: {
      executor: "shared-iterations",
      exec: "studentFlow",
      vus: 300,
      iterations: 1500,
      maxDuration: "15m",
    },
    staff: { executor: "constant-vus", exec: "staffFlow", vus: 5, duration: "6m" },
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
