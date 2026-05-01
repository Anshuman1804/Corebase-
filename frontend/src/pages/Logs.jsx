import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader } from "../components/app/Card";

const SERVICES = ["all", "auth", "user", "payments", "notifications", "gateway", "flags"];
const LEVELS = ["all", "INFO", "WARN", "ERROR"];

const levelColor = {
    INFO: "text-[#7AA2F7]",
    WARN: "text-[#E0AF68]",
    ERROR: "text-[#F7768E]",
};

export default function Logs() {
    const [logs, setLogs] = useState([]);
    const [svc, setSvc] = useState("all");
    const [level, setLevel] = useState("all");
    const [query, setQuery] = useState("");

    useEffect(() => {
        const tick = async () => {
            const l = await endpoints.logs({ service: svc, level, limit: 300 });
            setLogs(l);
        };
        tick();
        const id = setInterval(tick, 2500);
        return () => clearInterval(id);
    }, [svc, level]);

    const filtered = query ? logs.filter((l) => JSON.stringify(l).toLowerCase().includes(query.toLowerCase())) : logs;

    return (
        <div data-testid="page-logs">
            <PageHeader
                title="Centralized Logs"
                description="Structured JSON logs aggregated via Loki/Promtail (shown here: ring buffer for demo). Filter by service, level, or free-text search."
                actions={
                    <div className="flex gap-2">
                        <select value={svc} onChange={(e) => setSvc(e.target.value)} className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="log-svc">
                            {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <select value={level} onChange={(e) => setLevel(e.target.value)} className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2" data-testid="log-level">
                            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="search..." className="bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] font-mono text-xs px-3 py-2 w-40" data-testid="log-query" />
                    </div>
                }
            />
            <div className="p-6">
                <Card>
                    <CardHeader title={`${filtered.length} entries`} subtitle="Live tail" />
                    <div className="bg-[#16161E] font-mono text-[11px] leading-relaxed max-h-[calc(100vh-260px)] overflow-y-auto">
                        {filtered.map((l, i) => (
                            <div key={i} className="flex gap-3 px-4 py-1.5 border-b border-[#414868]/40 hover:bg-[#1A1B26]" data-testid={`log-row-${i}`}>
                                <span className="text-[#565F89] shrink-0">{new Date(l.ts).toLocaleTimeString()}</span>
                                <span className={`shrink-0 w-12 ${levelColor[l.level] || "text-[#C0CAF5]"}`}>{l.level}</span>
                                <span className="text-[#7AA2F7] shrink-0 w-24 truncate">{l.service}</span>
                                <span className="text-[#565F89] shrink-0 w-16">{l.trace_id}</span>
                                <span className="text-[#C0CAF5] truncate">{l.message}</span>
                            </div>
                        ))}
                        {filtered.length === 0 && <div className="p-6 text-center text-[#565F89]">No logs match filter</div>}
                    </div>
                </Card>
            </div>
        </div>
    );
}
