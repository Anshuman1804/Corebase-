import { useEffect, useState } from "react";
import { endpoints } from "../lib/api";
import { PageHeader, Card, CardHeader, Metric } from "../components/app/Card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#7AA2F7", "#FF9E64", "#9ECE6A", "#E0AF68", "#F7768E", "#C0CAF5", "#565F89"];

export default function Costs() {
    const [data, setData] = useState(null);

    useEffect(() => {
        endpoints.costs().then(setData);
    }, []);

    if (!data) return <div className="p-6 text-[#565F89] text-sm">Loading cost data…</div>;

    const byEnvCat = {};
    data.records.forEach((r) => {
        byEnvCat[r.env] = byEnvCat[r.env] || {};
        byEnvCat[r.env][r.category] = (byEnvCat[r.env][r.category] || 0) + r.cost_usd;
    });

    const categories = Array.from(new Set(data.records.map((r) => r.category)));
    const barData = categories.map((c) => ({
        category: c,
        dev: byEnvCat.dev?.[c] || 0,
        staging: byEnvCat.staging?.[c] || 0,
        prod: byEnvCat.prod?.[c] || 0,
    }));

    const total = data.totals.dev + data.totals.staging + data.totals.prod;

    return (
        <div data-testid="page-costs">
            <PageHeader
                title="Cost Monitoring"
                description="AWS spend tracked via Cost Explorer tags (Environment, Service). Budgets configured per env; anomaly detection alerts to Slack."
            />
            <div className="grid grid-cols-2 md:grid-cols-4 border-b border-[#414868]">
                <div className="p-6 border-r border-[#414868]"><Metric label="Total (last 30d)" value={`$${total.toFixed(0)}`} /></div>
                <div className="p-6 border-r border-[#414868]"><Metric label="Dev" value={`$${data.totals.dev}`} testid="cost-dev" /></div>
                <div className="p-6 border-r border-[#414868]"><Metric label="Staging" value={`$${data.totals.staging}`} testid="cost-staging" /></div>
                <div className="p-6"><Metric label="Production" value={`$${data.totals.prod}`} testid="cost-prod" /></div>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card className="lg:col-span-2">
                    <CardHeader title="Spend by Category" subtitle="by environment" />
                    <div className="p-4 h-[360px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={barData}>
                                <CartesianGrid stroke="#414868" strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="category" tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                <YAxis tick={{ fill: "#565F89", fontSize: 10, fontFamily: "JetBrains Mono" }} stroke="#414868" />
                                <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                                <Bar dataKey="dev" fill="#9ECE6A" />
                                <Bar dataKey="staging" fill="#E0AF68" />
                                <Bar dataKey="prod" fill="#F7768E" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Prod Breakdown" subtitle="%" />
                    <div className="p-4 h-[360px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={categories.map((c) => ({ name: c, value: byEnvCat.prod?.[c] || 0 }))}
                                    innerRadius={50} outerRadius={100} paddingAngle={2}
                                    dataKey="value" nameKey="name"
                                >
                                    {categories.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <Tooltip contentStyle={{ background: "#16161E", border: "1px solid #414868", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 9 }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </Card>
            </div>
        </div>
    );
}
