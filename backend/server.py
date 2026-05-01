"""
Corebase — production-grade microservices platform simulation.
Single FastAPI app that simulates:
- API Gateway
- 4 microservices (auth, user, payments, notifications)
- Metrics collector (time-series)
- CI/CD pipeline runs
- Canary / Blue-Green deployments
- Load test runner
- Chaos engineering
- Feature flags
- Security scans
- Cost monitoring
- Centralized logs + alerts
- AI assistant (Claude Sonnet 4.5)
"""

from fastapi import FastAPI, APIRouter, HTTPException, Query
from fastapi.responses import FileResponse, PlainTextResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from pathlib import Path
from collections import deque
import os
import asyncio
import logging
import random
import time
import uuid
import math
import json
from datetime import datetime, timezone

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ------------------------------------------------------------------
# Setup
# ------------------------------------------------------------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Corebase Control Plane")
api = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("corebase")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ------------------------------------------------------------------
# In-memory state (simulation layer)
# ------------------------------------------------------------------
SERVICES = ["auth", "user", "payments", "notifications"]
ENVIRONMENTS = ["dev", "staging", "prod"]

# Metrics: for each service, ring buffer of {t, cpu, mem, rps, p99, errorRate, pods}
METRICS: Dict[str, deque] = {
    s: deque(maxlen=120) for s in SERVICES
}

# Live service state (controllable via chaos / load test)
SERVICE_STATE: Dict[str, Dict[str, Any]] = {
    s: {
        "status": "healthy",           # healthy | degraded | down
        "pods": 3,
        "min_pods": 2,
        "max_pods": 10,
        "base_rps": 50,
        "rps_multiplier": 1.0,         # boosted by load test
        "latency_injection_ms": 0,     # from chaos
        "error_injection": 0.0,        # 0.0–1.0
        "version": "v1.0.0",
    }
    for s in SERVICES
}

# Canary deployments: {service: {primary: {version, weight}, canary: {version, weight}}}
DEPLOYMENTS: Dict[str, Dict[str, Any]] = {
    s: {
        "primary": {"version": "v1.0.0", "weight": 100},
        "canary": {"version": None, "weight": 0},
        "strategy": "rolling",
    }
    for s in SERVICES
}

# Logs ring buffer
LOGS: deque = deque(maxlen=500)

# Alerts ring buffer
ALERTS: deque = deque(maxlen=100)

# Load test runs
LOAD_TESTS: List[Dict[str, Any]] = []

# Chaos experiments
CHAOS_EXPERIMENTS: List[Dict[str, Any]] = []

# Pipelines
PIPELINES: List[Dict[str, Any]] = []

# Seeded security scan
SECURITY_REPORT = {
    "generated_at": now_iso(),
    "sast": {
        "tool": "SonarQube",
        "bugs": 3,
        "vulnerabilities": 2,
        "code_smells": 17,
        "coverage": 87.4,
        "duplications": 1.2,
        "quality_gate": "passed",
    },
    "container_scan": {
        "tool": "Trivy",
        "scans": [
            {"image": "corebase/auth:v1.0.0", "critical": 0, "high": 2, "medium": 5, "low": 11},
            {"image": "corebase/user:v1.0.0", "critical": 0, "high": 1, "medium": 4, "low": 8},
            {"image": "corebase/payments:v1.0.0", "critical": 1, "high": 3, "medium": 6, "low": 9},
            {"image": "corebase/notifications:v1.0.0", "critical": 0, "high": 0, "medium": 3, "low": 6},
        ],
    },
    "findings": [
        {"id": "CVE-2024-12345", "severity": "critical", "service": "payments", "component": "openssl", "description": "Heap overflow in TLS handshake", "fixed_in": "3.0.13"},
        {"id": "CVE-2024-23456", "severity": "high", "service": "auth", "component": "pyjwt", "description": "Algorithm confusion on asymmetric keys", "fixed_in": "2.8.0"},
        {"id": "CVE-2024-34567", "severity": "high", "service": "auth", "component": "cryptography", "description": "NULL pointer deref in X.509", "fixed_in": "42.0.8"},
        {"id": "SNYK-PY-1111", "severity": "high", "service": "payments", "component": "requests", "description": "SSRF via redirects", "fixed_in": "2.32.0"},
        {"id": "SNYK-PY-2222", "severity": "medium", "service": "user", "component": "pymongo", "description": "Improper certificate validation", "fixed_in": "4.6.3"},
    ],
}

