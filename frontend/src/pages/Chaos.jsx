import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { toast } from "sonner";
import { Skull, WifiSlash, Clock, Bug, Heart } from "@phosphor-icons/react";

const SERVICES = ["auth", "user", "payments", "notifications"];
const ACTIONS = [
    { key: "kill-pod", label: "Kill a Pod", icon: Skull, variant: "danger", desc: "Terminate a random pod; watch HPA recover." },
    { key: "inject-latency", label: "Inject Latency", icon: Clock, variant: "warning", desc: "Add 300ms to all requests for 20s." },
    { key: "inject-errors", label: "Inject 5xx errors", icon: Bug, variant: "warning", desc: "40% of requests fail for 20s." },
    { key: "network-partition", label: "Network Partition", icon: WifiSlash, variant: "danger", desc: "Service becomes unreachable for 20s." },
    { key: "recover", label: "Force Recovery", icon: Heart, variant: "success", desc: "Restore service to healthy." },
];

export default function Chaos() {
    const [svc, setSvc] = useState("payments");
    const [experiments, setExperiments] = useState([]);

    const refresh = async () => {
        setExperiments(await endpoints.chaos());
    };
    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 2000);
        return () => clearInterval(id);
    }, []);

    const run = async (action) => {
        try {
            const params = {
                service: svc,
                action,
                latency_ms: 300,
                error_rate: 0.4,
                duration_seconds: 20,
            };
            await endpoints.triggerChaos(params);
            toast.success(`Chaos: ${action} on ${svc}`);
            refresh();
        } catch (e) {
            toast.error("Chaos failed");
        }
    };

    return (
        <div data-testid="page-chaos">
            <PageHeader
                title="Chaos Engineering"
                description="Deliberately fail your system to verify resilience. Experiments run for 20 seconds and auto-recover. Alerts fire to the alerts feed during the blast radius window."
                actions={
                    <select value={svc} onChange={(e) => setSvc(e.target.value)} className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="chaos-svc">
                        {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                }
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                    <CardHeader title="Experiment Arsenal" subtitle="Chaos Mesh" />
                    <div className="p-4 space-y-2">
                        {ACTIONS.map((a) => {
                            const Icon = a.icon;
                            return (
                                <div key={a.key} className="flex items-center gap-3 p-3 border border-[#414868] bg-[#1A1B26]" data-testid={`chaos-${a.key}`}>
                                    <Icon size={20} className={a.variant === "danger" ? "text-[#F7768E]" : a.variant === "warning" ? "text-[#E0AF68]" : "text-[#9ECE6A]"} weight="duotone" />
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm text-[#C0CAF5]">{a.label}</div>
                                        <div className="label-tiny text-[#565F89] mt-0.5">{a.desc}</div>
                                    </div>
                                    <Button variant={a.variant} onClick={() => run(a.key)} data-testid={`chaos-run-${a.key}`}>Run</Button>
                                </div>
                            );
                        })}
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Experiment History" subtitle="Recent" />
                    <div className="max-h-[520px] overflow-y-auto">
                        {experiments.map((e) => (
                            <div key={e.id} className="px-4 py-3 border-b border-[#414868]" data-testid={`chaos-row-${e.id.slice(0, 6)}`}>
                                <div className="flex items-center justify-between">
                                    <div className="font-mono text-xs text-[#C0CAF5]">{e.action}</div>
                                    <StatusPill status={e.status === "active" ? "active" : "success"} />
                                </div>
                                <div className="label-tiny text-[#565F89] mt-1">
                                    {e.service} · started {new Date(e.started_at).toLocaleTimeString()}
                                </div>
                            </div>
                        ))}
                        {experiments.length === 0 && (
                            <div className="p-6 text-center text-[#565F89] text-sm">No experiments run yet</div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}
