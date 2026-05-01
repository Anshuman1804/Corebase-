# Corebase — PRD

## Original problem statement
Build a production-grade, scalable microservices platform that simulates a real-world SaaS application (fintech or e-commerce). Requirements: microservices (auth, user, payments, notifications), API Gateway, Docker, Kubernetes with namespaces, CI/CD pipeline (build → test → security scan → dockerize → deploy), Terraform IaC for 3 envs, Prometheus+Grafana monitoring, centralized logging (ELK/Loki), alerting (Slack/email), HPA autoscaling, load testing (k6/Locust), DevSecOps (SonarQube SAST, Trivy), blue-green/canary deployment, architecture diagrams, cost monitoring, feature flags, chaos engineering tests. Output a production-ready codebase + CI/CD config + recruiter-optimized README.

## User choices captured
- Format: Showcase web app + full infra artifacts (default)
- Real simulated microservices running in the control plane: yes
- Visual theme: design agent decides (Tokyo Night / Control Room)
- AI assistant: yes (Claude Sonnet 4.5 via Emergent LLM key)

## User personas
- Senior DevOps / SRE recruiter evaluating candidate skills
- Engineering hiring manager looking for production-grade thinking
- Platform engineering candidate demonstrating portfolio depth

## What's implemented (2026-02-13)
### Backend (/app/backend/server.py)
- 4 simulated microservices (auth, user, payments, notifications) proxied via API gateway endpoints
- Continuous background metrics tick (every 2s) for RPS, CPU, memory, P99, error rate, pods, with HPA simulation
- CI/CD pipeline runner (5 stages: build, test, security_scan, dockerize, deploy) with forced failure + rollback
- Canary / Blue-Green deployments with traffic-weight routing and promotion API
- Load test runner (multiplier + duration → drives HPA scale)
- Chaos engineering (kill-pod, inject-latency, inject-errors, network-partition, recover) with 20s auto-recovery
- Feature flags CRUD (MongoDB-backed) with per-env toggles + percentage rollout
- Security scan report (SonarQube + Trivy, 4 images, 5 CVEs)
- Cost monitoring (per env × category, $USD last 30d)
- Logs ring buffer (500 entries) with filtering
- Alerts feed with ack
- AI Copilot via Claude Sonnet 4.5 (emergentintegrations library)
- Infrastructure artifacts tree + file download

### Frontend (14 pages)
- Sidebar + header layout with live cluster health
- Overview — architecture SVG, live KPIs
- Services — invoke endpoints, see routing + latency
- Metrics — RPS / P99 / error / pods / CPU / mem charts per service
- Pipelines — trigger with optional forced failure, inspect stages, rollback
- Deployments — traffic slider, strategy selector, promote
- Load Testing — k6 scenario config + live charts
- Chaos — 5 experiment buttons
- Feature Flags — toggle + rollout + create/delete
- Security — SonarQube & Trivy + CVE table
- Cost — per-env stacked bars + prod pie
- Logs — live tail + service/level/query filters
- Alerts — feed with ack
- Artifacts — file tree + viewer + download
- AI Copilot — chat with Claude Sonnet 4.5, suggestion chips, persisted history

### Infrastructure artifacts (/app/infrastructure)
- Dockerfiles (service multi-stage distroless, gateway nginx)
- nginx gateway config (rate limiting, upstream routing, JSON access logs)
- K8s base: namespace, deployment, HPA (multi-metric), Argo Rollouts canary + analysis, PDB, NetworkPolicy, Ingress (ALB)
- K8s overlays: dev / staging / prod (Kustomize)
- Helm chart (umbrella) for microservices
- Terraform modules: VPC (public/private/db subnets, NAT, IGW), EKS (KMS-encrypted, multi-nodegroup, logs), RDS (Multi-AZ, perf-insights)
- Terraform envs: dev / staging / prod with S3 + DynamoDB lock backends
- GitHub Actions CI/CD (build → test → SAST → container-scan → dockerize → deploy-staging → smoke → chaos → deploy-prod + rollback-on-failure)
- Prometheus config + alert rules
- Alertmanager routing (PagerDuty + Slack oncall + email)
- Grafana dashboard JSON
- Loki + Promtail configs
- Chaos Mesh experiments (pod-kill, network latency, partition)
- k6 load test scripts
- SonarQube project properties + Trivy ignore + OPA policy

### Integration
- Emergent LLM key for Claude Sonnet 4.5 via emergentintegrations

## Next action items / backlog
- P1: add session management to AI Copilot (multiple chats, rename)
- P1: SLO budget burn-down chart on Overview
- P2: Multi-region failover visualization
- P2: Argo CD integration view for GitOps
- P2: Service mesh / tracing page (Jaeger spans)
- P2: k6 summary diff (before/after traffic shift)