# Cost records
def _generate_cost():
    cats = ["Compute (EKS)", "Database (RDS)", "Load Balancer", "Storage (S3)", "Data Transfer", "Observability", "KMS / Secrets"]
    data = []
    base = {"dev": 180, "staging": 640, "prod": 3200}
    for env in ENVIRONMENTS:
        for c in cats:
            data.append({
                "env": env,
                "category": c,
                "cost_usd": round(base[env] * random.uniform(0.08, 0.28), 2),
            })
    return data

COSTS = _generate_cost()

# Feature flags will live in Mongo (collection: feature_flags)


# ------------------------------------------------------------------
# Helpers: metrics tick + logs + alerts
# ------------------------------------------------------------------
def _push_log(level: str, service: str, message: str, extra: Optional[Dict[str, Any]] = None):
    LOGS.append({
        "ts": now_iso(),
        "level": level,
        "service": service,
        "message": message,
        "trace_id": uuid.uuid4().hex[:8],
        **(extra or {}),
    })


def _push_alert(severity: str, service: str, title: str, description: str):
    ALERTS.append({
        "id": uuid.uuid4().hex,
        "ts": now_iso(),
        "severity": severity,
        "service": service,
        "title": title,
        "description": description,
        "status": "firing",
    })


async def _metrics_tick():
    """Produce a metrics sample for every service, run forever."""
    t = 0
    while True:
        t += 1
        for s in SERVICES:
            st = SERVICE_STATE[s]

            # RPS based on base + load test multiplier + noise
            rps = st["base_rps"] * st["rps_multiplier"] * (0.85 + random.random() * 0.3)

            # HPA: scale pods with load
            target_pods = min(st["max_pods"], max(st["min_pods"], int(math.ceil(rps / 40))))
            if target_pods > st["pods"]:
                st["pods"] = min(st["pods"] + 1, target_pods)  # scale up slowly
            elif target_pods < st["pods"]:
                st["pods"] = max(st["pods"] - 1, target_pods)

            # CPU / Memory usage proportional to load per pod
            load_per_pod = rps / max(1, st["pods"])
            cpu = min(98, 22 + load_per_pod * 1.4 + random.uniform(-5, 5))
            mem = min(95, 30 + load_per_pod * 0.8 + random.uniform(-3, 3))

            # Latency = base + injection + slight load component
            p99 = 30 + st["latency_injection_ms"] + load_per_pod * 0.6 + random.uniform(0, 15)

            # Error rate
            err = min(1.0, st["error_injection"] + max(0, (load_per_pod - 35) * 0.005))

            # Status transitions
            prev = st["status"]
            if err > 0.25 or cpu > 92:
                st["status"] = "degraded"
            elif err > 0.6:
                st["status"] = "down"
            else:
                st["status"] = "healthy"

            if prev != st["status"]:
                if st["status"] == "degraded":
                    _push_alert("warning", s, f"{s} degraded", f"Error rate {err:.1%}, CPU {cpu:.0f}%")
                    _push_log("WARN", s, f"service state → degraded (err={err:.2%}, cpu={cpu:.0f}%)")
                elif st["status"] == "down":
                    _push_alert("critical", s, f"{s} down", "Health checks failing")
                    _push_log("ERROR", s, "service state → DOWN, triggering on-call")
                elif st["status"] == "healthy":
                    _push_log("INFO", s, "service state → healthy")

            METRICS[s].append({
                "t": t,
                "ts": now_iso(),
                "cpu": round(cpu, 1),
                "mem": round(mem, 1),
                "rps": round(rps, 1),
                "p99": round(p99, 1),
                "errorRate": round(err, 4),
                "pods": st["pods"],
                "status": st["status"],
            })

        # Occasional gateway access logs
        if random.random() < 0.4:
            s = random.choice(SERVICES)
            code = random.choices([200, 201, 204, 400, 401, 404, 500], weights=[70, 8, 5, 5, 4, 5, 3])[0]
            _push_log(
                "INFO" if code < 400 else ("WARN" if code < 500 else "ERROR"),
                s,
                f"{random.choice(['GET','POST','PUT','DELETE'])} /api/gateway/{s}/... → {code}",
                {"status_code": code, "latency_ms": random.randint(8, 220)},
            )

        await asyncio.sleep(2)


