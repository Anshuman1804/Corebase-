import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button } from "../components/app/Card";
import { toast } from "sonner";
import { Trash, Plus, Flag } from "@phosphor-icons/react";

export default function FeatureFlags() {
    const [flags, setFlags] = useState([]);
    const [newFlag, setNewFlag] = useState({ key: "", description: "", enabled: false, rollout_percent: 0 });

    const refresh = async () => setFlags(await endpoints.flags());

    useEffect(() => { refresh(); }, []);

    const update = async (f, patch) => {
        try {
            const updated = { ...f, ...patch };
            await endpoints.upsertFlag(updated);
            refresh();
        } catch { toast.error("Update failed"); }
    };

    const create = async () => {
        if (!newFlag.key) return toast.error("Key required");
        try {
            await endpoints.upsertFlag(newFlag);
            toast.success(`Flag ${newFlag.key} saved`);
            setNewFlag({ key: "", description: "", enabled: false, rollout_percent: 0 });
            refresh();
        } catch { toast.error("Save failed"); }
    };

    const remove = async (key) => {
        await endpoints.deleteFlag(key);
        toast.success(`Deleted ${key}`);
        refresh();
    };

    return (
        <div data-testid="page-flags">
            <PageHeader
                title="Feature Flags"
                description="Progressive delivery with percentage rollouts per environment. Decouple deploy from release."
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card className="lg:col-span-2">
                    <CardHeader title="Active flags" subtitle={`${flags.length} total`} />
                    <div className="divide-y divide-[#414868]">
                        {flags.map((f) => (
                            <div key={f.key} className="p-4" data-testid={`flag-${f.key}`}>
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Flag size={14} className={f.enabled ? "text-[#9ECE6A]" : "text-[#565F89]"} weight={f.enabled ? "fill" : "regular"} />
                                            <span className="font-mono text-sm text-[#C0CAF5]">{f.key}</span>
                                        </div>
                                        <div className="text-xs text-[#565F89] mt-1 max-w-md">{f.description}</div>
                                        <div className="flex gap-2 mt-2">
                                            {f.environments.map((e) => (
                                                <span key={e} className="font-mono text-[10px] border border-[#414868] text-[#7AA2F7] px-1.5 py-0.5">{e}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <label className="relative inline-flex items-center cursor-pointer" data-testid={`flag-toggle-${f.key}`}>
                                            <input type="checkbox" checked={f.enabled} onChange={(e) => update(f, { enabled: e.target.checked })} className="sr-only peer" />
                                            <div className="w-10 h-5 bg-[#1A1B26] border border-[#414868] peer-checked:bg-[#7AA2F7]/30 peer-checked:border-[#7AA2F7] transition-colors"></div>
                                            <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-[#565F89] peer-checked:bg-[#7AA2F7] peer-checked:translate-x-5 transition-transform"></div>
                                        </label>
                                        <button onClick={() => remove(f.key)} className="text-[#565F89] hover:text-[#F7768E]" data-testid={`flag-delete-${f.key}`}>
                                            <Trash size={14} />
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <div className="flex justify-between label-tiny text-[#565F89] mb-1">
                                        <span>Rollout %</span><span className="text-[#FF9E64]">{f.rollout_percent}%</span>
                                    </div>
                                    <input
                                        type="range" min={0} max={100} value={f.rollout_percent}
                                        onChange={(e) => update(f, { rollout_percent: Number(e.target.value) })}
                                        className="w-full accent-[#7AA2F7]"
                                        data-testid={`flag-rollout-${f.key}`}
                                    />
                                </div>
                            </div>
                        ))}
                        {flags.length === 0 && <div className="p-6 text-center text-[#565F89] text-sm">No flags</div>}
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Create Flag" subtitle="New" />
                    <div className="p-4 space-y-3">
                        <input
                            value={newFlag.key}
                            onChange={(e) => setNewFlag({ ...newFlag, key: e.target.value })}
                            placeholder="flag-key"
                            className="w-full bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2"
                            data-testid="new-flag-key"
                        />
                        <textarea
                            value={newFlag.description}
                            onChange={(e) => setNewFlag({ ...newFlag, description: e.target.value })}
                            placeholder="Description..."
                            rows={3}
                            className="w-full bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] text-xs px-3 py-2"
                            data-testid="new-flag-desc"
                        />
                        <div>
                            <div className="flex justify-between label-tiny text-[#565F89] mb-1">
                                <span>Initial rollout</span><span>{newFlag.rollout_percent}%</span>
                            </div>
                            <input type="range" min={0} max={100} value={newFlag.rollout_percent} onChange={(e) => setNewFlag({ ...newFlag, rollout_percent: Number(e.target.value) })} className="w-full accent-[#7AA2F7]" />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-[#C0CAF5]">
                            <input type="checkbox" checked={newFlag.enabled} onChange={(e) => setNewFlag({ ...newFlag, enabled: e.target.checked })} />
                            Enabled on create
                        </label>
                        <Button onClick={create} data-testid="create-flag-btn"><Plus size={12} className="inline mr-1" />Save Flag</Button>
                    </div>
                </Card>
            </div>
        </div>
    );
}
