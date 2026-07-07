import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import { toast } from "sonner";
import { analytics } from "../lib/api";

const COLORS = ["#ffd700", "#0044ff", "#00ff88", "#ff2a2a", "#a1a1aa", "#4d7fff"];

function ChartCard({ title, subtitle, children, testid }) {
  return (
    <div className="sharp-card p-6" data-testid={testid}>
      <div className="overline mb-1">{title}</div>
      {subtitle && <div className="mono text-xs text-[#a1a1aa] mb-4">{subtitle}</div>}
      <div className="h-72 w-full" style={{ minWidth: 0, minHeight: 260 }}>{children}</div>
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: "#0d0d0d",
  border: "1px solid #27272a",
  borderRadius: 2,
  fontFamily: "JetBrains Mono, monospace",
  fontSize: 12,
  color: "#ededed",
};

export default function Analytics() {
  const [s, setS] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analytics.summary()
      .then((r) => setS(r.data))
      .catch(() => toast.error("Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !s) {
    return <div className="p-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" /></div>;
  }

  const statusData = Object.entries(s.by_status || {}).map(([k, v]) => ({ name: k, value: v }));
  const sourceData = Object.entries(s.by_source || {}).map(([k, v]) => ({ name: k, value: v }));
  const timelineData = (s.timeline || []).map((t) => ({ date: t.date.slice(5), count: t.count }));

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-[1600px]">
      <div className="mb-8">
        <div className="overline mb-2">// analytics</div>
        <h1 className="display font-black text-4xl md:text-5xl tracking-tighter">Signal & revenue</h1>
        <p className="text-sm text-[#a1a1aa] mt-2">Where opportunities come from. Where the money lands.</p>
      </div>

      {/* Big numbers */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { l: "Total Ops", v: s.total_opportunities, testid: "an-total" },
          { l: "Avg Score", v: Math.round(s.avg_automation_score) + "/100", testid: "an-avg" },
          { l: "Contacted", v: s.contacted_count, testid: "an-contacted" },
          { l: "Revenue", v: `$${Math.round(s.total_revenue).toLocaleString()}`, testid: "an-revenue", accent: true },
        ].map((k) => (
          <motion.div
            key={k.l}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="sharp-card p-6"
            data-testid={k.testid}
          >
            <div className="overline mb-2">{k.l}</div>
            <div className={`display text-4xl font-black tracking-tighter ${k.accent ? "text-[#ffd700]" : ""}`}>{k.v}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Status distribution */}
        <ChartCard title="STATUS DISTRIBUTION" subtitle="pipeline breakdown" testid="chart-status">
          {statusData.length === 0 ? (
            <div className="h-full flex items-center justify-center mono text-xs text-[#a1a1aa]">No data yet</div>
          ) : (
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  strokeWidth={0}
                >
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend
                  wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, color: "#a1a1aa" }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Source */}
        <ChartCard title="BY SOURCE" subtitle="where they come from" testid="chart-source">
          {sourceData.length === 0 ? (
            <div className="h-full flex items-center justify-center mono text-xs text-[#a1a1aa]">No data yet</div>
          ) : (
            <ResponsiveContainer>
              <BarChart data={sourceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="name" stroke="#a1a1aa" style={{ fontFamily: "JetBrains Mono", fontSize: 11 }} />
                <YAxis stroke="#a1a1aa" style={{ fontFamily: "JetBrains Mono", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255, 215, 0, 0.05)" }} />
                <Bar dataKey="value" fill="#ffd700" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Timeline */}
        <div className="lg:col-span-2">
          <ChartCard title="DETECTION TIMELINE" subtitle="last 14 days" testid="chart-timeline">
            {timelineData.length === 0 ? (
              <div className="h-full flex items-center justify-center mono text-xs text-[#a1a1aa]">No data yet</div>
            ) : (
              <ResponsiveContainer>
                <LineChart data={timelineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#a1a1aa" style={{ fontFamily: "JetBrains Mono", fontSize: 11 }} />
                  <YAxis stroke="#a1a1aa" style={{ fontFamily: "JetBrains Mono", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="count" stroke="#ffd700" strokeWidth={2} dot={{ fill: "#ffd700", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