# Seed deployment history log
_push_log("INFO", "gateway", "Corebase control plane booted")
for s in SERVICES:
    _push_log("INFO", s, f"{s} service pod scheduled on node ip-10-0-1-{random.randint(2, 50)}")


# ------------------------------------------------------------------
# Pydantic models
# ------------------------------------------------------------------
class FeatureFlag(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: uuid.uuid4().hex)
    key: str
    description: str = ""
    enabled: bool = False
    rollout_percent: int = 0
    environments: List[str] = Field(default_factory=lambda: ["dev", "staging", "prod"])
    updated_at: str = Field(default_factory=now_iso)


class FeatureFlagUpsert(BaseModel):
    key: str
    description: str = ""
    enabled: bool = False
    rollout_percent: int = 0
    environments: List[str] = Field(default_factory=lambda: ["dev", "staging", "prod"])


class PipelineTrigger(BaseModel):
    service: str
    commit: Optional[str] = None
    branch: str = "main"
    force_fail_stage: Optional[str] = None  # to demo rollback


class DeploymentUpdate(BaseModel):
    strategy: str  # rolling | blue-green | canary
    canary_version: Optional[str] = None
    canary_weight: Optional[int] = None


class LoadTestStart(BaseModel):
    service: str
    rps_multiplier: float = 5.0
    duration_seconds: int = 30


class ChaosAction(BaseModel):
    service: str
    action: str  # kill-pod | inject-latency | inject-errors | network-partition | recover
    latency_ms: Optional[int] = 200
    error_rate: Optional[float] = 0.4
    duration_seconds: Optional[int] = 20


class AIChatRequest(BaseModel):
    session_id: str
    message: str


# ------------------------------------------------------------------
# Root / health
# ------------------------------------------------------------------
@api.get("/")
async def root():
    return {"name": "Corebase Control Plane", "status": "ok", "ts": now_iso()}


@api.get("/health")
async def health():
    return {"status": "ok", "services": {s: SERVICE_STATE[s]["status"] for s in SERVICES}}


# ------------------------------------------------------------------
# Overview / Topology
# ------------------------------------------------------------------
@api.get("/topology")
async def topology():
    services = []
    for s in SERVICES:
        st = SERVICE_STATE[s]
        latest = METRICS[s][-1] if METRICS[s] else None
        services.append({
            "name": s,
            "status": st["status"],
            "pods": st["pods"],
            "version": st["version"],
            "rps": latest["rps"] if latest else 0,
            "p99": latest["p99"] if latest else 0,
            "errorRate": latest["errorRate"] if latest else 0,
        })
    return {
        "gateway": {"name": "api-gateway", "status": "healthy", "throughput": sum(s["rps"] for s in services)},
        "services": services,
        "databases": [
            {"name": "postgres-primary", "type": "RDS PostgreSQL", "status": "healthy"},
            {"name": "redis-cache", "type": "ElastiCache", "status": "healthy"},
            {"name": "mongo-events", "type": "DocumentDB", "status": "healthy"},
        ],
        "brokers": [
            {"name": "kafka-cluster", "type": "MSK (3 brokers)", "status": "healthy"},
        ],
    }


# ------------------------------------------------------------------
# API Gateway: proxy simulated requests to microservices
# ------------------------------------------------------------------
async def _invoke_service(service: str, method: str, path: str, body: Optional[dict] = None):
    if service not in SERVICES:
        raise HTTPException(404, f"Unknown service {service}")
    st = SERVICE_STATE[service]

    # simulate latency
    latency = 0.01 + random.uniform(0, 0.04) + (st["latency_injection_ms"] / 1000)
    await asyncio.sleep(latency)

    # simulate error injection / downtime
    if st["status"] == "down":
        raise HTTPException(503, f"{service} is DOWN")
    if random.random() < st["error_injection"]:
        raise HTTPException(500, f"{service} simulated error")

    # Canary / blue-green routing decision
    dep = DEPLOYMENTS[service]
    chosen = "primary"
    if dep["canary"]["weight"] > 0 and random.randint(0, 99) < dep["canary"]["weight"]:
        chosen = "canary"
    served_version = dep[chosen]["version"] or st["version"]

    # Actual "business logic"
    data = _mock_business_logic(service, method, path, body)

    _push_log("INFO", service, f"{method} {path} → 200 ({served_version})",
              {"latency_ms": int(latency * 1000), "status_code": 200, "version": served_version})
    return {
        "service": service,
        "method": method,
        "path": path,
        "version": served_version,
        "routed_via": chosen,
        "latency_ms": int(latency * 1000),
        "data": data,
    }


