export function Card({ children, className = "", ...props }) {
    return (
        <div className={`bg-[#24283B] border border-[#414868] ${className}`} {...props}>
            {children}
        </div>
    );
}

export function CardHeader({ title, subtitle, right, testid }) {
    return (
        <div className="flex items-start justify-between px-4 py-3 border-b border-[#414868]" data-testid={testid}>
            <div>
                <div className="label-tiny text-[#565F89]">{subtitle || "Panel"}</div>
                <div className="text-sm text-[#C0CAF5] font-medium mt-0.5">{title}</div>
            </div>
            {right}
        </div>
    );
}

export function StatusPill({ status, size = "sm" }) {
    const map = {
        healthy: { bg: "bg-[#9ECE6A]/15", bd: "border-[#9ECE6A]/40", tx: "text-[#9ECE6A]" },
        running: { bg: "bg-[#7AA2F7]/15", bd: "border-[#7AA2F7]/40", tx: "text-[#7AA2F7]" },
        success: { bg: "bg-[#9ECE6A]/15", bd: "border-[#9ECE6A]/40", tx: "text-[#9ECE6A]" },
        degraded: { bg: "bg-[#E0AF68]/15", bd: "border-[#E0AF68]/40", tx: "text-[#E0AF68]" },
        pending: { bg: "bg-[#565F89]/15", bd: "border-[#565F89]/40", tx: "text-[#565F89]" },
        failed: { bg: "bg-[#F7768E]/15", bd: "border-[#F7768E]/40", tx: "text-[#F7768E]" },
        down: { bg: "bg-[#F7768E]/15", bd: "border-[#F7768E]/40", tx: "text-[#F7768E]" },
        critical: { bg: "bg-[#F7768E]/15", bd: "border-[#F7768E]/40", tx: "text-[#F7768E]" },
        warning: { bg: "bg-[#E0AF68]/15", bd: "border-[#E0AF68]/40", tx: "text-[#E0AF68]" },
        info: { bg: "bg-[#7AA2F7]/15", bd: "border-[#7AA2F7]/40", tx: "text-[#7AA2F7]" },
        active: { bg: "bg-[#FF9E64]/15", bd: "border-[#FF9E64]/40", tx: "text-[#FF9E64]" },
    };
    const s = map[status] || map.pending;
    const sz = size === "lg" ? "text-xs px-2.5 py-1" : "text-[10px] px-2 py-0.5";
    return (
        <span className={`inline-flex items-center gap-1.5 font-mono uppercase tracking-wider border ${sz} ${s.bg} ${s.bd} ${s.tx}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${s.tx.replace("text-", "bg-")}`} />
            {status}
        </span>
    );
}

export function Metric({ label, value, unit, trend, testid }) {
    return (
        <div className="flex flex-col gap-1" data-testid={testid}>
            <div className="label-tiny text-[#565F89]">{label}</div>
            <div className="flex items-baseline gap-1">
                <span className="font-mono text-2xl text-[#C0CAF5]">{value}</span>
                {unit && <span className="font-mono text-xs text-[#565F89]">{unit}</span>}
            </div>
            {trend && <div className="label-tiny text-[#9ECE6A]">{trend}</div>}
        </div>
    );
}

export function Button({ children, variant = "primary", className = "", ...props }) {
    const variants = {
        primary: "bg-[#7AA2F7] text-[#16161E] hover:bg-[#7AA2F7]/90",
        ghost: "bg-transparent text-[#C0CAF5] hover:bg-[#24283B] border border-[#414868]",
        danger: "bg-[#F7768E] text-[#16161E] hover:bg-[#F7768E]/90",
        warning: "bg-[#E0AF68] text-[#16161E] hover:bg-[#E0AF68]/90",
        success: "bg-[#9ECE6A] text-[#16161E] hover:bg-[#9ECE6A]/90",
    };
    return (
        <button
            className={`font-mono text-xs uppercase tracking-wider px-3 py-1.5 transition-colors ${variants[variant]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function PageHeader({ title, description, actions, testid }) {
    return (
        <div className="px-6 py-6 border-b border-[#414868] flex items-start justify-between gap-6" data-testid={testid}>
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#C0CAF5]">{title}</h1>
                {description && <p className="text-sm text-[#565F89] mt-1 max-w-2xl">{description}</p>}
            </div>
            {actions}
        </div>
    );
}
