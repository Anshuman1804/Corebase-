import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export default function () {
  const r = http.get(`${__ENV.BASE_URL}/api/auth/session`);
  check(r, { '200': (x) => x.status === 200 });
}
