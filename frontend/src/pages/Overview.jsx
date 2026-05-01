import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Metric, StatusPill, Button } from "../components/app/Card";
import { ArrowsLeftRight, CloudCheck, Database, Lightning, ShieldCheck, DownloadSimple } from "@phosphor-icons/react";
import { generatePortfolioPDF } from "../lib/portfolioPdf";
import { toast } from "sonner";

export default function Overview() {
    const [topology, setTopology] = useState(null);
    const [metrics, setMetrics] = useState({});

    useEffect(() => {
        const tick = async () => {
            try {
                const [t, m] = await Promise.all([endpoints.topology(), endpoints.metrics()]);
                setTopology(t);
                setMetrics(m);
            } catch {}
        };
        tick();
        const id = setInterval(tick, 3000);
        return () => clearInterval(id);
    }, []);

    const totalRps = topology ? Math.round(topology.gateway.throughput) : 0;
    const totalPods = topology ? topology.services.reduce((a, s) => a + s.pods, 0) : 0;
    const avgP99 = topology && topology.services.length
        ? Math.round(topology.services.reduce((a, s) => a + s.p99, 0) / topology.services.length)
        : 0;
    const errRate = topology && topology.services.length
        ? (topology.services.reduce((a, s) => a + s.errorRate, 0) / topology.services.length) * 100
        : 0;

    return (
        <div data-testid="page-overview">
            <PageHeader
                title="Mission Control"
                description="Live topology of the Corebase microservices platform. Four services behind an API gateway, with autoscaling, observability, security gates, and blue-green/canary rollouts."
                testid="overview-header"
                actions={
                    <Button
                        onClick={async () => {
                            try {
                                await generatePortfolioPDF({ topology });
                                toast.success("Portfolio PDF downloaded");
                            } catch (e) {
                                toast.error("PDF generation failed: " + e.message);
                            }
                        }}
                        data-testid="download-portfolio-btn"
                    >
                        <DownloadSimple size={12} className="inline mr-1" />
                        Download Portfolio PDF
                    </Button>
                }
            />

            {/* Top metrics strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 border-b border-[#414868]">
                <div className="p-6 border-r border-[#414868]">
                    <Metric testid="metric-throughput" label="Gateway Throughput" value={totalRps} unit="req/s" trend="↑ live" />
                </div>
                <div className="p-6 border-r border-[#414868]">
                    <Metric testid="metric-pods" label="Pods Running" value={totalPods} unit="pods" />
                </div>
                <div className="p-6 border-r border-[#414868]">
                    <Metric testid="metric-p99" label="Avg P99 Latency" value={avgP99} unit="ms" />
                </div>
                <div className="p-6">
                    <Metric testid="metric-err" label="Error Rate" value={errRate.toFixed(2)} unit="%" />
                </div>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Architecture Diagram */}
                <Card className="lg:col-span-2">
                    <CardHeader title="System Architecture" subtitle="Topology" testid="architecture-header" />
                    <div className="p-6">
                        <ArchitectureDiagram topology={topology} metrics={metrics} />
                    </div>
                </Card>

                {/* Capabilities */}
                <Card>
                    <CardHeader title="Platform Capabilities" subtitle="Stack" />
                    <div className="p-5 space-y-3">
                        {[
                            { icon: CloudCheck, name: "Kubernetes + HPA", meta: "EKS 1.29 · 3 node pools" },
                            { icon: ArrowsLeftRight, name: "Canary & Blue-Green", meta: "traffic-shift rollouts" },
                            { icon: ShieldCheck, name: "SonarQube + Trivy", meta: "SAST + container scans" },
                            { icon: Lightning, name: "k6 Load Testing", meta: "GitHub Actions integrated" },
                            { icon: Database, name: "RDS + ElastiCache", meta: "Multi-AZ · encrypted" },
                        ].map((f) => {
                            const Icon = f.icon;
                            return (
                                <div key={f.name} className="flex items-center gap-3 p-3 border border-[#414868] bg-[#1A1B26]">
                                    <Icon size={20} className="text-[#7AA2F7]" weight="duotone" />
                                    <div className="min-w-0">
                                        <div className="text-sm text-[#C0CAF5]">{f.name}</div>
                                        <div className="label-tiny text-[#565F89]">{f.meta}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Card>

                {/* Services grid */}
                <Card className="lg:col-span-3">
                    <CardHeader title="Services" subtitle="Microservices" />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-x divide-[#414868] border-t border-[#414868]">
                        {topology?.services.map((s) => (
                            <div key={s.name} className="p-5" data-testid={`svc-card-${s.name}`}>
                                <div className="flex items-center justify-between mb-2">
                                    <div className="font-mono text-sm text-[#C0CAF5]">{s.name}</div>
                                    <StatusPill status={s.status} />
                                </div>
                                <div className="label-tiny text-[#565F89] mb-3">{s.version} · {s.pods} pods</div>
                                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                                    <div>
                                        <div className="text-[#565F89] label-tiny">req/s</div>
                                        <div className="text-[#7AA2F7]">{Math.round(s.rps)}</div>
                                    </div>
                                    <div>
                                        <div className="text-[#565F89] label-tiny">p99</div>
                                        <div className="text-[#FF9E64]">{Math.round(s.p99)}ms</div>
                                    </div>
                                    <div>
                                        <div className="text-[#565F89] label-tiny">err</div>
                                        <div className={s.errorRate > 0.1 ? "text-[#F7768E]" : "text-[#9ECE6A]"}>
                                            {(s.errorRate * 100).toFixed(1)}%
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )) || Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="p-5">
                                <div className="h-16 animate-pulse bg-[#1A1B26]" />
                            </div>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    );
}

function ArchitectureDiagram({ topology, metrics }) {
    const services = topology?.services || [
        { name: "auth", status: "healthy" },
        { name: "user", status: "healthy" },
        { name: "payments", status: "healthy" },
        { name: "notifications", status: "healthy" },
    ];

    const statusColor = (s) => s === "healthy" ? "#9ECE6A" : s === "degraded" ? "#E0AF68" : "#F7768E";

    return (
        <svg viewBox="0 0 800 420" className="w-full h-[420px]" data-testid="arch-diagram">
            {/* Client */}
            <g>
                <rect x="20" y="180" width="120" height="60" fill="#1A1B26" stroke="#414868" />
                <text x="80" y="210" textAnchor="middle" fill="#C0CAF5" fontSize="12" fontFamily="JetBrains Mono">Client / Web</text>
                <text x="80" y="228" textAnchor="middle" fill="#565F89" fontSize="10" fontFamily="JetBrains Mono">React SPA</text>
            </g>

            {/* Line to gateway */}
            <line x1="140" y1="210" x2="240" y2="210" stroke="#7AA2F7" strokeWidth="1.5" className="flow-line" />

            {/* API Gateway */}
            <g>
                <rect x="240" y="170" width="140" height="80" fill="#24283B" stroke="#7AA2F7" strokeWidth="1.5" />
                <text x="310" y="195" textAnchor="middle" fill="#7AA2F7" fontSize="10" fontFamily="JetBrains Mono" letterSpacing="2">API GATEWAY</text>
                <text x="310" y="215" textAnchor="middle" fill="#C0CAF5" fontSize="13" fontWeight="600">NGINX / Envoy</text>
                <text x="310" y="235" textAnchor="middle" fill="#565F89" fontSize="10" fontFamily="JetBrains Mono">TLS · RateLimit · mTLS</text>
            </g>

            {/* Services */}
            {services.map((s, i) => {
                const y = 50 + i * 90;
                const color = statusColor(s.status);
                const latest = metrics[s.name]?.[metrics[s.name].length - 1];
                return (
                    <g key={s.name}>
                        <line x1="380" y1="210" x2="500" y2={y + 30} stroke="#414868" strokeWidth="1" className="flow-line" style={{ stroke: color }} />
                        <rect x="500" y={y} width="180" height="60" fill="#1A1B26" stroke={color} strokeWidth="1" />
                        <text x="510" y={y + 22} fill="#C0CAF5" fontSize="13" fontFamily="Cabinet Grotesk" fontWeight="600">
                            {s.name}
                        </text>
                        <circle cx="665" cy={y + 18} r="4" fill={color} />
                        <text x="510" y={y + 40} fill="#565F89" fontSize="10" fontFamily="JetBrains Mono">
                            {latest ? `${Math.round(latest.rps)} rps · ${latest.pods} pods` : `${s.pods || 3} pods`}
                        </text>
                        <text x="510" y={y + 53} fill="#565F89" fontSize="9" fontFamily="JetBrains Mono">
                            {latest ? `p99 ${Math.round(latest.p99)}ms · err ${(latest.errorRate * 100).toFixed(1)}%` : s.version}
                        </text>
                    </g>
                );
            })}

            {/* Databases */}
            <g>
                <rect x="695" y="170" width="85" height="35" fill="#16161E" stroke="#414868" rx="2" />
                <text x="737" y="193" textAnchor="middle" fill="#C0CAF5" fontSize="10" fontFamily="JetBrains Mono">Postgres</text>
                <rect x="695" y="215" width="85" height="35" fill="#16161E" stroke="#414868" rx="2" />
                <text x="737" y="238" textAnchor="middle" fill="#C0CAF5" fontSize="10" fontFamily="JetBrains Mono">Redis</text>
            </g>
            <line x1="680" y1="80" x2="695" y2="187" stroke="#565F89" strokeWidth="0.5" strokeDasharray="2 2" />
            <line x1="680" y1="170" x2="695" y2="230" stroke="#565F89" strokeWidth="0.5" strokeDasharray="2 2" />
            <line x1="680" y1="260" x2="695" y2="230" stroke="#565F89" strokeWidth="0.5" strokeDasharray="2 2" />
            <line x1="680" y1="350" x2="695" y2="230" stroke="#565F89" strokeWidth="0.5" strokeDasharray="2 2" />

            {/* Observability */}
            <g>
                <rect x="240" y="340" width="140" height="50" fill="#16161E" stroke="#414868" />
                <text x="310" y="360" textAnchor="middle" fill="#FF9E64" fontSize="10" fontFamily="JetBrains Mono">OBSERVABILITY</text>
                <text x="310" y="378" textAnchor="middle" fill="#565F89" fontSize="10" fontFamily="JetBrains Mono">Prometheus · Grafana · Loki</text>
            </g>
            <line x1="310" y1="250" x2="310" y2="340" stroke="#FF9E64" strokeWidth="0.5" strokeDasharray="2 2" />
        </svg>
    );
}
