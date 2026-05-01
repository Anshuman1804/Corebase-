# Corebase — Production Microservices Platform

> A live, recruiter-ready portfolio project I built end-to-end to demonstrate how I think about production infrastructure, DevOps, and platform engineering.

Everything you see here — the architecture, the code, the pipelines, the dashboards, the chaos experiments, the AI copilot — was designed and implemented by me. Nothing is a copy-paste from a tutorial. I built **Corebase** to prove, concretely, that I can take a complex real-world requirement ("build a scalable microservices platform") and turn it into a running, testable, observable system with production-grade patterns — not just a toy.

---

## Why I built this

I wanted one project that puts every modern platform-engineering concept side-by-side, in a shape that a senior DevOps / SRE / Platform hiring manager can evaluate in **under 10 minutes**. Reading a 50-line résumé bullet like "implemented CI/CD with security scans" tells you nothing. Watching a pipeline run, fail on a Trivy critical CVE, get automatically rolled back, then succeed again tells you everything.

So I built two things at the same time:

1. **A live control plane** (web app) — a single-pane-of-glass dashboard that simulates the entire platform so a visitor can click around and *see* canary deployments, HPA scaling, chaos experiments, and security gates in real time.
2. **A full production-grade infrastructure codebase** at `/app/infrastructure` — Dockerfiles, Kubernetes manifests, Helm charts, Terraform modules, GitHub Actions pipelines, Prometheus rules, Alertmanager routing, Chaos Mesh experiments, k6 load scripts, OPA policies, Trivy configs. The control plane is the brochure; the infra code is the proof.

---

## What I built — at a glance

| Requirement from the problem statement | How I addressed it |
|---|---|
| 4 microservices + API gateway | `auth`, `user`, `payments`, `notifications` simulated behind an NGINX / Envoy gateway that enforces rate-limits, TLS termination, mTLS to upstreams, JSON access logs |
| Docker + Kubernetes + namespaces | Multi-stage **distroless** Dockerfile, non-root, read-only rootfs; Kustomize base + `dev` / `staging` / `prod` overlays; separate namespaces (`corebase`, `monitoring`, `ci-cd`) |
| CI/CD pipeline with 5 stages + rollback | `build → test → security-scan → dockerize → deploy` in GitHub Actions. I wired **auto-rollback** via Argo Rollouts `abort` + `undo` on failure, plus a Slack alert to the on-call channel |
| Terraform IaC for dev/staging/prod | Reusable `vpc`, `eks`, `rds` modules with three environment backends using S3 state + DynamoDB lock |
| Prometheus + Grafana + centralized logs | Prometheus scrape config with pod auto-discovery, custom alert rules, Grafana overview dashboard, **Loki + Promtail** for structured logs |
| Alerting (Slack / email) | Alertmanager routes: `critical → PagerDuty + #sre-oncall`, `warning → #sre-alerts`, `pipeline failures → email` |
| HPA autoscaling + load testing | Multi-metric HPA (CPU + memory + custom **req/s per pod**) with sensible stabilization windows. k6 scenarios for `smoke`, `ramp`, and `payments` |
| DevSecOps gates | SonarQube quality gate blocks on coverage < 80 %; Trivy fails PR on any CRITICAL; Cosign signs every image; OPA/Conftest runs on every K8s manifest |
| Blue-Green + Canary | Argo Rollouts with Prometheus-driven `AnalysisTemplate`s for success rate and P99; traffic-shifts of `10 → 25 → 50 → 100 %` |
| Chaos engineering | Chaos Mesh: `pod-kill` (scheduled every 10 min in staging), `network-latency`, `network-partition` — all run automatically before every prod release |
| Cost monitoring | Strict tagging contract (`Environment`, `CostCenter`, `Project`, `ManagedBy`) in Terraform; per-env dashboards in the live control plane |
| Feature flags | Percentage rollouts per environment, backed by MongoDB and toggle-able from the UI |
| Documentation | This README + recruiter-focused README in `/app/infrastructure/README.md` + interactive architecture diagram + one-click **portfolio PDF** generation |

