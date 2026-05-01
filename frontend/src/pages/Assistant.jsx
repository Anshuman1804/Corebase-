import { useEffect, useRef, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Button } from "../components/app/Card";
import { Robot, PaperPlaneRight, User } from "@phosphor-icons/react";

const SUGGESTIONS = [
    "Explain the canary deployment strategy we're using",
    "How does HPA decide when to scale the payments service?",
    "Summarize the critical CVEs from our latest Trivy scan",
    "Recommend a chaos experiment to run before our next release",
    "Walk me through the CI/CD pipeline stages and gates",
];

export default function Assistant() {
    const [sessionId] = useState(() => localStorage.getItem("orbit_sid") || (() => {
        const s = crypto.randomUUID();
        localStorage.setItem("orbit_sid", s);
        return s;
    })());
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const endRef = useRef(null);

    useEffect(() => {
        endpoints.assistantHistory(sessionId).then((m) => {
            setMessages(m || []);
        });
    }, [sessionId]);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    const send = async (text) => {
        const q = text ?? input;
        if (!q.trim() || loading) return;
        setMessages((m) => [...m, { role: "user", content: q }]);
        setInput("");
        setLoading(true);
        try {
            const r = await endpoints.assistant({ session_id: sessionId, message: q });
            setMessages((m) => [...m, { role: "assistant", content: r.reply }]);
        } catch (e) {
            setMessages((m) => [...m, { role: "assistant", content: `⚠️ Assistant error: ${e?.response?.data?.detail || e.message}` }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div data-testid="page-assistant">
            <PageHeader
                title="Corebase Copilot"
                description="Claude Sonnet 4.5 trained to explain this platform. Ask about architecture, deployments, alerts, or get recommendations grounded in our configs."
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 h-[calc(100vh-220px)]">
                <Card className="flex flex-col overflow-hidden">
                    <CardHeader title="Conversation" subtitle={`session ${sessionId.slice(0, 8)}`} />
                    <div className="flex-1 overflow-y-auto p-5 space-y-4" data-testid="assistant-thread">
                        {messages.length === 0 && (
                            <div className="flex items-center justify-center h-full text-[#565F89] text-sm">
                                Ask me anything about Corebase.
                            </div>
                        )}
                        {messages.map((m, i) => (
                            <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`} data-testid={`msg-${i}`}>
                                <div className={`w-8 h-8 shrink-0 flex items-center justify-center border ${m.role === "user" ? "border-[#7AA2F7] bg-[#7AA2F7]/15" : "border-[#FF9E64] bg-[#FF9E64]/10"}`}>
                                    {m.role === "user" ? <User size={14} className="text-[#7AA2F7]" /> : <Robot size={14} className="text-[#FF9E64]" weight="duotone" />}
                                </div>
                                <div className={`flex-1 ${m.role === "user" ? "text-right" : ""}`}>
                                    <div className={`inline-block max-w-xl p-3 text-sm whitespace-pre-wrap border ${m.role === "user" ? "border-[#7AA2F7]/40 bg-[#7AA2F7]/5 text-[#C0CAF5]" : "border-[#414868] bg-[#1A1B26] text-[#C0CAF5]"}`}>
                                        {m.content}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {loading && (
                            <div className="flex gap-3" data-testid="assistant-loading">
                                <div className="w-8 h-8 border border-[#FF9E64] bg-[#FF9E64]/10 flex items-center justify-center">
                                    <Robot size={14} className="text-[#FF9E64]" weight="duotone" />
                                </div>
                                <div className="text-sm text-[#565F89] font-mono animate-pulse">▸ thinking…</div>
                            </div>
                        )}
                        <div ref={endRef} />
                    </div>
                    <div className="border-t border-[#414868] p-3 flex gap-2">
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
                            placeholder="Ask the Copilot…"
                            className="flex-1 bg-[#1A1B26] border border-[#414868] text-[#C0CAF5] text-sm px-3 py-2 font-mono"
                            data-testid="assistant-input"
                        />
                        <Button onClick={() => send()} disabled={loading} data-testid="assistant-send">
                            <PaperPlaneRight size={12} className="inline mr-1" />Send
                        </Button>
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Prompts" subtitle="Try these" />
                    <div className="p-3 space-y-2">
                        {SUGGESTIONS.map((s) => (
                            <button
                                key={s}
                                onClick={() => send(s)}
                                disabled={loading}
                                data-testid={`suggestion-${s.slice(0, 20).replace(/[^a-z]/gi, "-")}`}
                                className="w-full text-left p-2.5 border border-[#414868] bg-[#1A1B26] hover:border-[#7AA2F7] text-xs text-[#C0CAF5] transition-colors"
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    );
}