def _mock_business_logic(service: str, method: str, path: str, body: Optional[dict]):
    if service == "auth":
        if "login" in path:
            return {"token": uuid.uuid4().hex, "expires_in": 3600}
        if "verify" in path:
            return {"valid": True, "user_id": "u_" + uuid.uuid4().hex[:8]}
        return {"ok": True}
    if service == "user":
        if method == "GET":
            return {"id": "u_" + uuid.uuid4().hex[:8], "name": "Ada Lovelace", "email": "ada@corebase.io", "plan": "pro"}
        return {"created": True, "id": "u_" + uuid.uuid4().hex[:8]}
    if service == "payments":
        if "charge" in path:
            return {"charge_id": "ch_" + uuid.uuid4().hex[:12], "amount": body.get("amount", 4999) if body else 4999, "currency": "USD", "status": "captured"}
        return {"balance": 12499, "currency": "USD"}
    if service == "notifications":
        if method == "POST":
            return {"queued": True, "channel": body.get("channel", "email") if body else "email", "notif_id": "ntf_" + uuid.uuid4().hex[:10]}
        return {"unread": random.randint(0, 12)}
    return {"ok": True}


@api.get("/gateway/{service}/{path:path}")
async def gateway_get(service: str, path: str):
    return await _invoke_service(service, "GET", f"/{path}")


@api.post("/gateway/{service}/{path:path}")
async def gateway_post(service: str, path: str, body: Optional[Dict[str, Any]] = None):
    return await _invoke_service(service, "POST", f"/{path}", body or {})


# ------------------------------------------------------------------
# Metrics
# ------------------------------------------------------------------
@api.get("/metrics/{service}")
async def get_metrics(service: str):
    if service not in SERVICES:
        raise HTTPException(404, "unknown service")
    return list(METRICS[service])


@api.get("/metrics")
async def get_all_metrics():
    return {s: list(METRICS[s]) for s in SERVICES}


@api.get("/metrics/prometheus/scrape", response_class=PlainTextResponse)
async def prometheus_scrape():
    """Prometheus-style exposition format (demo)."""
    lines = ["# HELP core_rps Requests per second", "# TYPE core_rps gauge"]
    for s in SERVICES:
        if METRICS[s]:
            m = METRICS[s][-1]
            lines.append(f'core_rps{{service="{s}"}} {m["rps"]}')
            lines.append(f'core_p99_ms{{service="{s}"}} {m["p99"]}')
            lines.append(f'core_error_rate{{service="{s}"}} {m["errorRate"]}')
            lines.append(f'core_pods{{service="{s}"}} {m["pods"]}')
            lines.append(f'core_cpu{{service="{s}"}} {m["cpu"]}')
    return "\n".join(lines) + "\n"


# ------------------------------------------------------------------
# CI/CD Pipelines
# ------------------------------------------------------------------
PIPELINE_STAGES = ["build", "test", "security_scan", "dockerize", "deploy"]


@api.post("/pipelines/trigger")
async def trigger_pipeline(req: PipelineTrigger):
    if req.service not in SERVICES:
        raise HTTPException(400, "unknown service")
    run = {
        "id": uuid.uuid4().hex,
        "service": req.service,
        "branch": req.branch,
        "commit": req.commit or uuid.uuid4().hex[:7],
        "started_at": now_iso(),
        "status": "running",
        "stages": [{"name": st, "status": "pending", "started_at": None, "finished_at": None, "logs": []} for st in PIPELINE_STAGES],
    }
    PIPELINES.insert(0, run)
    asyncio.create_task(_run_pipeline(run["id"], req.force_fail_stage))
    return run


