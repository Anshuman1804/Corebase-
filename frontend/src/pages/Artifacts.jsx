import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader } from "../components/app/Card";
import { Folder, FileCode, Download, CaretRight, CaretDown } from "@phosphor-icons/react";

export default function Artifacts() {
    const [rows, setRows] = useState([]);
    const [treeRoot, setTreeRoot] = useState(null);
    const [openMap, setOpenMap] = useState({});
    const [selected, setSelected] = useState(null);
    const [content, setContent] = useState("");

    useEffect(() => {
        endpoints.artifactsTree().then((t) => {
            setTreeRoot(t);
            const opened = {};
            (t.children || []).forEach((c) => {
                if (c.type === "dir") opened[c.path] = true;
            });
            setOpenMap(opened);
        });
    }, []);

    useEffect(() => {
        if (!treeRoot) { setRows([]); return; }
        const out = [];
        const stack = [];
        const children = treeRoot.children || [];
        for (let i = children.length - 1; i >= 0; i--) stack.push({ n: children[i], d: 0 });
        while (stack.length) {
            const { n, d } = stack.pop();
            out.push({ n, d });
            if (n.type === "dir" && openMap[n.path]) {
                const kids = n.children || [];
                for (let i = kids.length - 1; i >= 0; i--) stack.push({ n: kids[i], d: d + 1 });
            }
        }
        setRows(out);
    }, [treeRoot, openMap]);

    useEffect(() => {
        if (selected) endpoints.artifactFile(selected).then(setContent);
    }, [selected]);

    const toggle = (p) => setOpenMap((m) => ({ ...m, [p]: !m[p] }));

    return (
        <div data-testid="page-artifacts">
            <PageHeader
                title="Infrastructure Artifacts"
                description="Production-grade config: Dockerfiles, Kubernetes manifests with Kustomize overlays, Helm chart, Terraform for 3 environments, GitHub Actions CI/CD, Prometheus + Grafana, Chaos Mesh, and k6 scenarios."
            />
            <div className="p-6 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 h-[calc(100vh-200px)]">
                <Card className="overflow-hidden flex flex-col">
                    <CardHeader title="/infrastructure" subtitle="file tree" />
                    <div className="flex-1 overflow-y-auto py-1" data-testid="artifact-tree">
                        {rows.map((r) => (
                            <TreeRow
                                key={(r.n.path || "root") + "-" + r.d}
                                item={r}
                                openMap={openMap}
                                selected={selected}
                                onToggle={toggle}
                                onSelect={setSelected}
                            />
                        ))}
                    </div>
                </Card>

                <Card className="overflow-hidden flex flex-col">
                    <CardHeader
                        title={selected || "Select a file"}
                        subtitle="content"
                        right={selected ? (
                            <a
                                href={`data:text/plain;charset=utf-8,${encodeURIComponent(content)}`}
                                download={selected.split("/").pop()}
                                className="text-xs font-mono text-[#7AA2F7] hover:underline flex items-center gap-1"
                                data-testid="download-btn"
                            >
                                <Download size={13} /> download
                            </a>
                        ) : null}
                    />
                    <div className="flex-1 overflow-auto bg-[#16161E]">
                        {selected ? (
                            <pre className="font-mono text-[11px] text-[#C0CAF5] p-4 whitespace-pre leading-relaxed" data-testid="artifact-content">{content}</pre>
                        ) : (
                            <div className="p-8 text-center text-[#565F89] text-sm">Select any file on the left to inspect it.</div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}

function TreeRow({ item, openMap, selected, onToggle, onSelect }) {
    const { n, d } = item;
    const pad = 8 + d * 14;
    if (n.type === "file") {
        const cls = selected === n.path
            ? "bg-[#1A1B26] text-[#7AA2F7]"
            : "text-[#C0CAF5]";
        return (
            <button
                onClick={() => onSelect(n.path)}
                data-testid={`file-${n.path.replace(/[^a-z0-9]/gi, "-")}`}
                className={`w-full flex items-center gap-2 px-2 py-1 text-xs text-left hover:bg-[#1A1B26] ${cls}`}
                style={{ paddingLeft: `${pad + 4}px` }}
            >
                <FileCode size={13} className="text-[#565F89]" />
                <span className="font-mono truncate">{n.name}</span>
                <span className="ml-auto label-tiny text-[#565F89]">{n.size}B</span>
            </button>
        );
    }
    const open = openMap[n.path];
    return (
        <button
            onClick={() => onToggle(n.path)}
            className="w-full flex items-center gap-1 px-2 py-1 text-xs hover:bg-[#1A1B26] text-[#C0CAF5]"
            style={{ paddingLeft: `${pad}px` }}
        >
            {open ? <CaretDown size={10} /> : <CaretRight size={10} />}
            <Folder size={13} className="text-[#FF9E64]" />
            <span className="font-mono">{n.name}</span>
        </button>
    );
}
