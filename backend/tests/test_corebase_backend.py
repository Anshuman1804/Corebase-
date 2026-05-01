"""Corebase backend API tests — covers all endpoints per review_request."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://scalable-app-stack.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Root / Topology ----------
class TestRootTopology:
    def test_root_ok(self, client):
        r = client.get(f"{API}/")
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "ok"
        assert "ts" in d

    def test_topology(self, client):
        r = client.get(f"{API}/topology")
        assert r.status_code == 200
        d = r.json()
        assert "gateway" in d
        assert d["gateway"]["name"] == "api-gateway"
        names = {s["name"] for s in d["services"]}
        assert names == {"auth", "user", "payments", "notifications"}
        assert len(d["databases"]) >= 1
        assert len(d["brokers"]) >= 1


# ---------- Metrics ----------
class TestMetrics:
    def test_all_metrics_populate(self, client):
        # wait for metrics tick to produce samples
        time.sleep(3)
        r = client.get(f"{API}/metrics")
        assert r.status_code == 200
        data = r.json()
        for s in ["auth", "user", "payments", "notifications"]:
            assert s in data
            assert isinstance(data[s], list)
        # wait a bit more to ensure >1 sample
        time.sleep(3)
        r2 = client.get(f"{API}/metrics").json()
        assert any(len(r2[s]) > 1 for s in r2)

    @pytest.mark.parametrize("svc", ["auth", "user", "payments", "notifications"])
    def test_metrics_per_service(self, client, svc):
        r = client.get(f"{API}/metrics/{svc}")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_prometheus_scrape(self, client):
        r = client.get(f"{API}/metrics/prometheus/scrape")
        assert r.status_code == 200
        assert "text/plain" in r.headers.get("content-type", "")
        txt = r.text
        assert "orbit_rps" in txt
        assert 'service="auth"' in txt


# ---------- Gateway ----------
class TestGateway:
    def test_payments_charge(self, client):
        r = client.post(f"{API}/gateway/payments/charge", json={"amount": 4999})
        assert r.status_code == 200
        d = r.json()
        assert d["service"] == "payments"
        assert "charge_id" in d["data"]
        assert d["data"]["amount"] == 4999

    def test_user_me(self, client):
        r = client.get(f"{API}/gateway/user/me")
        assert r.status_code == 200
        d = r.json()
        assert d["service"] == "user"
        assert "email" in d["data"]


# ---------- CI/CD Pipelines ----------
class TestPipelines:
    def test_trigger_and_progress(self, client):
        r = client.post(f"{API}/pipelines/trigger", json={"service": "auth", "branch": "main"})
        assert r.status_code == 200
        run = r.json()
        assert run["status"] == "running"
        run_id = run["id"]
        # poll up to ~30s
        final = None
        for _ in range(20):
            time.sleep(2)
            p = client.get(f"{API}/pipelines/{run_id}").json()
            if p["status"] in ("success", "failed"):
                final = p
                break
        assert final is not None, "pipeline never completed"
        assert final["status"] == "success"

    def test_trigger_forced_fail_and_rollback(self, client):
        r = client.post(f"{API}/pipelines/trigger", json={"service": "payments", "force_fail_stage": "security_scan"})
        assert r.status_code == 200
        run_id = r.json()["id"]
        final = None
        for _ in range(20):
            time.sleep(2)
            p = client.get(f"{API}/pipelines/{run_id}").json()
            if p["status"] in ("success", "failed"):
                final = p
                break
        assert final is not None and final["status"] == "failed"
        # rollback
        rb = client.post(f"{API}/pipelines/{run_id}/rollback")
        assert rb.status_code == 200
        assert "rolled_back_to" in rb.json()


# ---------- Deployments ----------
class TestDeployments:
    def test_canary_and_promote(self, client):
        r = client.put(f"{API}/deployments/auth", json={"strategy": "canary", "canary_version": "v1.1.0", "canary_weight": 30})
        assert r.status_code == 200
        d = r.json()
        assert d["strategy"] == "canary"
        assert d["canary"]["version"] == "v1.1.0"
        assert d["canary"]["weight"] == 30
        assert d["primary"]["weight"] == 70

        pr = client.post(f"{API}/deployments/auth/promote")
        assert pr.status_code == 200
        d2 = pr.json()
        assert d2["primary"]["version"] == "v1.1.0"
        assert d2["primary"]["weight"] == 100
        assert d2["canary"]["weight"] == 0


# ---------- Load tests ----------
class TestLoadTest:
    def test_start_and_complete(self, client):
        r = client.post(f"{API}/load-tests", json={"service": "payments", "rps_multiplier": 5, "duration_seconds": 10})
        assert r.status_code == 200
        rid = r.json()["id"]
        time.sleep(13)
        lst = client.get(f"{API}/load-tests").json()
        match = next((x for x in lst if x["id"] == rid), None)
        assert match is not None
        assert match["status"] == "completed"


# ---------- Chaos ----------
class TestChaos:
    def test_inject_and_autorecover(self, client):
        r = client.post(f"{API}/chaos", json={"service": "auth", "action": "inject-errors", "error_rate": 0.4, "duration_seconds": 8})
        assert r.status_code == 200
        time.sleep(11)
        topo = client.get(f"{API}/topology").json()
        auth_svc = next(s for s in topo["services"] if s["name"] == "auth")
        assert auth_svc["status"] in ("healthy", "degraded")  # recovered


# ---------- Feature Flags ----------
class TestFlags:
    def test_seeded_and_crud(self, client):
        r = client.get(f"{API}/flags")
        assert r.status_code == 200
        flags = r.json()
        assert len(flags) >= 5
        for f in flags:
            assert "_id" not in f  # no mongo _id

        # upsert (create)
        up = client.post(f"{API}/flags", json={"key": "TEST_new_flag", "description": "x", "enabled": True, "rollout_percent": 50})
        assert up.status_code == 200
        assert up.json()["key"] == "TEST_new_flag"

        # upsert (update)
        up2 = client.post(f"{API}/flags", json={"key": "TEST_new_flag", "description": "updated", "enabled": False, "rollout_percent": 10})
        assert up2.status_code == 200
        assert up2.json()["enabled"] is False
        assert up2.json()["rollout_percent"] == 10

        # delete
        de = client.delete(f"{API}/flags/TEST_new_flag")
        assert de.status_code == 200
        flags2 = client.get(f"{API}/flags").json()
        assert not any(f["key"] == "TEST_new_flag" for f in flags2)


# ---------- Security / Costs / Logs / Alerts ----------
class TestMiscReports:
    def test_security(self, client):
        r = client.get(f"{API}/security")
        assert r.status_code == 200
        d = r.json()
        assert "sast" in d and "container_scan" in d and "findings" in d
        assert d["sast"]["tool"] == "SonarQube"
        assert len(d["findings"]) >= 1

    def test_costs(self, client):
        r = client.get(f"{API}/costs")
        assert r.status_code == 200
        d = r.json()
        assert "records" in d and "totals" in d
        for env in ["dev", "staging", "prod"]:
            assert env in d["totals"]

    def test_logs_filter(self, client):
        r = client.get(f"{API}/logs", params={"service": "auth", "level": "INFO", "limit": 50})
        assert r.status_code == 200
        logs = r.json()
        for log in logs:
            assert log["service"] == "auth"
            assert log["level"] == "INFO"

    def test_alerts_list_and_ack(self, client):
        # trigger an alert via chaos to ensure one exists
        client.post(f"{API}/chaos", json={"service": "user", "action": "inject-latency", "latency_ms": 500, "duration_seconds": 5})
        time.sleep(1)
        r = client.get(f"{API}/alerts")
        assert r.status_code == 200
        alerts = r.json()
        if alerts:
            aid = alerts[0]["id"]
            ack = client.post(f"{API}/alerts/{aid}/ack")
            assert ack.status_code == 200
            assert ack.json()["status"] == "acknowledged"


# ---------- Artifacts ----------
class TestArtifacts:
    def test_tree(self, client):
        r = client.get(f"{API}/artifacts/tree")
        assert r.status_code == 200
        d = r.json()
        assert d["type"] == "dir"
        assert "children" in d

    def test_file_read(self, client):
        # try the suggested path; fall back to first file in tree
        r = client.get(f"{API}/artifacts/file", params={"path": "docker/Dockerfile.service"})
        if r.status_code == 404:
            tree = client.get(f"{API}/artifacts/tree").json()

            def find_file(node):
                if node.get("type") == "file":
                    return node["path"]
                for c in node.get("children", []):
                    f = find_file(c)
                    if f:
                        return f
                return None
            p = find_file(tree)
            if not p:
                pytest.skip("No artifact files available")
            r = client.get(f"{API}/artifacts/file", params={"path": p})
        assert r.status_code == 200
        assert len(r.text) > 0


# ---------- AI Copilot ----------
class TestAssistant:
    def test_chat_and_history(self, client):
        r = client.post(
            f"{API}/assistant/chat",
            json={"session_id": "test-sid", "message": "What is our canary strategy?"},
            timeout=60,
        )
        assert r.status_code == 200, f"body: {r.text[:500]}"
        d = r.json()
        assert "reply" in d and isinstance(d["reply"], str) and len(d["reply"]) > 0
        h = client.get(f"{API}/assistant/history/test-sid")
        assert h.status_code == 200
        msgs = h.json()
        assert len(msgs) >= 2
        assert any(m["role"] == "user" for m in msgs)
        assert any(m["role"] == "assistant" for m in msgs)