async def _run_pipeline(run_id: str, force_fail_stage: Optional[str] = None):
    run = next((r for r in PIPELINES if r["id"] == run_id), None)
    if not run:
        return
    overall_failed = False
    for stage in run["stages"]:
        stage["status"] = "running"
        stage["started_at"] = now_iso()
        await asyncio.sleep(random.uniform(2.5, 4.5))
        stage["logs"] = _pipeline_stage_logs(stage["name"], run["service"])
        fail = (force_fail_stage == stage["name"])
        if not fail and stage["name"] == "security_scan":
            # 15% chance of failing security scan based on seeded critical
            fail = run["service"] == "payments" and random.random() < 0.25
        if fail:
            stage["status"] = "failed"
            stage["finished_at"] = now_iso()
            run["status"] = "failed"
            overall_failed = True
            _push_alert("critical", run["service"], "Pipeline failed", f"Stage {stage['name']} failed on {run['commit']}")
            _push_log("ERROR", run["service"], f"pipeline {run['id'][:8]} failed at {stage['name']}")
            break
        stage["status"] = "success"
        stage["finished_at"] = now_iso()
    if not overall_failed:
        run["status"] = "success"
        run["finished_at"] = now_iso()
        SERVICE_STATE[run["service"]]["version"] = f"v1.0.{len(PIPELINES)}"
        _push_log("INFO", run["service"], f"pipeline {run['id'][:8]} completed → deployed {SERVICE_STATE[run['service']]['version']}")


def _pipeline_stage_logs(stage: str, service: str) -> List[str]:
    base = {
        "build": [
            f"[build] docker build -t corebase/{service}:ci .",
            "[build] layer 1/6 cached ✓",
            "[build] layer 6/6 built in 14.2s",
            "[build] image size: 92.4MB",
        ],
        "test": [
            "[test] pytest tests/ -n auto",
            "[test] 142 passed, 0 failed in 38.11s",
            "[test] coverage: 87.4% (gate >= 80%) ✓",
        ],
        "security_scan": [
            "[sast] sonarqube analysis...",
            "[sast] 0 bugs, 2 vulnerabilities, 17 code_smells",
            "[trivy] scanning corebase/" + service + ":ci",
            f"[trivy] CRITICAL: {0 if service != 'payments' else 1}, HIGH: 2, MEDIUM: 5",
        ],
        "dockerize": [
            f"[push] docker push registry.corebase.io/{service}:$(git rev-parse HEAD)",
            "[push] 8 layers pushed (62.1MB new)",
            "[sbom] cosign attest sbom.spdx.json",
        ],
        "deploy": [
            f"[deploy] kubectl set image deployment/{service} {service}=registry.corebase.io/{service}:v1.0.$BUILD",
            "[deploy] Waiting for rollout (replicas 3/3)...",
            "[deploy] rollout successful ✓",
            "[deploy] running smoke tests against canary (10%) ✓",
        ],
    }
    return base.get(stage, [])


@api.get("/pipelines")
async def list_pipelines(limit: int = 20):
    return PIPELINES[:limit]


@api.get("/pipelines/{run_id}")
async def get_pipeline(run_id: str):
    run = next((r for r in PIPELINES if r["id"] == run_id), None)
    if not run:
        raise HTTPException(404)
    return run


@api.post("/pipelines/{run_id}/rollback")
async def rollback_pipeline(run_id: str):
    run = next((r for r in PIPELINES if r["id"] == run_id), None)
    if not run:
        raise HTTPException(404)
    # find previous successful deploy for same service
    prev = next((r for r in PIPELINES if r["service"] == run["service"] and r["status"] == "success" and r["id"] != run_id), None)
    if not prev:
        raise HTTPException(400, "no previous successful deploy to rollback to")
    SERVICE_STATE[run["service"]]["version"] = f"v1.0.{len(PIPELINES) - PIPELINES.index(prev)}"
    _push_log("WARN", run["service"], f"rollback executed: {run['service']} → {SERVICE_STATE[run['service']]['version']}")
    _push_alert("warning", run["service"], "Rollback executed", f"Rolled back to commit {prev['commit']}")
    return {"rolled_back_to": prev["commit"], "version": SERVICE_STATE[run["service"]]["version"]}


# ------------------------------------------------------------------
# Deployments (canary / blue-green)
# ------------------------------------------------------------------
@api.get("/deployments")
async def list_deployments():
    return DEPLOYMENTS


@api.get("/deployments/{service}")
async def get_deployment(service: str):
    if service not in SERVICES:
        raise HTTPException(404)
    return DEPLOYMENTS[service]


