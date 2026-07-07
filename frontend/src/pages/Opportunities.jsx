import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Filter, Plus, ExternalLink, Loader2, Radar, X } from "lucide-react";
import { toast } from "sonner";
import { opportunities, scanner } from "../lib/api";

const STATUSES = ["all", "new", "approved", "contacted", "sold", "rejected"];
const SOURCES = ["all", "reddit", "fiverr", "upwork", "manual"];

function ScoreBar({ score }) {
  const s = Math.max(0, Math.min(100, score || 0));
  const color = s >= 70 ? "#ffd700" : s >= 40 ? "#0044ff" : "#a1a1aa";
  return (
    <div className="score-bar w-full">
      <div className="score-bar-fill" style={{ width: `${s}%`, background: color }} />
    </div>
  );
}

const statusColors = {
  new: "bg-[#a1a1aa]/20 text-[#a1a1aa] border-[#a1a1aa]/40",
  approved: "bg-[#0044ff]/20 text-[#4d7fff] border-[#0044ff]/40",
  contacted: "bg-[#ffd700]/20 text-[#ffd700] border-[#ffd700]/40",
  sold: "bg-[#00ff88]/20 text-[#00ff88] border-[#00ff88]/40",
  rejected: "bg-[#ff2a2a]/20 text-[#ff5555] border-[#ff2a2a]/40",
};

