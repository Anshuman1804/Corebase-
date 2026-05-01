// Generates a clean, recruiter-friendly one-pager PDF summarising the Corebase
// platform. Uses jsPDF directly (no html2canvas) so the output is vector &
// lightweight — ideal to attach to job applications.

import { jsPDF } from "jspdf";

const COLORS = {
    bg: "#1A1B26",
    surface: "#24283B",
    border: "#414868",
    text: "#C0CAF5",
    dim: "#565F89",
    blue: "#7AA2F7",
    amber: "#FF9E64",
    green: "#9ECE6A",
    red: "#F7768E",
};

function hexFill(doc, hex) {
    const h = hex.replace("#", "");
    doc.setFillColor(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
}
function hexStroke(doc, hex) {
    const h = hex.replace("#", "");
    doc.setDrawColor(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
}
function hexText(doc, hex) {
    const h = hex.replace("#", "");
    doc.setTextColor(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
}

export async function generatePortfolioPDF({ topology }) {
    const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();

    // Background
    hexFill(doc, COLORS.bg);
    doc.rect(0, 0, W, H, "F");

    // Header bar
    hexFill(doc, COLORS.surface);
    doc.rect(0, 0, W, 72, "F");
    hexFill(doc, COLORS.blue);
    doc.rect(40, 24, 24, 24, "F");
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("Corebase", 76, 42);
    hexText(doc, COLORS.dim);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("PRODUCTION MICROSERVICES PLATFORM · PORTFOLIO ONE-PAGER", 76, 56);
    hexText(doc, COLORS.dim);
    doc.setFontSize(8);
    doc.text(new Date().toISOString().slice(0, 10), W - 40, 42, { align: "right" });

    let y = 100;

    // Intro
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("What is Corebase?", 40, y);
    y += 16;
    hexText(doc, COLORS.dim);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const intro = doc.splitTextToSize(
        "A production-grade platform simulating a fintech-scale SaaS. Four microservices (auth, user, payments, notifications) run behind an API gateway on Kubernetes, with full observability, CI/CD, DevSecOps gates, canary & blue-green rollouts, HPA autoscaling, chaos engineering, feature flags, and cost monitoring — built and operated end-to-end.",
        W - 80
    );
    doc.text(intro, 40, y);
    y += intro.length * 12 + 16;

    // Live metrics strip
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Live platform metrics", 40, y);
    y += 14;

    const rps = Math.round(topology?.gateway?.throughput || 0);
    const pods = (topology?.services || []).reduce((a, s) => a + s.pods, 0);
    const p99 = (topology?.services || []).length
        ? Math.round(topology.services.reduce((a, s) => a + s.p99, 0) / topology.services.length)
        : 0;
    const err = (topology?.services || []).length
        ? ((topology.services.reduce((a, s) => a + s.errorRate, 0) / topology.services.length) * 100).toFixed(2)
        : "0.00";

    const kpis = [
        { label: "Gateway throughput", value: `${rps}`, unit: "req/s", color: COLORS.blue },
        { label: "Pods running", value: `${pods}`, unit: "pods", color: COLORS.green },
        { label: "Avg P99 latency", value: `${p99}`, unit: "ms", color: COLORS.amber },
        { label: "Error rate", value: err, unit: "%", color: COLORS.red },
    ];
    const kpiW = (W - 80) / 4;
    kpis.forEach((k, i) => {
        const x = 40 + i * kpiW;
        hexStroke(doc, COLORS.border);
        hexFill(doc, COLORS.surface);
        doc.rect(x, y, kpiW - 8, 58, "FD");
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.text(k.label.toUpperCase(), x + 10, y + 14);
        hexText(doc, k.color);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(18);
        doc.text(k.value, x + 10, y + 38);
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(k.unit, x + 10, y + 50);
    });
    y += 78;

    // Services
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Microservices", 40, y);
    y += 14;
    const services = topology?.services || [];
    services.forEach((s) => {
        const statusColor = s.status === "healthy" ? COLORS.green : s.status === "degraded" ? COLORS.amber : COLORS.red;
        hexStroke(doc, COLORS.border);
        hexFill(doc, COLORS.surface);
        doc.rect(40, y, W - 80, 28, "FD");
        hexFill(doc, statusColor);
        doc.circle(54, y + 14, 3, "F");
        hexText(doc, COLORS.text);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text(s.name, 66, y + 17);
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(s.version, 160, y + 17);
        doc.text(`${s.pods} pods`, 230, y + 17);
        doc.text(`${Math.round(s.rps)} rps`, 300, y + 17);
        doc.text(`p99 ${Math.round(s.p99)}ms`, 370, y + 17);
        doc.text(`err ${(s.errorRate * 100).toFixed(2)}%`, 450, y + 17);
        hexText(doc, statusColor);
        doc.setFont("helvetica", "bold");
        doc.text(s.status.toUpperCase(), W - 90, y + 17);
        y += 32;
    });
    y += 12;

    // CI/CD pipeline visual
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("CI/CD pipeline", 40, y);
    y += 14;
    const stages = ["Build", "Test", "Security Scan", "Dockerize", "Deploy"];
    const stageW = (W - 80) / stages.length - 6;
    stages.forEach((st, i) => {
        const x = 40 + i * (stageW + 6);
        hexStroke(doc, COLORS.green);
        hexFill(doc, COLORS.surface);
        doc.rect(x, y, stageW, 40, "FD");
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.text(`STAGE ${i + 1}`, x + 6, y + 12);
        hexText(doc, COLORS.text);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text(st, x + 6, y + 26);
        hexText(doc, COLORS.green);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.text("SUCCESS", x + 6, y + 36);
    });
    y += 56;

    // Stack
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Tech stack", 40, y);
    y += 14;
    const stackRows = [
        ["Orchestration", "Kubernetes · Kustomize · Helm · Argo Rollouts"],
        ["Infra as Code", "Terraform (VPC · EKS · RDS · ALB) — dev / staging / prod"],
        ["CI/CD", "GitHub Actions · SonarQube · Trivy · Cosign · OPA"],
        ["Observability", "Prometheus · Grafana · Loki · Alertmanager · PagerDuty"],
        ["Resilience", "HPA · PDB · Chaos Mesh · k6 · canary / blue-green"],
        ["Services", "FastAPI · Pydantic · NGINX gateway · mTLS"],
    ];
    stackRows.forEach((row) => {
        hexText(doc, COLORS.blue);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text(row[0], 40, y);
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.text(row[1], 150, y);
        y += 14;
    });
    y += 8;

    // Highlights
    hexText(doc, COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Highlights", 40, y);
    y += 14;
    const highlights = [
        "Zero-downtime rollouts via canary (10 → 25 → 50 → 100 %) with Prometheus-driven analysis gates",
        "PRs blocked on CRITICAL Trivy CVEs and failing Sonar quality gate",
        "HPA on CPU + custom req/s per pod, validated with live k6 load tests",
        "Chaos experiments (pod-kill, latency, partition) run automatically in staging before prod",
        "Full tagging contract (Environment, CostCenter) — per-env cost dashboards + AWS Budgets",
        "AI SRE copilot (Claude Sonnet 4.5) grounded in the platform's own configs",
    ];
    highlights.forEach((h) => {
        hexText(doc, COLORS.amber);
        doc.setFont("helvetica", "bold");
        doc.text("›", 40, y);
        hexText(doc, COLORS.dim);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const lines = doc.splitTextToSize(h, W - 100);
        doc.text(lines, 54, y);
        y += lines.length * 11 + 3;
    });

    // Footer
    hexStroke(doc, COLORS.border);
    doc.line(40, H - 50, W - 40, H - 50);
    hexText(doc, COLORS.dim);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Designed, built, and operated by me · end-to-end. Full source: /app/infrastructure", 40, H - 30);
    doc.text("Live dashboard: Corebase Control Plane", W - 40, H - 30, { align: "right" });

    doc.save(`corebase-portfolio-${new Date().toISOString().slice(0, 10)}.pdf`);
}
