import { useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { toast } from "sonner";
import { PaperPlaneTilt } from "@phosphor-icons/react";

const SCENARIOS = {
    auth: [
        { label: "POST /login", method: "POST", path: "login", body: { email: "ada@corebase.io", password: "•••••" } },
        { label: "POST /verify", method: "POST", path: "verify", body: { token: "jwt.abc.xyz" } },
        { label: "GET /session", method: "GET", path: "session" },
    ],
    user: [
        { label: "GET /me", method: "GET", path: "me" },
        { label: "POST /users", method: "POST", path: "users", body: { name: "Grace Hopper", email: "grace@corebase.io" } },
    ],
    payments: [
        { label: "POST /charge", method: "POST", path: "charge", body: { amount: 4999, currency: "USD" } },
        { label: "GET /balance", method: "GET", path: "balance" },
    ],
    notifications: [
        { label: "POST /notify (email)", method: "POST", path: "notify", body: { channel: "email", to: "user@corebase.io" } },
        { label: "GET /inbox", method: "GET", path: "inbox" },
    ],
};

export default function Services() {
    const [responses, setResponses] = useState({});

    const invoke = async (svc, s) => {
        try {
            const resp = await endpoints.invoke(svc, s.path, s.method, s.body);
            setResponses((r) => ({ ...r, [svc]: { ok: true, ...resp } }));
            toast.success(`${svc}: ${s.label} → ${resp.latency_ms}ms`);
        } catch (e) {
            setResponses((r) => ({ ...r, [svc]: { ok: false, error: e?.response?.data?.detail || e.message } }));
            toast.error(`${svc} failed: ${e?.response?.data?.detail || e.message}`);
        }
    };

    return (
        <div data-testid="page-services">
            <PageHeader
                title="Services"
                description="Invoke simulated microservice endpoints through the API Gateway. Responses reflect live routing — including canary traffic splits — and propagate to metrics and logs."
            />
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.keys(SCENARIOS).map((svc) => (
                    <Card key={svc}>
                        <CardHeader
                            title={svc}
                            subtitle="microservice"
                            right={<span className="label-tiny text-[#565F89]">/api/gateway/{svc}/*</span>}
                            testid={`svc-header-${svc}`}
                        />
                        <div className="p-4 space-y-2">
                            {SCENARIOS[svc].map((s) => (
                                <button
                                    key={s.label}
                                    onClick={() => invoke(svc, s)}
                                    data-testid={`invoke-${svc}-${s.path}`}
                                    className="w-full flex items-center justify-between p-3 border border-[#414868] bg-[#1A1B26] hover:border-[#7AA2F7] transition-colors text-left group"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className={`font-mono text-[10px] px-1.5 py-0.5 border ${s.method === "GET" ? "text-[#9ECE6A] border-[#9ECE6A]/40" : "text-[#FF9E64] border-[#FF9E64]/40"}`}>
                                            {s.method}
                                        </span>
                                        <span className="text-sm text-[#C0CAF5]">{s.label}</span>
                                    </div>
                                    <PaperPlaneTilt size={16} className="text-[#565F89] group-hover:text-[#7AA2F7]" />
                                </button>
                            ))}
                        </div>
                        {responses[svc] && (
                            <div className="border-t border-[#414868] bg-[#16161E] p-4" data-testid={`response-${svc}`}>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="label-tiny text-[#565F89]">Response</span>
                                    {responses[svc].ok ? (
                                        <StatusPill status="success" />
                                    ) : (
                                        <StatusPill status="failed" />
                                    )}
                                </div>
                                <pre className="font-mono text-[11px] text-[#7AA2F7] overflow-x-auto whitespace-pre-wrap">
{JSON.stringify(responses[svc], null, 2)}
                                </pre>
                            </div>
                        )}
                    </Card>
                ))}
            </div>
        </div>
    );
}