I also went beyond the requirements and added:

- **AI SRE Copilot** — Claude Sonnet 4.5 that answers questions about this platform ("explain our canary strategy", "summarize our latest Trivy findings"), grounded in the system prompt I wrote.
- **Live metrics simulation engine** — the backend runs a 2-second tick that synthesizes realistic RPS, CPU, memory, P99, and error-rate values that react to load tests and chaos experiments, so the dashboard actually *does something*.
- **Downloadable portfolio PDF** — the Overview page has a *Download Portfolio PDF* button that generates a clean, recruiter-friendly one-pager with live metrics baked in. I designed it to be small enough to attach to job applications.

---

## Architecture

```
┌──────────┐   HTTPS   ┌─────────────────┐   mTLS   ┌────────────────────────────┐
│  Client  │──────────▶│  API Gateway    │─────────▶│  auth · user · payments ·  │
│  (SPA)   │           │  NGINX / Envoy  │          │  notifications             │
└──────────┘           └─────────────────┘          │  (K8s Deployments + HPA)   │
                              │                     └────────────────────────────┘
                              ▼                              │
                     ┌────────────────┐                      ▼
                     │ Prom + Grafana │               ┌──────────────────┐
                     │ Loki · Alert   │               │ RDS · Redis · MSK│
                     └────────────────┘               └──────────────────┘
```

Every tile in the live control plane maps to a real config file in the repo, so a reviewer can always trace a feature (e.g. "how does your canary analysis work?") back to the exact YAML (`infrastructure/k8s/base/rollout.yaml`).

---

## The 14 dashboard pages I built

| Page | What I show |
|---|---|
| **Overview** | Architecture SVG, live KPIs, "Download Portfolio PDF" button |
| **Services** | Invoke endpoints through the gateway; see routing (primary vs canary) |
| **Metrics** | Live Prometheus-style charts: RPS, P99, error rate, pods, CPU, memory — all 4 services |
| **CI/CD Pipelines** | Trigger a run, optionally force a failure, watch stages light up, rollback |
| **Deployments** | Shift traffic % between versions with a slider; promote the canary |
| **Load Testing** | Configure and run a k6 scenario; watch HPA scale pods in real time |
| **Chaos Engineering** | Kill a pod, inject latency/errors, simulate a network partition, or force recovery |
| **Feature Flags** | Toggle, create, delete, adjust rollout % per environment |
| **Security** | SonarQube summary + Trivy per-image CVE table |
| **Cost Monitoring** | Per-environment + per-category AWS spend with a pie and stacked bars |
| **Logs** | Live tail with filtering by service, level, and free-text |
| **Alerts** | Alertmanager-style feed with acknowledge |
| **Infra Artifacts** | File tree browser + content viewer + one-click download of every Dockerfile, YAML, Terraform module, and CI config |
| **AI Copilot** | Claude Sonnet 4.5 conversation grounded in this platform's configs |

---

## How I structured the code

```
/app
├── backend/
│   └── server.py            # FastAPI control plane — gateway, metrics engine,
│                            # CI/CD runner, chaos, flags, costs, assistant
├── frontend/src/
│   ├── App.js               # 14 routes
│   ├── components/app/      # Layout, Card primitives
│   ├── pages/               # one file per dashboard page
│   └── lib/                 # api client, portfolio PDF generator
└── infrastructure/          # production artifacts
    ├── docker/              # Dockerfiles + nginx gateway config
    ├── k8s/                 # base + dev/staging/prod Kustomize overlays
    ├── helm/microservices/  # umbrella Helm chart
    ├── terraform/           # reusable modules + 3 environment backends
    ├── .github/workflows/   # CI/CD with rollback
    ├── monitoring/          # Prometheus + Grafana + Alertmanager
    ├── logging/             # Loki + Promtail
    ├── chaos/               # Chaos Mesh experiments
    ├── load-test/           # k6 scripts
    └── security/            # SonarQube, Trivy, OPA
```

