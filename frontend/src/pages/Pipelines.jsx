import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { toast } from "sonner";
import { Play, ArrowCounterClockwise, CaretRight, GitCommit } from "@phosphor-icons/react";

const SERVICES = ["auth", "user", "payments", "notifications"];
const STAGES = ["build", "test", "security_scan", "dockerize", "deploy"];

export default function Pipelines() {
    const [runs, setRuns] = useState([]);
    const [selected, setSelected] = useState(null);
    const [svc, setSvc] = useState("auth");
    const [forceFail, setForceFail] = useState("");

    const refresh = async () => {
        const r = await endpoints.pipelines();
        setRuns(r);
        if (!selected && r[0]) setSelected(r[0].id);
    };

    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 2500);
        return () => clearInterval(id);
    }, []);

    const trigger = async () => {
        try {
            const r = await endpoints.triggerPipeline({ service: svc, branch: "main", force_fail_stage: forceFail || null });
            toast.success(`Pipeline triggered on ${svc} · ${r.commit}`);
            setSelected(r.id);
            refresh();
        } catch (e) {
            toast.error("Failed to trigger");
        }
    };

    const rollback = async (id) => {
        try {
            const r = await endpoints.rollback(id);
            toast.success(`Rolled back to ${r.version}`);
            refresh();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Rollback failed");
        }
    };

    const current = runs.find((r) => r.id === selected);

    return (
        <div data-testid="page-pipelines">
            <PageHeader
                title="CI/CD Pipelines"
                description="Build → Test → Security Scan → Dockerize → Deploy. Every push triggers a pipeline with enforced security gates and automatic rollback."
                actions={
                    <div className="flex items-center gap-2">
                        <select value={svc} onChange={(e) => setSvc(e.target.value)} className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="pipeline-svc-select">
                            {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <select value={forceFail} onChange={(e) => setForceFail(e.target.value)} className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="pipeline-fail-select">
                            <option value="">Normal run</option>
                            {STAGES.map((s) => <option key={s} value={s}>Fail at {s}</option>)}
                        </select>
                        <Button onClick={trigger} data-testid="trigger-pipeline-btn"><Play size={12} className="inline mr-1" />Trigger Run</Button>
                    </div>
                }
            />

            <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Run list */}
                <Card className="lg:col-span-1">
                    <CardHeader title="Recent Runs" subtitle="History" />
                    <div className="max-h-[640px] overflow-y-auto">
                        {runs.map((r) => (
                            <button
                                key={r.id}
                                onClick={() => setSelected(r.id)}
                                data-testid={`run-${r.id.slice(0, 6)}`}
                                className={`w-full flex items-center justify-between px-4 py-3 border-b border-[#414868] text-left hover:bg-[#1A1B26] ${selected === r.id ? "bg-[#1A1B26]" : ""}`}
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <GitCommit size={14} className="text-[#565F89]" />
                                        <span className="font-mono text-xs text-[#C0CAF5]">{r.commit}</span>
                                        <span className="font-mono text-[10px] text-[#565F89]">· {r.service}</span>
                                    </div>
                                    <div className="label-tiny text-[#565F89] mt-1">{r.branch} · {new Date(r.started_at).toLocaleTimeString()}</div>
                                </div>
                                <StatusPill status={r.status} />
                            </button>
                        ))}
                    </div>
                </Card>

                {/* Stages */}
                <Card className="lg:col-span-2">
                    <CardHeader
                        title={current ? `${current.service} · ${current.commit}` : "Select a run"}
                        subtitle={current ? `Pipeline ${current.id.slice(0, 8)}` : "Pipeline"}
                        right={current?.status === "failed" && (
                            <Button variant="warning" onClick={() => rollback(current.id)} data-testid="rollback-btn">
                                <ArrowCounterClockwise size={12} className="inline mr-1" />Rollback
                            </Button>
                        )}
                    />
                    {current && (
                        <div className="p-6">
                            <div className="flex items-center gap-0 mb-6 overflow-x-auto">
                                {current.stages.map((st, i) => (
                                    <div key={st.name} className="flex items-center">
                                        <div
                                            data-testid={`stage-${st.name}`}
                                            className={`px-4 py-3 border min-w-[130px] text-center transition-all ${
                                                st.status === "running" ? "border-[#7AA2F7] bg-[#7AA2F7]/10 shadow-[0_0_15px_rgba(122,162,247,0.3)]" :
                                                st.status === "success" ? "border-[#9ECE6A]/50 bg-[#9ECE6A]/5" :
                                                st.status === "failed" ? "border-[#F7768E] bg-[#F7768E]/10" :
                                                "border-[#414868] bg-[#1A1B26]"
                                            }`}
                                        >
                                            <div className="label-tiny text-[#565F89]">Stage {i + 1}</div>
                                            <div className="font-mono text-xs text-[#C0CAF5] mt-0.5 capitalize">{st.name.replace("_", " ")}</div>
                                            <div className="mt-1"><StatusPill status={st.status} /></div>
                                        </div>
                                        {i < current.stages.length - 1 && <CaretRight size={20} className="text-[#414868] mx-1 shrink-0" />}
                                    </div>
                                ))}
                            </div>

                            {/* Logs */}
                            <div className="bg-[#16161E] border border-[#414868] p-4 font-mono text-[11px] leading-relaxed max-h-[320px] overflow-y-auto" data-testid="pipeline-logs">
                                {current.stages.map((st) =>
                                    (st.logs || []).length > 0 && (
                                        <div key={st.name} className="mb-3">
                                            <div className={`label-tiny mb-1 ${st.status === "failed" ? "text-[#F7768E]" : "text-[#7AA2F7]"}`}>
                                                ── {st.name} ──
                                            </div>
                                            {st.logs.map((l, i) => (
                                                <div key={i} className="text-[#C0CAF5]">{l}</div>
                                            ))}
                                        </div>
                                    )
                                )}
                                {current.status === "running" && (
                                    <div className="text-[#565F89] animate-pulse">▸ stage running...</div>
                                )}
                            </div>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}