@api.put("/deployments/{service}")
async def update_deployment(service: str, req: DeploymentUpdate):
    if service not in SERVICES:
        raise HTTPException(404)
    dep = DEPLOYMENTS[service]
    dep["strategy"] = req.strategy
    if req.strategy == "canary":
        if req.canary_version:
            dep["canary"]["version"] = req.canary_version
        if req.canary_weight is not None:
            w = max(0, min(100, req.canary_weight))
            dep["canary"]["weight"] = w
            dep["primary"]["weight"] = 100 - w
    elif req.strategy == "blue-green":
        if req.canary_version and dep["canary"]["version"] != req.canary_version:
            dep["canary"]["version"] = req.canary_version
        # for BG, 0 or 100
        dep["canary"]["weight"] = 100 if (req.canary_weight or 0) >= 50 else 0
        dep["primary"]["weight"] = 100 - dep["canary"]["weight"]
    else:
        # rolling resets
        dep["canary"] = {"version": None, "weight": 0}
        dep["primary"]["weight"] = 100
    _push_log("INFO", service, f"deployment strategy={dep['strategy']}, canary weight={dep['canary']['weight']}%")
    return dep


@api.post("/deployments/{service}/promote")
async def promote_canary(service: str):
    if service not in SERVICES:
        raise HTTPException(404)
    dep = DEPLOYMENTS[service]
    if not dep["canary"]["version"]:
        raise HTTPException(400, "no canary version to promote")
    dep["primary"]["version"] = dep["canary"]["version"]
    dep["primary"]["weight"] = 100
    dep["canary"] = {"version": None, "weight": 0}
    dep["strategy"] = "rolling"
    SERVICE_STATE[service]["version"] = dep["primary"]["version"]
    _push_log("INFO", service, f"canary promoted → {dep['primary']['version']}")
    _push_alert("info", service, "Canary promoted", f"{service} now serving {dep['primary']['version']} at 100%")
    return dep


# ------------------------------------------------------------------
# Load tests
# ------------------------------------------------------------------
@api.post("/load-tests")
async def start_load_test(req: LoadTestStart):
    if req.service not in SERVICES:
        raise HTTPException(400)
    run = {
        "id": uuid.uuid4().hex,
        "service": req.service,
        "multiplier": req.rps_multiplier,
        "duration_seconds": req.duration_seconds,
        "started_at": now_iso(),
        "status": "running",
    }
    LOAD_TESTS.insert(0, run)
    asyncio.create_task(_run_load_test(run))
    return run


async def _run_load_test(run):
    s = run["service"]
    SERVICE_STATE[s]["rps_multiplier"] = run["multiplier"]
    _push_log("INFO", s, f"load test started: ×{run['multiplier']} for {run['duration_seconds']}s")
    await asyncio.sleep(run["duration_seconds"])
    SERVICE_STATE[s]["rps_multiplier"] = 1.0
    run["status"] = "completed"
    run["finished_at"] = now_iso()
    _push_log("INFO", s, "load test finished, traffic restored")


@api.get("/load-tests")
async def list_load_tests():
    return LOAD_TESTS[:20]


# ------------------------------------------------------------------
# Chaos engineering
# ------------------------------------------------------------------
@api.post("/chaos")
async def trigger_chaos(req: ChaosAction):
    if req.service not in SERVICES:
        raise HTTPException(400)
    exp = {
        "id": uuid.uuid4().hex,
        "service": req.service,
        "action": req.action,
        "started_at": now_iso(),
        "status": "active",
        "params": req.model_dump(),
    }
    CHAOS_EXPERIMENTS.insert(0, exp)
    asyncio.create_task(_run_chaos(exp, req))
    return exp


