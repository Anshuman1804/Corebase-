import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { LineChart, Line, ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { toast } from "sonner";
import { Lightning } from "@phosphor-icons/react";

const SERVICES = ["auth", "user", "payments", "notifications"];

export default function LoadTest() {
    const [svc, setSvc] = useState("payments");
    const [mult, setMult] = useState(5);
    const [duration, setDuration] = useState(30);
    const [runs, setRuns] = useState([]);
    const [liveMetrics, setLiveMetrics] = useState([]);

    const refresh = async () => {
        const [r, m] = await Promise.all([endpoints.loadTests(), endpoints.serviceMetrics(svc)]);
        setRuns(r);
        setLiveMetrics(m);
    };

    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 2000);
        return () => clearInterval(id);
    }, [svc]);

    const start = async () => {
        try {
            await endpoints.startLoadTest({ service: svc, rps_multiplier: mult, duration_seconds: duration });
            toast.success(`Load test started: ${svc} × ${mult} for ${duration}s`);
        } catch {
            toast.error("Failed to start");
        }
    };

    return (
        <div data-testid="page-load">
            <PageHeader
                title="Load Testing"
                description="k6-style synthetic load generator. Watch HPA scale pods in real time as request rate climbs. Use responsibly in production."
                actions={<Button onClick={start} data-testid="start-load-btn"><Lightning size={12} className="inline mr-1" />Run k6 scenario</Button>}
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card>
                    <CardHeader title="Scenario" subtitle="Config" />
                    <div className="p-5 space-y-4">
                        <Field label="Target service">
                            <select value={svc} onChange={(e) => setSvc(e.target.value)} className="w-full bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="load-svc">
                                {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </Field>
                        <Field label={`RPS multiplier · ${mult}×`}>
                            <input type="range" min={1} max={15} value={mult} onChange={(e) => setMult(Number(e.target.value))} className="w-full accent-[#7AA2F7]" data-testid="load-mult" />
                        </Field>
                        <Field label={`Duration · ${duration}s`}>
                            <input type="range" min={10} max={120} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full accent-[#7AA2F7]" data-testid="load-dur" />
                        </Field>
                        <pre className="bg-[#16161E] border border-[#414868] p-3 font-mono text-[10px] text-[#565F89] overflow-x-auto">
{`k6 run --vus ${Math.round(mult * 20)} --duration ${duration}s \\
  scripts/${svc}-smoke.js`}
                        </pre>
                    </div>
                </Card>

                <Card className="lg:col-span-2">
                    <CardHeader title={`${svc} · live`} subtitle="RPS & Pods" />
                    <div className="p-4 h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={liveMetrics.map((d, i) => ({ t: i, rps: d.rps, pods: d.pods, p99: d.p99 }))}>
                                <CartesianGrid stroke="#414868" strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="t" hide />
                                <YAxis yAxisId="left" tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                <YAxis yAxisId="right" orientation="right" tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                                <Line yAxisId="left" type="monotone" dataKey="rps" stroke="#7AA2F7" dot={false} strokeWidth={1.5} name="req/s" />
                                <Line yAxisId="right" type="stepAfter" dataKey="pods" stroke="#FF9E64" dot={false} strokeWidth={1.5} name="pods" />
                                <Line yAxisId="left" type="monotone" dataKey="p99" stroke="#E0AF68" dot={false} strokeWidth={1} name="p99 ms" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card className="lg:col-span-3">
                    <CardHeader title="Recent Runs" subtitle="History" />
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs font-mono">
                            <thead className="border-b border-[#414868]">
                                <tr className="text-left text-[#565F89]">
                                    <th className="px-4 py-2">ID</th>
                                    <th className="px-4 py-2">Service</th>
                                    <th className="px-4 py-2">Multiplier</th>
                                    <th className="px-4 py-2">Duration</th>
                                    <th className="px-4 py-2">Status</th>
                                    <th className="px-4 py-2">Started</th>
                                </tr>
                            </thead>
                            <tbody>
                                {runs.map((r) => (
                                    <tr key={r.id} className="border-b border-[#414868]/60 hover:bg-[#1A1B26]" data-testid={`load-row-${r.id.slice(0, 6)}`}>
                                        <td className="px-4 py-2 text-[#C0CAF5]">{r.id.slice(0, 8)}</td>
                                        <td className="px-4 py-2 text-[#7AA2F7]">{r.service}</td>
                                        <td className="px-4 py-2">×{r.multiplier}</td>
                                        <td className="px-4 py-2">{r.duration_seconds}s</td>
                                        <td className="px-4 py-2"><StatusPill status={r.status === "completed" ? "success" : r.status} /></td>
                                        <td className="px-4 py-2 text-[#565F89]">{new Date(r.started_at).toLocaleTimeString()}</td>
                                    </tr>
                                ))}
                                {runs.length === 0 && (
                                    <tr><td colSpan={6} className="px-4 py-6 text-center text-[#565F89]">No load tests yet</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
}

function Field({ label, children }) {
    return (
        <div>
            <div className="label-tiny text-[#565F89] mb-2">{label}</div>
            {children}
        </div>
    );
}