export default function Opportunities() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [minScore, setMinScore] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ title: "", description: "", source_url: "", source: "manual" });
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = { min_score: minScore };
      if (statusFilter !== "all") params.status = statusFilter;
      if (sourceFilter !== "all") params.source = sourceFilter;
      const r = await opportunities.list(params);
      setItems(r.data);
    } catch (e) {
      toast.error("Failed to load opportunities");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter, sourceFilter, minScore]);

  const runScan = async () => {
    setScanning(true);
    toast.info("Running quick scan…");
    try {
      const r = await scanner.quickScan();
      toast.success(`Scanned ${r.data.scanned} · Detected ${r.data.detected}`);
      await load();
    } catch (e) {
      toast.error("Scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const createManual = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await opportunities.create(addForm);
      toast.success("Opportunity added & analyzed");
      setShowAdd(false);
      setAddForm({ title: "", description: "", source_url: "", source: "manual" });
      await load();
    } catch (e) {
      toast.error("Failed to add opportunity");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-[1600px]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="overline mb-2">// opportunities</div>
          <h1 className="display font-black text-4xl md:text-5xl tracking-tighter">Radar</h1>
          <p className="text-sm text-[#a1a1aa] mt-2">
            Every detected freelance gig, ranked by automatability.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowAdd(true)}
            data-testid="add-manual-btn"
            className="border border-[#27272a] hover:border-[#3a3a3a] text-[#ededed] px-4 py-2.5 text-xs mono tracking-wider flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" /> ADD MANUAL
          </button>
          <button
            onClick={runScan}
            disabled={scanning}
            data-testid="scan-btn"
            className="bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold px-5 py-2.5 text-xs tracking-wider flex items-center gap-2"
          >
            {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radar className="w-3.5 h-3.5" />}
            {scanning ? "SCANNING…" : "SCAN"}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="sharp-card p-4 mb-6 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#a1a1aa]" />
          <span className="overline">FILTERS</span>
        </div>
        <div className="flex gap-1 flex-wrap">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              data-testid={`filter-status-${s}`}
              className={`mono text-[10px] px-3 py-1.5 tracking-widest uppercase border transition-colors ${
                statusFilter === s
                  ? "border-[#ffd700] text-[#ffd700] bg-[#ffd700]/10"
                  : "border-[#27272a] text-[#a1a1aa] hover:border-[#3a3a3a]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex gap-1 flex-wrap">
          {SOURCES.map((s) => (
            <button
              key={s}
              onClick={() => setSourceFilter(s)}
              data-testid={`filter-source-${s}`}
              className={`mono text-[10px] px-3 py-1.5 tracking-widest uppercase border transition-colors ${
                sourceFilter === s
                  ? "border-[#0044ff] text-[#4d7fff] bg-[#0044ff]/10"
                  : "border-[#27272a] text-[#a1a1aa] hover:border-[#3a3a3a]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <span className="overline">MIN SCORE</span>
          <input
            type="number"
            min="0"
            max="100"
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            data-testid="filter-min-score"
            className="w-20 bg-[#0a0a0a] border border-[#27272a] px-2 py-1 mono text-xs focus:border-[#ffd700] outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" /></div>
      ) : items.length === 0 ? (
        <div className="py-24 text-center border border-dashed border-[#27272a]" data-testid="empty-opportunities">
          <Radar className="w-8 h-8 mx-auto text-[#a1a1aa] mb-4" />
          <div className="mono text-sm text-[#a1a1aa]">No opportunities match your filters.</div>
        </div>
      ) : (
        <div className="sharp-card overflow-hidden" data-testid="opportunities-table">
          <div className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-[#27272a] bg-[#0d0d0d]">
            <div className="col-span-6 overline">TASK</div>
            <div className="col-span-2 overline">SOURCE</div>
            <div className="col-span-2 overline">SCORE</div>
            <div className="col-span-1 overline">EST $</div>
            <div className="col-span-1 overline text-right">STATUS</div>
          </div>
          <div>
            {items.map((o, i) => (
              <motion.div
                key={o.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.02 }}
                className="grid grid-cols-12 gap-4 px-4 py-4 border-b border-[#141414] hover:bg-[#141414] transition-colors last:border-b-0"
                data-testid={`opp-row-${o.id}`}
              >
                <div className="col-span-6 min-w-0">
                  <Link to={`/app/opportunities/${o.id}`} className="block">
                    <div className="text-sm text-[#ededed] mb-1 truncate">{o.title}</div>
                    <div className="mono text-[10px] text-[#a1a1aa]">
                      {o.automation_type || "Unknown"}
                      {o.time_estimate_hours ? ` · ~${o.time_estimate_hours}h build` : ""}
                    </div>
                  </Link>
                </div>
                <div className="col-span-2 mono text-xs text-[#a1a1aa] uppercase flex items-center gap-2">
                  {o.source}
                  {o.source_url && (
                    <a href={o.source_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                      <ExternalLink className="w-3 h-3 hover:text-[#ffd700]" />
                    </a>
                  )}
                </div>
                <div className="col-span-2">
                  <div className="mono text-xs mb-1">{o.automation_score}<span className="text-[#3a3a3a]">/100</span></div>
                  <ScoreBar score={o.automation_score} />
                </div>
                <div className="col-span-1 mono text-xs text-[#ededed]">
                  ${Math.round(o.estimated_value || 0)}
                </div>
                <div className="col-span-1 text-right">
                  <span className={`mono text-[10px] uppercase px-2 py-0.5 border ${statusColors[o.status] || statusColors.new}`}>
                    {o.status}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Add manual modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" data-testid="add-manual-modal">
          <div className="sharp-card p-8 max-w-2xl w-full">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="overline mb-2">// new opportunity</div>
                <h2 className="display text-2xl font-bold tracking-tight">Add manually</h2>
              </div>
              <button onClick={() => setShowAdd(false)} data-testid="close-modal-btn"><X className="w-5 h-5 text-[#a1a1aa] hover:text-[#ededed]" /></button>
            </div>
            <form onSubmit={createManual} className="space-y-4">
              <div>
                <label className="overline block mb-2">Title *</label>
                <input
                  type="text"
                  required
                  value={addForm.title}
                  onChange={(e) => setAddForm({ ...addForm, title: e.target.value })}
                  data-testid="manual-title-input"
                  className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
                />
              </div>
              <div>
                <label className="overline block mb-2">Description *</label>
                <textarea
                  required
                  rows={5}
                  value={addForm.description}
                  onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                  data-testid="manual-desc-input"
                  className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="overline block mb-2">Source URL</label>
                  <input
                    type="url"
                    value={addForm.source_url}
                    onChange={(e) => setAddForm({ ...addForm, source_url: e.target.value })}
                    className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
                  />
                </div>
                <div>
                  <label className="overline block mb-2">Source</label>
                  <select
                    value={addForm.source}
                    onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                    className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
                  >
                    <option value="manual">manual</option>
                    <option value="reddit">reddit</option>
                    <option value="fiverr">fiverr</option>
                    <option value="upwork">upwork</option>
                    <option value="other">other</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={creating}
                data-testid="submit-manual-btn"
                className="w-full bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold py-3 tracking-wider text-sm mt-4"
              >
                {creating ? "ANALYZING WITH AI…" : "ADD & ANALYZE"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
