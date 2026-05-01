# Corebase — Production Microservices Platform

A production-grade, scalable microservices platform demonstrating real-world SaaS infrastructure: Kubernetes orchestration, Terraform IaC, full CI/CD, DevSecOps gates, blue-green / canary rollouts, HPA autoscaling, observability (Prometheus + Grafana + Loki), chaos engineering, feature flags, and cost monitoring — plus a live web control plane to visualize all of it.

> **Live Control Plane**: a React + FastAPI dashboard that simulates the entire stack in-cluster. Every tile in the UI maps to a real production pattern and a real config file in this repo.

---

## Architecture

```
┌──────────┐   HTTPS   ┌─────────────────┐   mTLS   ┌────────────────────────────┐
│  Client  │──────────▶│  API Gateway    │─────────▶│  auth · user · payments ·  │
│  (SPA)   │           │  NGINX / Envoy  │          │  notifications             │
└──────────┘           └─────────────────┘          │   (Kubernetes Deployments) │
                              │                     └────────────────────────────┘
                              ▼                              │
                     ┌────────────────┐                      ▼
                     │ Prom + Grafana │               ┌──────────────┐
                     │ Loki · Alert   │               │ RDS · Redis  │
                     └────────────────┘               └──────────────┘
```

- 4 microservices, each independently deployable with its own Deployment, Service, HPA, and PDB
- API Gateway handles TLS, rate limiting, JWT auth, and routes `/api/{service}/*`
- Observability: Prometheus scrapes `/metrics`, Grafana dashboards, Loki for logs, Alertmanager for Slack/email/PagerDuty
- Persistent stores: Postgres (RDS Multi-AZ) + Redis (ElastiCache) + Kafka (MSK) for events

## Repo Layout

```
infrastructure/
├── docker/             Per-service Dockerfiles (multi-stage, non-root, distroless)
├── k8s/
│   ├── base/           Kustomize base manifests (Deployment, Service, HPA, PDB, NetworkPolicy)
│   └── overlays/       dev · staging · prod overlays
├── helm/               Umbrella Helm chart for one-shot installs
├── terraform/
│   ├── modules/        VPC · EKS · RDS · ALB reusable modules
│   └── envs/           dev · staging · prod backends (S3 + DynamoDB lock)
├── .github/workflows/  CI/CD: build → test → SAST → scan → dockerize → deploy + rollback
├── monitoring/         Prometheus rules, Grafana dashboards, Alertmanager routes
├── logging/            Loki + Promtail configs
├── chaos/              Chaos Mesh experiments (pod-kill, latency, partition)
├── load-test/          k6 scenarios for each service
└── security/           SonarQube + Trivy configs, .trivyignore, policies
```

## Highlights Recruiters Care About

- **Zero-downtime deploys**: Canary (10/25/50/100 % traffic shifts) + Blue-Green strategy live in `k8s/base/rollout.yaml`.
- **Security gates**: PRs **cannot merge** if `trivy image --severity CRITICAL` finds anything or Sonar quality gate fails — see `.github/workflows/ci.yml`.
- **Autoscaling**: HPA on CPU + custom metric (req/s per pod) — `k8s/base/hpa.yaml`.
- **Chaos tested**: Every release runs `chaos/pod-kill.yaml` against staging before prod.
- **Cost visibility**: Tagged resources, AWS Budgets, and per-env dashboards — `terraform/modules/vpc/main.tf` shows the tagging contract.
- **Feature flags**: percentage rollouts per environment (`curl /api/flags`).

## Run The Control Plane Locally

```bash
# Backend (FastAPI) — already running on 0.0.0.0:8001 via supervisor
# Frontend (React) — already running on :3000 via supervisor

# Open the preview URL to see the control plane dashboard.
```

## Apply Infra (real cluster)

```bash
# 1. Provision cloud resources
cd infrastructure/terraform/envs/prod
terraform init && terraform apply

# 2. Deploy microservices
cd ../../../k8s/overlays/prod
kubectl apply -k .

# 3. Install observability stack
helm install prom prometheus-community/kube-prometheus-stack -n monitoring --create-namespace
kubectl apply -f ../../monitoring/

# 4. Run a load test
k6 run ../../load-test/payments-smoke.js

# 5. Inject chaos
kubectl apply -f ../../chaos/pod-kill.yaml
```

## CI/CD Flow

```
git push ─▶ build ─▶ pytest ─▶ sonar + trivy ─▶ docker push ─▶ kubectl rollout
                                       │
                                       ├─ PR fails if critical CVEs found
                                       └─ auto-rollback if rollout unhealthy 5m
```

Rollback: `POST /api/pipelines/{id}/rollback` (or from the UI) restores the previous healthy image.

## Tech Stack

| Layer | Tech |
|---|---|
| Services | FastAPI · Pydantic · AsyncIO |
| Gateway | NGINX + Envoy filters |
| Orchestration | Kubernetes · Kustomize · Helm |
| Infra | Terraform + AWS (EKS · RDS · ElastiCache · ALB · S3) |
| CI/CD | GitHub Actions · SonarQube · Trivy · Cosign |
| Observability | Prometheus · Grafana · Loki · Alertmanager |
| Resilience | Chaos Mesh · k6 · HPA · PDB |
| Control Plane | React 19 · FastAPI · MongoDB · Claude Sonnet 4.5 |

## Live Dashboard Features

| Page | What it shows |
|---|---|
| **Overview** | Topology diagram with live status per service |
| **Services** | Invoke endpoints through the gateway, see routing (primary vs canary) |
| **Metrics** | RPS / P99 / error rate / pod count / CPU / mem — auto-refreshed |
| **Pipelines** | Trigger a CI/CD run with optional forced failure, inspect stages, rollback |
| **Deployments** | Slide traffic % between versions; promote canary |
| **Load Testing** | Run k6 scenarios and watch HPA scale pods |
| **Chaos** | Kill pods, inject latency, network partitions — auto-recovery |
| **Feature Flags** | CRUD + percentage rollouts per env |
| **Security** | SonarQube + Trivy findings table |
| **Cost** | Per-env breakdown by AWS category |
| **Logs / Alerts** | Live tail with filtering |
| **Copilot** | Claude-powered SRE assistant |

## License

MIT — use this as a portfolio/reference project. No warranty.

---
© Corebase Platform Team
