import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

export const options = {
  scenarios: {
    smoke: { executor: 'constant-vus', vus: 20, duration: '30s' },
    ramp:  { executor: 'ramping-vus', startVUs: 10, startTime: '30s',
             stages: [{ duration: '1m', target: 100 }, { duration: '2m', target: 200 }, { duration: '1m', target: 0 }] },
  },
  thresholds: {
    http_req_duration: ['p(99)<500', 'p(95)<250'],
    http_req_failed:   ['rate<0.02'],
  },
};

const failures = new Rate('custom_failures');

export default function () {
  const res = http.post(`${__ENV.BASE_URL || 'https://api.corebase.io'}/api/payments/charge`, JSON.stringify({
    amount: 4999, currency: 'USD', card_token: 'tok_visa',
  }), { headers: { 'Content-Type': 'application/json' } });

  const ok = check(res, {
    'status 200': (r) => r.status === 200,
    'has charge_id': (r) => !!r.json('charge_id'),
  });
  failures.add(!ok);
  sleep(0.2 + Math.random() * 0.6);
}