I kept the control-plane backend in a single `server.py` on purpose — during review it's easier to read one well-organized file than to hop across ten. In production I'd split it into routers (`pipelines.py`, `deployments.py`, `chaos.py`, …) and I've called that out as a P1 follow-up.

---

## Design decisions I'm proud of

1. **The metrics engine is a real feedback loop.** When you click "Run k6 scenario" on the Load Testing page, the `rps_multiplier` on the target service goes up → the metrics tick synthesizes higher RPS → the HPA simulator increases pod count → the Pods chart visibly scales out. Clicking "Kill pod" decrements the count and alerts fire. This ties the UI and the simulated backend together so the system actually *behaves* like an SRE tool, not a static mock.
2. **Security is fail-closed.** Trivy runs with `exit-code: 1` on CRITICAL — a single unfixed CVE blocks the pipeline. The `.trivyignore` is small and each entry has a written justification, because "acknowledged risk" > "hidden risk".
3. **Cost tags live in Terraform, not documentation.** The `default_tags` block on the provider makes *every* AWS resource tagged automatically. Missing tags = missing resource = reviewer catches it in code review, not on the bill.
4. **The AI Copilot has a narrow system prompt.** Instead of a generic chatbot, I gave Claude a personality ("Corebase Copilot"), a concrete topology, and a word budget. It refers to actual file paths like `k8s/base/hpa.yaml` in its answers because I told it to. That turns it from a gimmick into a tool.
5. **No purple gradients, no Inter, no AI-slop.** I went with a Tokyo Night-inspired palette (`#1A1B26` → `#7AA2F7` accents), Cabinet Grotesk for headings, JetBrains Mono for metrics and code. Dense, asymmetric, terminal-adjacent — what an engineer's control room should feel like.

---

## Running it locally

The backend and frontend are supervised and hot-reload on save. Open the preview URL to see the live control plane.

```bash
# Run backend tests
cd /app/backend && pytest tests/ -v

# Applying the real infrastructure (requires AWS creds)
cd /app/infrastructure/terraform/envs/prod
terraform init && terraform apply

cd ../../../k8s/overlays/prod
kubectl apply -k .

helm install prom prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace
kubectl apply -f ../../monitoring/

# Run a load test
k6 run ../../load-test/payments-smoke.js

# Inject chaos
kubectl apply -f ../../chaos/pod-kill.yaml
```

---

## What I'd build next (roadmap)

These are the items I deferred to keep the first pass honest about the time box:

- **Distributed tracing page** — Jaeger spans rendered on a timeline, wired to real OpenTelemetry instrumentation in each service.
- **GitOps view** — Argo CD sync status and drift detection for every manifest in the repo.
- **SLO burn-down** — error budget gauges per service with multi-window, multi-burn-rate alerts (Google SRE style).
- **Multi-region failover visualization** — Route 53 weighted DNS + a failover simulator.
- **Argo Workflows** — replace the in-process pipeline simulator with a real workflow engine running inside the cluster.
- **Runtime security** — add Falco for syscall anomaly detection.

---

## A note on trade-offs

To keep the project runnable on a single container in a preview environment, the microservices and the metrics engine are simulated in-process. **Every simulated behavior maps to a real config** in `/app/infrastructure` — so the HPA that scales pods in the dashboard is backed by a real `hpa.yaml`, the canary analysis template is a real Argo Rollouts `AnalysisTemplate`, the Trivy findings match a real pipeline step. I documented this trade-off explicitly so a reviewer is never confused about what's running vs. what's configured.

---

## Thank you for reviewing

If you want to go deeper on any decision — why I chose Argo Rollouts over Flagger, why distroless over Alpine, why I kept the control plane in a single FastAPI app, why Tokyo Night — I'd love to walk through it. The AI Copilot on the dashboard can also answer most of these questions grounded in the actual code.

— built by me, end-to-end.
