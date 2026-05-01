import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Metric, StatusPill } from "../components/app/Card";
import { ShieldCheck, Package } from "@phosphor-icons/react";

export default function Security() {
    const [report, setReport] = useState(null);

    useEffect(() => {
        endpoints.security().then(setReport);
    }, []);

    if (!report) return <div className="p-6 text-[#565F89] text-sm">Loading scan report…</div>;

    const sevColor = (s) => ({
        critical: "text-[#F7768E]",
        high: "text-[#FF9E64]",
        medium: "text-[#E0AF68]",
        low: "text-[#9ECE6A]",
    }[s] || "text-[#565F89]");

    const totalCrit = report.container_scan.scans.reduce((a, s) => a + s.critical, 0);
    const totalHigh = report.container_scan.scans.reduce((a, s) => a + s.high, 0);

    return (
        <div data-testid="page-security">
            <PageHeader
                title="Security Posture"
                description="SAST via SonarQube on every commit. Container scans via Trivy before dockerize stage. Pipeline breaks on critical CVEs."
            />

            <div className="grid grid-cols-2 md:grid-cols-4 border-b border-[#414868]">
                <div className="p-6 border-r border-[#414868]"><Metric label="Quality Gate" value={report.sast.quality_gate} testid="sec-gate" /></div>
                <div className="p-6 border-r border-[#414868]"><Metric label="Coverage" value={report.sast.coverage} unit="%" /></div>
                <div className="p-6 border-r border-[#414868]"><Metric label="Critical CVEs" value={totalCrit} /></div>
                <div className="p-6"><Metric label="High CVEs" value={totalHigh} /></div>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                    <CardHeader title="SonarQube SAST" subtitle="Static Analysis" />
                    <div className="p-5 grid grid-cols-2 gap-4">
                        <Metric label="Bugs" value={report.sast.bugs} />
                        <Metric label="Vulnerabilities" value={report.sast.vulnerabilities} />
                        <Metric label="Code Smells" value={report.sast.code_smells} />
                        <Metric label="Duplications" value={report.sast.duplications} unit="%" />
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Trivy Container Scans" subtitle="Image CVEs" />
                    <div className="divide-y divide-[#414868]">
                        {report.container_scan.scans.map((s) => (
                            <div key={s.image} className="p-4" data-testid={`trivy-${s.image.split(":")[0].split("/").pop()}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <Package size={14} className="text-[#7AA2F7]" />
                                    <span className="font-mono text-xs text-[#C0CAF5]">{s.image}</span>
                                </div>
                                <div className="grid grid-cols-4 gap-2 text-xs font-mono">
                                    <Chip label="CRITICAL" value={s.critical} color="text-[#F7768E]" />
                                    <Chip label="HIGH" value={s.high} color="text-[#FF9E64]" />
                                    <Chip label="MEDIUM" value={s.medium} color="text-[#E0AF68]" />
                                    <Chip label="LOW" value={s.low} color="text-[#9ECE6A]" />
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card className="lg:col-span-2">
                    <CardHeader title="Findings" subtitle={`${report.findings.length} vulnerabilities`} />
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs font-mono">
                            <thead className="border-b border-[#414868] text-[#565F89] text-left">
                                <tr><th className="px-4 py-2">ID</th><th className="px-4 py-2">Severity</th><th className="px-4 py-2">Service</th><th className="px-4 py-2">Component</th><th className="px-4 py-2">Description</th><th className="px-4 py-2">Fixed in</th></tr>
                            </thead>
                            <tbody>
                                {report.findings.map((f) => (
                                    <tr key={f.id} className="border-b border-[#414868]/60 hover:bg-[#1A1B26]" data-testid={`cve-${f.id}`}>
                                        <td className="px-4 py-2 text-[#7AA2F7]">{f.id}</td>
                                        <td className={`px-4 py-2 uppercase ${sevColor(f.severity)}`}>{f.severity}</td>
                                        <td className="px-4 py-2 text-[#C0CAF5]">{f.service}</td>
                                        <td className="px-4 py-2">{f.component}</td>
                                        <td className="px-4 py-2 text-[#C0CAF5]">{f.description}</td>
                                        <td className="px-4 py-2 text-[#9ECE6A]">{f.fixed_in}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
}

function Chip({ label, value, color }) {
    return (
        <div className="border border-[#414868] p-2">
            <div className="label-tiny text-[#565F89]">{label}</div>
            <div className={`text-lg ${color}`}>{value}</div>
        </div>
    );
}
