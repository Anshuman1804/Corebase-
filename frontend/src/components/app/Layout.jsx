import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import {
    ChartLineUp, Cube, Graph, GitBranch, ShieldCheck, Coin,
    Flag, Terminal, Bell, Robot, GitMerge, Lightning, Skull, TreeStructure
} from "@phosphor-icons/react";
import { endpoints } from "../../lib/api";

const nav = [
    { to: "/", label: "Overview", icon: Graph },
    { to: "/services", label: "Services", icon: Cube },
    { to: "/metrics", label: "Metrics", icon: ChartLineUp },
    { to: "/pipelines", label: "CI/CD Pipelines", icon: GitBranch },
    { to: "/deployments", label: "Deployments", icon: GitMerge },
    { to: "/load", label: "Load Testing", icon: Lightning },
    { to: "/chaos", label: "Chaos Engineering", icon: Skull },
    { to: "/flags", label: "Feature Flags", icon: Flag },
    { to: "/security", label: "Security", icon: ShieldCheck },
    { to: "/costs", label: "Cost Monitoring", icon: Coin },
    { to: "/logs", label: "Logs", icon: Terminal },
    { to: "/alerts", label: "Alerts", icon: Bell },
    { to: "/artifacts", label: "Infra Artifacts", icon: TreeStructure },
    { to: "/assistant", label: "AI Copilot", icon: Robot },
];

export default function Layout() {
    const [health, setHealth] = useState({ auth: "healthy", user: "healthy", payments: "healthy", notifications: "healthy" });
    const [clock, setClock] = useState(new Date());
    const location = useLocation();

    useEffect(() => {
        let cancelled = false;
        async function tick() {
            try {
                const t = await endpoints.topology();
                if (!cancelled) {
                    const h = {};
                    t.services.forEach((s) => (h[s.name] = s.status));
                    setHealth(h);
                }
            } catch {}
        }
        tick();
        const id = setInterval(tick, 3000);
        const c = setInterval(() => setClock(new Date()), 1000);
        return () => { cancelled = true; clearInterval(id); clearInterval(c); };
    }, []);

    const dotColor = (s) => s === "healthy" ? "bg-[#9ECE6A]" : s === "degraded" ? "bg-[#E0AF68]" : "bg-[#F7768E]";

    return (
        <div className="min-h-screen flex bg-[#1A1B26] text-[#C0CAF5]" data-testid="app-root">
            {/* Sidebar */}
            <aside className="w-64 shrink-0 border-r border-[#414868] bg-[#16161E] flex flex-col" data-testid="app-sidebar">
                <div className="px-5 py-5 border-b border-[#414868] flex items-center gap-3">
                    <div className="w-7 h-7 bg-[#7AA2F7] rounded-sm flex items-center justify-center">
                        <Graph size={18} weight="duotone" color="#16161E" />
                    </div>
                    <div>
                        <div className="font-semibold tracking-tight">Corebase</div>
                        <div className="label-tiny text-[#565F89]">Control Plane</div>
                    </div>
                </div>

                <nav className="flex-1 overflow-y-auto py-3" data-testid="sidebar-nav">
                    {nav.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.to === "/"}
                                data-testid={`nav-${item.label.toLowerCase().replace(/[^a-z]/g, "-")}`}
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-5 py-2 text-sm border-l-2 transition-colors ${
                                        isActive
                                            ? "border-[#7AA2F7] text-[#C0CAF5] bg-[#24283B]"
                                            : "border-transparent text-[#565F89] hover:text-[#C0CAF5] hover:bg-[#1A1B26]"
                                    }`
                                }
                            >
                                <Icon size={16} weight="regular" />
                                <span>{item.label}</span>
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="border-t border-[#414868] p-4">
                    <div className="label-tiny text-[#565F89] mb-2">Cluster Health</div>
                    <div className="space-y-1.5">
                        {Object.entries(health).map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between text-xs" data-testid={`sidebar-health-${k}`}>
                                <span className="font-mono text-[#C0CAF5]">{k}</span>
                                <span className="flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full ${dotColor(v)}`} />
                                    <span className="text-[#565F89] capitalize">{v}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </aside>

            {/* Main */}
            <main className="flex-1 flex flex-col min-w-0">
                <header className="h-12 border-b border-[#414868] bg-[#1A1B26]/80 backdrop-blur-xl sticky top-0 z-10 flex items-center px-6 gap-6" data-testid="app-header">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#9ECE6A] live-dot" />
                        <span className="label-tiny text-[#565F89]">production · us-east-1</span>
                    </div>
                    <div className="text-xs font-mono text-[#565F89] ml-auto" data-testid="app-clock">
                        {clock.toISOString().replace("T", " ").slice(0, 19)} UTC
                    </div>
                    <div className="text-xs font-mono text-[#565F89]">v2.4.1</div>
                </header>
                <div className="flex-1 overflow-y-auto grid-bg" key={location.pathname}>
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
