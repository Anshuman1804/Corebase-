import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader } from "../components/app/Card";
import { AreaChart, Area, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

const SERVICES = ["auth", "user", "payments", "notifications"];
const COLORS = { auth: "#7AA2F7", user: "#9ECE6A", payments: "#FF9E64", notifications: "#E0AF68" };

export default function Metrics() {
    const [data, setData] = useState({});

    useEffect(() => {
        const tick = async () => {
            try {
                const m = await endpoints.metrics();
                setData(m);
            } catch {}
        };
        tick();
        const id = setInterval(tick, 2500);
        return () => clearInterval(id);
    }, []);

    // merged series for a combined chart
    const merged = [];
    const maxLen = Math.max(...SERVICES.map((s) => (data[s]?.length || 0)));
    for (let i = 0; i < maxLen; i++) {
        const point = { t: i };
        SERVICES.forEach((s) => {
            const arr = data[s] || [];
            if (arr[i]) {
                point[`${s}_rps`] = arr[i].rps;
                point[`${s}_p99`] = arr[i].p99;
                point[`${s}_err`] = arr[i].errorRate * 100;
            }
        });
        merged.push(point);
    }

    return (
        <div data-testid="page-metrics">
            <PageHeader
                title="Metrics"
                description="Live Prometheus-style metrics scraped every 2 seconds. All panels are bound to real gateway traffic — send requests on the Services page to see spikes here."
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
                <CombinedPanel title="Requests / sec" field="rps" data={merged} />
                <CombinedPanel title="P99 Latency (ms)" field="p99" data={merged} />
                <CombinedPanel title="Error Rate (%)" field="err" data={merged} />
                <Card>
                    <CardHeader title="Pod Replicas (HPA)" subtitle="Autoscaling" />
                    <div className="p-4 h-[260px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={merged}>
                                <CartesianGrid stroke="#414868" strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="t" hide />
                                <YAxis tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                                {SERVICES.map((s) => (
                                    <Line key={s} type="stepAfter" dataKey={(d) => (data[s]?.[d.t]?.pods)} name={s} stroke={COLORS[s]} dot={false} strokeWidth={1.5} />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                {/* Per-service CPU/mem */}
                {SERVICES.map((s) => (
                    <Card key={s}>
                        <CardHeader title={`${s} — CPU / Memory`} subtitle="Resource" testid={`panel-${s}`} />
                        <div className="p-4 h-[220px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={(data[s] || []).map((d, i) => ({ t: i, cpu: d.cpu, mem: d.mem }))}>
                                    <CartesianGrid stroke="#414868" strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="t" hide />
                                    <YAxis domain={[0, 100]} tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                    <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                                    <Area type="monotone" dataKey="cpu" stroke="#7AA2F7" fill="#7AA2F7" fillOpacity={0.12} strokeWidth={1.5} name="CPU %" />
                                    <Area type="monotone" dataKey="mem" stroke="#FF9E64" fill="#FF9E64" fillOpacity={0.1} strokeWidth={1.5} name="Mem %" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
}

function CombinedPanel({ title, field, data }) {
    return (
        <Card>
            <CardHeader title={title} subtitle="per service" />
            <div className="p-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                        <CartesianGrid stroke="#414868" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="t" hide />
                        <YAxis tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                        <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                        <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                        {SERVICES.map((s) => (
                            <Line key={s} type="monotone" dataKey={`${s}_${field}`} name={s} stroke={COLORS[s]} dot={false} strokeWidth={1.5} />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
