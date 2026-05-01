import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { toast } from "sonner";
import { Slider } from "../components/ui/slider";

const SERVICES = ["auth", "user", "payments", "notifications"];

export default function Deployments() {
    const [deps, setDeps] = useState({});
    const [weights, setWeights] = useState({});
    const [versions, setVersions] = useState({});
    const [strategies, setStrategies] = useState({});

    const refresh = async () => {
        const d = await endpoints.deployments();
        setDeps(d);
        setWeights((prev) => {
            const next = { ...prev };
            Object.keys(d).forEach((s) => {
                if (next[s] === undefined) next[s] = d[s].canary.weight;
            });
            return next;
        });
        setStrategies((prev) => {
            const next = { ...prev };
            Object.keys(d).forEach((s) => {
                if (!next[s]) next[s] = d[s].strategy;
            });
            return next;
        });
    };

    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 4000);
        return () => clearInterval(id);
    }, []);

    const apply = async (s) => {
        try {
            const body = {
                strategy: strategies[s] || "canary",
                canary_version: versions[s] || `v1.1.0`,
                canary_weight: weights[s] ?? 10,
            };
            await endpoints.updateDeployment(s, body);
            toast.success(`${s}: ${body.strategy} · canary ${body.canary_weight}%`);
            refresh();
        } catch (e) {
            toast.error("Update failed");
        }
    };

    const promote = async (s) => {
        try {
            await endpoints.promoteCanary(s);
            toast.success(`${s}: canary promoted`);
            refresh();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Promote failed");
        }
    };

    return (
        <div data-testid="page-deployments">
            <PageHeader
                title="Deployments"
                description="Zero-downtime rollouts. Shift traffic percentage between versions with Canary, or instant cut-over with Blue-Green. Promote when metrics are clean."
            />
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {SERVICES.map((s) => {
                    const d = deps[s] || { primary: { version: "v1.0.0", weight: 100 }, canary: { version: null, weight: 0 }, strategy: "rolling" };
                    const w = weights[s] ?? d.canary.weight;
                    const strat = strategies[s] || d.strategy;
                    return (
                        <Card key={s} data-testid={`deploy-${s}`}>
                            <CardHeader
                                title={s}
                                subtitle="Rollout"
                                right={<StatusPill status={strat === "rolling" ? "healthy" : "active"} />}
                            />
                            <div className="p-5 space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="border border-[#414868] bg-[#1A1B26] p-3">
                                        <div className="label-tiny text-[#565F89]">Primary (blue)</div>
                                        <div className="font-mono text-sm text-[#7AA2F7] mt-1">{d.primary.version}</div>
                                        <div className="label-tiny text-[#565F89] mt-1">{100 - w}% traffic</div>
                                    </div>
                                    <div className="border border-[#414868] bg-[#1A1B26] p-3">
                                        <div className="label-tiny text-[#565F89]">Canary (green)</div>
                                        <div className="font-mono text-sm text-[#FF9E64] mt-1">{d.canary.version || versions[s] || "—"}</div>
                                        <div className="label-tiny text-[#565F89] mt-1">{w}% traffic</div>
                                    </div>
                                </div>

                                {/* Traffic bar */}
                                <div className="h-2 flex" data-testid={`traffic-bar-${s}`}>
                                    <div className="bg-[#7AA2F7]" style={{ width: `${100 - w}%` }} />
                                    <div className="bg-[#FF9E64]" style={{ width: `${w}%` }} />
                                </div>

                                <div className="flex items-center gap-3">
                                    <select
                                        value={strat}
                                        onChange={(e) => setStrategies((p) => ({ ...p, [s]: e.target.value }))}
                                        className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2"
                                        data-testid={`strategy-${s}`}
                                    >
                                        <option value="rolling">Rolling</option>
                                        <option value="canary">Canary</option>
                                        <option value="blue-green">Blue-Green</option>
                                    </select>
                                    <input
                                        value={versions[s] || ""}
                                        onChange={(e) => setVersions((p) => ({ ...p, [s]: e.target.value }))}
                                        placeholder="v1.1.0"
                                        className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2 w-28"
                                        data-testid={`version-${s}`}
                                    />
                                </div>

                                {strat === "canary" && (
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="label-tiny text-[#565F89]">Canary weight</span>
                                            <span className="font-mono text-xs text-[#FF9E64]">{w}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            value={w}
                                            onChange={(e) => setWeights((p) => ({ ...p, [s]: Number(e.target.value) }))}
                                            className="w-full accent-[#FF9E64]"
                                            data-testid={`weight-slider-${s}`}
                                        />
                                    </div>
                                )}

                                <div className="flex gap-2">
                                    <Button onClick={() => apply(s)} data-testid={`apply-${s}`}>Apply</Button>
                                    <Button variant="success" onClick={() => promote(s)} data-testid={`promote-${s}`}>Promote Canary</Button>
                                </div>
                            </div>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
