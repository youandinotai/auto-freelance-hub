import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Radar, Zap, Send, TrendingUp, Loader2, ArrowUpRight, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { analytics, opportunities, scanner } from "../lib/api";

function StatCard({ label, value, sub, testid, accent }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="sharp-card p-6 relative overflow-hidden"
      data-testid={testid}
    >
      <div className="absolute inset-0 grid-bg-fine opacity-30" />
      <div className="relative">
        <div className="overline mb-3">{label}</div>
        <div className={`display text-4xl font-black tracking-tighter ${accent ? "text-[#ffd700]" : ""}`}>
          {value}
        </div>
        {sub && <div className="mono text-xs text-[#a1a1aa] mt-2">{sub}</div>}
      </div>
    </motion.div>
  );
}

function ScoreBar({ score }) {
  const s = Math.max(0, Math.min(100, score || 0));
  const color = s >= 70 ? "#ffd700" : s >= 40 ? "#0044ff" : "#a1a1aa";
  return (
    <div className="score-bar">
      <div className="score-bar-fill" style={{ width: `${s}%`, background: color }} />
    </div>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [s, r] = await Promise.all([
        analytics.summary(),
        opportunities.list({ limit: 8 }),
      ]);
      setSummary(s.data);
      setRecent(r.data);
    } catch (e) {
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const runScan = async () => {
    setScanning(true);
    toast.info("Scanning Reddit + Fiverr + Upwork streams…");
    try {
      const r = await scanner.quickScan();
      toast.success(`Scanned ${r.data.scanned} · Detected ${r.data.detected} new opportunities`);
      await load();
    } catch (e) {
      toast.error("Scan failed. Check your LLM key or connection.");
    } finally {
      setScanning(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-[1600px]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <div className="overline mb-2">// dashboard</div>
          <h1 className="display font-black text-4xl md:text-5xl tracking-tighter">
            Command Center
          </h1>
          <p className="text-sm text-[#a1a1aa] mt-2">
            Live view of your automation pipeline.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={load}
            data-testid="refresh-btn"
            className="border border-[#27272a] hover:border-[#3a3a3a] text-[#ededed] px-4 py-2.5 text-xs mono tracking-wider flex items-center gap-2 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            REFRESH
          </button>
          <button
            onClick={runScan}
            disabled={scanning}
            data-testid="quick-scan-btn"
            className="bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold px-5 py-2.5 text-xs tracking-wider flex items-center gap-2 transition-colors"
          >
            {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radar className="w-3.5 h-3.5" />}
            {scanning ? "SCANNING…" : "QUICK SCAN"}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <StatCard testid="stat-total" label="Total Ops" value={summary?.total_opportunities || 0} sub="all-time" />
        <StatCard testid="stat-new" label="New" value={summary?.new_count || 0} sub="awaiting triage" accent />
        <StatCard testid="stat-sold" label="Sold" value={summary?.sold_count || 0} sub="converted" />
        <StatCard
          testid="stat-revenue"
          label="Est. Revenue"
          value={`$${Math.round(summary?.total_revenue || 0).toLocaleString()}`}
          sub="from sold ops"
        />
      </div>

      {/* Two column: pipeline + recent */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Pipeline */}
        <div className="sharp-card p-6 lg:col-span-1">
          <div className="overline mb-4">// pipeline</div>
          <div className="space-y-4" data-testid="pipeline-section">
            {[
              { key: "new_count", label: "NEW", color: "#a1a1aa" },
              { key: "approved_count", label: "APPROVED", color: "#0044ff" },
              { key: "contacted_count", label: "CONTACTED", color: "#ffd700" },
              { key: "sold_count", label: "SOLD", color: "#00ff88" },
              { key: "rejected_count", label: "REJECTED", color: "#ff2a2a" },
            ].map((row) => {
              const total = summary?.total_opportunities || 1;
              const val = summary?.[row.key] || 0;
              const pct = Math.round((val / total) * 100);
              return (
                <div key={row.key}>
                  <div className="flex justify-between mono text-xs mb-2">
                    <span className="text-[#a1a1aa] tracking-widest">{row.label}</span>
                    <span>{val}</span>
                  </div>
                  <div className="score-bar">
                    <div className="score-bar-fill" style={{ width: `${pct}%`, background: row.color }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-[#27272a]">
            <div className="overline mb-3">// sources</div>
            {Object.entries(summary?.by_source || {}).length === 0 && (
              <div className="mono text-xs text-[#a1a1aa]">No data yet. Run a scan.</div>
            )}
            {Object.entries(summary?.by_source || {}).map(([src, n]) => (
              <div key={src} className="flex justify-between mono text-xs py-1.5 border-b border-[#141414] last:border-0">
                <span className="text-[#a1a1aa] uppercase">{src}</span>
                <span>{n}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent opportunities */}
        <div className="sharp-card p-6 lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <div className="overline">// live feed</div>
            <Link to="/app/opportunities" className="mono text-xs text-[#ffd700] hover:underline">
              VIEW ALL →
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-[#27272a]" data-testid="empty-state">
              <Radar className="w-8 h-8 mx-auto text-[#a1a1aa] mb-4" />
              <div className="mono text-sm text-[#a1a1aa] mb-4">No opportunities yet. Run your first scan.</div>
              <button
                onClick={runScan}
                disabled={scanning}
                data-testid="empty-scan-btn"
                className="bg-[#ffd700] hover:bg-[#e6c200] text-black font-bold px-4 py-2 text-xs tracking-wider"
              >
                {scanning ? "SCANNING…" : "SCAN NOW"}
              </button>
            </div>
          ) : (
            <div className="space-y-px bg-[#27272a]" data-testid="recent-opps-list">
              {recent.map((o, i) => (
                <motion.div
                  key={o.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="bg-[#0a0a0a] p-4 hover:bg-[#141414] transition-colors"
                >
                  <Link to={`/app/opportunities/${o.id}`} className="block">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="mono text-[10px] uppercase tracking-widest text-[#a1a1aa]">
                            {o.source}
                          </span>
                          <span className="mono text-[10px] text-[#3a3a3a]">·</span>
                          <span className="mono text-[10px] tracking-widest text-[#a1a1aa]">
                            {o.automation_type || "Analyzing…"}
                          </span>
                        </div>
                        <div className="text-sm text-[#ededed] truncate">{o.title}</div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="mono text-xs">{o.automation_score}<span className="text-[#3a3a3a]">/100</span></div>
                          <div className="w-16 mt-1"><ScoreBar score={o.automation_score} /></div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#a1a1aa]" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