async def _run_chaos(exp, req: ChaosAction):
    s = req.service
    st = SERVICE_STATE[s]
    action = req.action
    duration = req.duration_seconds or 20

    if action == "kill-pod":
        st["pods"] = max(st["min_pods"], st["pods"] - 1)
        _push_alert("warning", s, "Pod terminated", "Chaos experiment: pod killed")
        _push_log("WARN", s, "chaos: pod killed, HPA will recover")
    elif action == "inject-latency":
        st["latency_injection_ms"] = req.latency_ms or 200
        _push_alert("warning", s, "Latency injected", f"{st['latency_injection_ms']}ms added")
        _push_log("WARN", s, f"chaos: +{st['latency_injection_ms']}ms latency injected")
    elif action == "inject-errors":
        st["error_injection"] = max(0.0, min(1.0, req.error_rate or 0.4))
        _push_alert("critical", s, "Errors injected", f"{st['error_injection']:.0%} error rate")
        _push_log("ERROR", s, f"chaos: injecting {st['error_injection']:.0%} errors")
    elif action == "network-partition":
        st["status"] = "down"
        st["error_injection"] = 1.0
        _push_alert("critical", s, "Network partition", "Service unreachable")
        _push_log("ERROR", s, "chaos: network partition simulated")
    elif action == "recover":
        st["latency_injection_ms"] = 0
        st["error_injection"] = 0.0
        st["status"] = "healthy"
        _push_log("INFO", s, "chaos: recovery executed, service restored")
        exp["status"] = "recovered"
        exp["finished_at"] = now_iso()
        return
    else:
        raise HTTPException(400, f"unknown action {action}")

    await asyncio.sleep(duration)
    # auto-recover
    st["latency_injection_ms"] = 0
    st["error_injection"] = 0.0
    if st["status"] == "down":
        st["status"] = "healthy"
    exp["status"] = "auto-recovered"
    exp["finished_at"] = now_iso()
    _push_log("INFO", s, f"chaos: {action} auto-recovered after {duration}s")


@api.get("/chaos")
async def list_chaos():
    return CHAOS_EXPERIMENTS[:20]


# ------------------------------------------------------------------
# Feature flags (Mongo-backed)
# ------------------------------------------------------------------
FLAGS_COL = "feature_flags"


async def _seed_flags():
    count = await db[FLAGS_COL].count_documents({})
    if count == 0:
        seed = [
            FeatureFlag(key="new-checkout-flow", description="New unified checkout UI", enabled=True, rollout_percent=50),
            FeatureFlag(key="crypto-payments", description="Accept USDC via Stripe", enabled=False, rollout_percent=0),
            FeatureFlag(key="dark-mode-v2", description="Refreshed dashboard dark theme", enabled=True, rollout_percent=100),
            FeatureFlag(key="ai-receipt-parser", description="Claude-based receipt OCR", enabled=True, rollout_percent=25, environments=["dev", "staging"]),
            FeatureFlag(key="fraud-shield", description="New ML fraud scoring", enabled=False, rollout_percent=10, environments=["staging"]),
        ]
        await db[FLAGS_COL].insert_many([f.model_dump() for f in seed])


@api.get("/flags", response_model=List[FeatureFlag])
async def list_flags():
    docs = await db[FLAGS_COL].find({}, {"_id": 0}).to_list(200)
    return docs


@api.post("/flags", response_model=FeatureFlag)
async def upsert_flag(req: FeatureFlagUpsert):
    existing = await db[FLAGS_COL].find_one({"key": req.key}, {"_id": 0})
    if existing:
        update = req.model_dump()
        update["updated_at"] = now_iso()
        await db[FLAGS_COL].update_one({"key": req.key}, {"$set": update})
        existing.update(update)
        return existing
    new = FeatureFlag(**req.model_dump())
    await db[FLAGS_COL].insert_one(new.model_dump())
    _push_log("INFO", "flags", f"feature flag {new.key} created")
    return new


@api.delete("/flags/{key}")
async def delete_flag(key: str):
    res = await db[FLAGS_COL].delete_one({"key": key})
    if res.deleted_count == 0:
        raise HTTPException(404)
    return {"deleted": key}


# ------------------------------------------------------------------
# Security scan
# ------------------------------------------------------------------
@api.get("/security")
async def security_report():
    return SECURITY_REPORT


# ------------------------------------------------------------------
# Cost monitoring
# ------------------------------------------------------------------
@api.get("/costs")
async def get_costs():
    totals = {env: round(sum(c["cost_usd"] for c in COSTS if c["env"] == env), 2) for env in ENVIRONMENTS}
    return {"records": COSTS, "totals": totals, "currency": "USD", "period": "last_30d"}


# ------------------------------------------------------------------
# Logs
# ------------------------------------------------------------------
@api.get("/logs")
async def get_logs(service: Optional[str] = None, level: Optional[str] = None, limit: int = 200):
    items = list(LOGS)
    if service and service != "all":
        items = [x for x in items if x["service"] == service]
    if level and level != "all":
        items = [x for x in items if x["level"] == level]
    return items[-limit:][::-1]


