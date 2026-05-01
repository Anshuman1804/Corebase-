import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button, StatusPill } from "../components/app/Card";
import { toast } from "sonner";
import { Bell } from "@phosphor-icons/react";

export default function Alerts() {
    const [alerts, setAlerts] = useState([]);

    const refresh = async () => setAlerts(await endpoints.alerts());

    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 2500);
        return () => clearInterval(id);
    }, []);

    const ack = async (id) => {
        await endpoints.ackAlert(id);
        toast.success("Acknowledged");
        refresh();
    };

    return (
        <div data-testid="page-alerts">
            <PageHeader
                title="Alerts"
                description="Alertmanager routes critical alerts to Slack #sre-oncall and PagerDuty. Warning alerts go to email."
            />
            <div className="p-6">
                <Card>
                    <CardHeader title={`${alerts.length} alerts`} subtitle="Alertmanager feed" />
                    <div className="divide-y divide-[#414868] max-h-[calc(100vh-220px)] overflow-y-auto">
                        {alerts.map((a) => (
                            <div key={a.id} className="p-4 flex items-start gap-4" data-testid={`alert-${a.id.slice(0, 6)}`}>
                                <Bell size={18} className={a.severity === "critical" ? "text-[#F7768E]" : a.severity === "warning" ? "text-[#E0AF68]" : "text-[#7AA2F7]"} weight="duotone" />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm text-[#C0CAF5]">{a.title}</span>
                                        <StatusPill status={a.severity} />
                                        <StatusPill status={a.status === "firing" ? "active" : "success"} />
                                    </div>
                                    <div className="text-xs text-[#565F89] mt-1">{a.description}</div>
                                    <div className="label-tiny text-[#565F89] mt-1">{a.service} · {new Date(a.ts).toLocaleString()}</div>
                                </div>
                                {a.status === "firing" && (
                                    <Button variant="ghost" onClick={() => ack(a.id)} data-testid={`ack-${a.id.slice(0, 6)}`}>Ack</Button>
                                )}
                            </div>
                        ))}
                        {alerts.length === 0 && <div className="p-6 text-center text-[#565F89] text-sm">All clear · no alerts firing</div>}
                    </div>
                </Card>
            </div>
        </div>
    );
}