# ------------------------------------------------------------------
# Alerts
# ------------------------------------------------------------------
@api.get("/alerts")
async def get_alerts():
    return list(ALERTS)[::-1]


@api.post("/alerts/{alert_id}/ack")
async def ack_alert(alert_id: str):
    for a in ALERTS:
        if a["id"] == alert_id:
            a["status"] = "acknowledged"
            return a
    raise HTTPException(404)


# ------------------------------------------------------------------
# Artifacts (infrastructure files)
# ------------------------------------------------------------------
INFRA_ROOT = Path("/app/infrastructure")


@api.get("/artifacts/tree")
async def artifacts_tree():
    def walk(p: Path):
        if p.is_file():
            return {"type": "file", "name": p.name, "path": str(p.relative_to(INFRA_ROOT)), "size": p.stat().st_size}
        return {
            "type": "dir",
            "name": p.name,
            "path": str(p.relative_to(INFRA_ROOT)) if p != INFRA_ROOT else "",
            "children": sorted([walk(c) for c in p.iterdir() if not c.name.startswith(".git")], key=lambda x: (x["type"] == "file", x["name"])),
        }
    if not INFRA_ROOT.exists():
        return {"type": "dir", "name": "infrastructure", "path": "", "children": []}
    return walk(INFRA_ROOT)


@api.get("/artifacts/file", response_class=PlainTextResponse)
async def artifacts_file(path: str = Query(...)):
    full = (INFRA_ROOT / path).resolve()
    if not str(full).startswith(str(INFRA_ROOT.resolve())):
        raise HTTPException(400, "path traversal")
    if not full.is_file():
        raise HTTPException(404)
    try:
        return full.read_text()
    except UnicodeDecodeError:
        return "<binary file>"


# ------------------------------------------------------------------
# AI assistant (Claude Sonnet 4.5)
# ------------------------------------------------------------------
@api.post("/assistant/chat")
async def assistant_chat(req: AIChatRequest):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM key not configured")

    system = (
        "You are Corebase Copilot, an expert SRE / DevOps assistant for a microservices platform "
        "(services: auth, user, payments, notifications) deployed on Kubernetes with Terraform IaC, "
        "Prometheus+Grafana, ELK, GitHub Actions CI/CD, SonarQube SAST, Trivy scanning, canary & blue-green deploys, "
        "HPA autoscaling, k6 load testing, and Chaos Mesh. "
        "Keep answers concise (under ~180 words), use bullet points when helpful, reference concrete tools/configs, "
        "and when suggesting changes mention the specific file path (e.g. k8s/base/hpa.yaml)."
    )
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=req.session_id,
        system_message=system,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    try:
        response = await chat.send_message(UserMessage(text=req.message))
        # Persist history
        await db.assistant_messages.insert_many([
            {"session_id": req.session_id, "role": "user", "content": req.message, "ts": now_iso()},
            {"session_id": req.session_id, "role": "assistant", "content": response, "ts": now_iso()},
        ])
        return {"reply": response, "session_id": req.session_id}
    except Exception as e:
        logger.exception("assistant error")
        raise HTTPException(500, f"assistant error: {e}")


@api.get("/assistant/history/{session_id}")
async def assistant_history(session_id: str):
    msgs = await db.assistant_messages.find({"session_id": session_id}, {"_id": 0}).sort("ts", 1).to_list(200)
    return msgs


# ------------------------------------------------------------------
# App lifecycle
# ------------------------------------------------------------------
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await _seed_flags()
    asyncio.create_task(_metrics_tick())
    # seed one successful pipeline per service for history
    for s in SERVICES:
        run = {
            "id": uuid.uuid4().hex,
            "service": s,
            "branch": "main",
            "commit": uuid.uuid4().hex[:7],
            "started_at": now_iso(),
            "finished_at": now_iso(),
            "status": "success",
            "stages": [{"name": st, "status": "success", "started_at": now_iso(), "finished_at": now_iso(), "logs": _pipeline_stage_logs(st, s)} for st in PIPELINE_STAGES],
        }
        PIPELINES.append(run)
    logger.info("Corebase startup complete")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
