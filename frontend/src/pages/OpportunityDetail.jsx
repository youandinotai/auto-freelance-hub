import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, X, Send, Code2, FileText, Play, Layers, Loader2, ExternalLink, Trash2, Copy } from "lucide-react";
import { toast } from "sonner";
import { opportunities, demos, outreach } from "../lib/api";

const DEMO_TYPES = [
  { key: "code", label: "Code", icon: Code2 },
  { key: "text", label: "Plan", icon: FileText },
  { key: "mockup", label: "Mockup", icon: Layers },
  { key: "video", label: "Video Script", icon: Play },
];

function ScoreBar({ score }) {
  const s = Math.max(0, Math.min(100, score || 0));
  const color = s >= 70 ? "#ffd700" : s >= 40 ? "#0044ff" : "#a1a1aa";
  return (
    <div className="score-bar w-full">
      <div className="score-bar-fill" style={{ width: `${s}%`, background: color }} />
    </div>
  );
}

export default function OpportunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [opp, setOpp] = useState(null);
  const [demoList, setDemoList] = useState([]);
  const [outreachList, setOutreachList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generatingDemo, setGeneratingDemo] = useState(null);
  const [generatingOutreach, setGeneratingOutreach] = useState(false);
  const [outreachTone, setOutreachTone] = useState("professional");

  const load = async () => {
    setLoading(true);
    try {
      const [o, d, om] = await Promise.all([
        opportunities.get(id),
        demos.list(id),
        outreach.list({ opportunity_id: id }),
      ]);
      setOpp(o.data);
      setDemoList(d.data);
      setOutreachList(om.data);
    } catch (e) {
      toast.error("Failed to load opportunity");
      navigate("/app/opportunities");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const updateStatus = async (status) => {
    try {
      await opportunities.update(id, { status });
      toast.success(`Marked as ${status}`);
      await load();
    } catch (e) {
      toast.error("Update failed");
    }
  };

  const genDemo = async (type) => {
    setGeneratingDemo(type);
    toast.info(`Generating ${type} demo with Claude…`);
    try {
      await demos.create(id, type);
      toast.success("Demo generated");
      await load();
    } catch (e) {
      toast.error("Demo generation failed");
    } finally {
      setGeneratingDemo(null);
    }
  };

  const genOutreach = async () => {
    setGeneratingOutreach(true);
    toast.info("Crafting outreach…");
    try {
      await outreach.create(id, outreachTone);
      toast.success("Outreach drafted");
      await load();
    } catch (e) {
      toast.error("Outreach generation failed");
    } finally {
      setGeneratingOutreach(false);
    }
  };

  const markSent = async (oid) => {
    try {
      await outreach.update(oid, { status: "sent" });
      toast.success("Marked as sent");
      await load();
    } catch (e) { toast.error("Update failed"); }
  };

  const markConverted = async (oid) => {
    try {
      await outreach.update(oid, { status: "converted" });
      toast.success("Converted!");
      await load();
    } catch (e) { toast.error("Update failed"); }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  if (loading || !opp) {
    return <div className="p-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" /></div>;
  }

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-6xl">
      <Link
        to="/app/opportunities"
        data-testid="back-btn"
        className="mono text-xs text-[#a1a1aa] hover:text-[#ffd700] flex items-center gap-2 mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> BACK TO RADAR
      </Link>

      {/* Header */}
      <div className="sharp-card p-8 mb-6">
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="mono text-[10px] uppercase tracking-widest px-2 py-1 bg-[#141414] border border-[#27272a]">
            {opp.source}
          </span>
          <span className="mono text-[10px] uppercase tracking-widest px-2 py-1 bg-[#0044ff]/10 border border-[#0044ff]/40 text-[#4d7fff]">
            {opp.automation_type}
          </span>
          <span className="mono text-[10px] uppercase tracking-widest px-2 py-1 bg-[#141414] border border-[#27272a]">
            status: {opp.status}
          </span>
        </div>

        <h1 className="display text-3xl md:text-4xl font-black tracking-tighter mb-4">{opp.title}</h1>

        {opp.source_url && (
          <a
            href={opp.source_url}
            target="_blank"
            rel="noreferrer"
            className="mono text-xs text-[#ffd700] hover:underline flex items-center gap-1 mb-6"
          >
            <ExternalLink className="w-3 h-3" /> VIEW ORIGINAL POST
          </a>
        )}

        <div className="grid md:grid-cols-4 gap-4 mb-6">
          <div>
            <div className="overline mb-2">Score</div>
            <div className="flex items-baseline gap-1">
              <span className="display text-4xl font-black text-[#ffd700]">{opp.automation_score}</span>
              <span className="mono text-xs text-[#a1a1aa]">/100</span>
            </div>
            <div className="mt-2"><ScoreBar score={opp.automation_score} /></div>
          </div>
          <div>
            <div className="overline mb-2">Est. Build Time</div>
            <div className="display text-2xl font-black">
              {opp.time_estimate_hours ? `${opp.time_estimate_hours}h` : "—"}
            </div>
          </div>
          <div>
            <div className="overline mb-2">Recommended Price</div>
            <div className="display text-2xl font-black">
              ${Math.round(opp.estimated_value || 0)}
            </div>
          </div>
          <div>
            <div className="overline mb-2">Poster</div>
            <div className="mono text-sm text-[#ededed]">{opp.poster || "unknown"}</div>
          </div>
        </div>

        <div className="border-t border-[#27272a] pt-6">
          <div className="overline mb-2">// task description</div>
          <p className="mono text-sm text-[#ededed] whitespace-pre-wrap leading-relaxed">{opp.description}</p>
        </div>

        {opp.automation_reasoning && (
          <div className="border-t border-[#27272a] mt-6 pt-6">
            <div className="overline mb-2">// ai analysis</div>
            <p className="mono text-sm text-[#a1a1aa] leading-relaxed">{opp.automation_reasoning}</p>
            {opp.suggested_tools?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {opp.suggested_tools.map((t) => (
                  <span key={t} className="mono text-[10px] uppercase tracking-widest px-2 py-1 bg-[#ffd700]/10 text-[#ffd700] border border-[#ffd700]/30">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 mt-6">
          <button onClick={() => updateStatus("approved")} data-testid="approve-btn" className="border border-[#0044ff]/60 text-[#4d7fff] hover:bg-[#0044ff]/10 px-4 py-2 text-xs mono tracking-widest flex items-center gap-2">
            <Check className="w-3.5 h-3.5" /> APPROVE
          </button>
          <button onClick={() => updateStatus("rejected")} data-testid="reject-btn" className="border border-[#ff2a2a]/60 text-[#ff5555] hover:bg-[#ff2a2a]/10 px-4 py-2 text-xs mono tracking-widest flex items-center gap-2">
            <X className="w-3.5 h-3.5" /> REJECT
          </button>
          <button onClick={() => updateStatus("sold")} data-testid="mark-sold-btn" className="border border-[#00ff88]/60 text-[#00ff88] hover:bg-[#00ff88]/10 px-4 py-2 text-xs mono tracking-widest flex items-center gap-2">
            MARK SOLD
          </button>
        </div>
      </div>

      {/* Demo section */}
      <div className="sharp-card p-8 mb-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <div className="overline mb-2">// demo generator</div>
            <h2 className="display text-2xl font-bold tracking-tight">Generate a working demo</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-6">
          {DEMO_TYPES.map((d) => (
            <button
              key={d.key}
              onClick={() => genDemo(d.key)}
              disabled={generatingDemo === d.key}
              data-testid={`gen-demo-${d.key}-btn`}
              className="sharp-card p-4 hover:border-[#ffd700] disabled:opacity-60 flex flex-col items-center gap-2 transition-colors"
            >
              {generatingDemo === d.key ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#ffd700]" />
              ) : (
                <d.icon className="w-5 h-5 text-[#ffd700]" />
              )}
              <span className="mono text-xs tracking-widest uppercase">{d.label}</span>
            </button>
          ))}
        </div>

        {demoList.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#27272a] mono text-xs text-[#a1a1aa]">
            No demos yet. Pick a format above.
          </div>
        ) : (
          <div className="space-y-4" data-testid="demo-list">
            {demoList.map((d) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="border border-[#27272a]"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#27272a] bg-[#0d0d0d]">
                  <div className="flex items-center gap-3">
                    <span className="mono text-[10px] uppercase tracking-widest text-[#ffd700]">{d.demo_type}</span>
                    <span className="mono text-xs text-[#ededed]">{d.title}</span>
                  </div>
                  <button onClick={() => copyText(d.content)} className="text-[#a1a1aa] hover:text-[#ffd700]" title="Copy">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-4 bg-[#0a0a0a]">
                  <pre className="mono text-xs text-[#d4d4d8] whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
                    {d.content}
                  </pre>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Outreach section */}
      <div className="sharp-card p-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <div className="overline mb-2">// outreach</div>
            <h2 className="display text-2xl font-bold tracking-tight">Pitch this opportunity</h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-center mb-6">
          <select
            value={outreachTone}
            onChange={(e) => setOutreachTone(e.target.value)}
            data-testid="tone-select"
            className="bg-[#0a0a0a] border border-[#27272a] px-3 py-2 mono text-xs focus:border-[#ffd700] outline-none"
          >
            <option value="professional">professional</option>
            <option value="friendly">friendly</option>
            <option value="direct">direct</option>
          </select>
          <button
            onClick={genOutreach}
            disabled={generatingOutreach}
            data-testid="gen-outreach-btn"
            className="bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold px-4 py-2 text-xs tracking-widest flex items-center gap-2"
          >
            {generatingOutreach ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            GENERATE MESSAGE
          </button>
        </div>

        {outreachList.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#27272a] mono text-xs text-[#a1a1aa]">
            No outreach drafts yet.
          </div>
        ) : (
          <div className="space-y-4" data-testid="outreach-list">
            {outreachList.map((m) => (
              <div key={m.id} className="border border-[#27272a]">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#27272a] bg-[#0d0d0d]">
                  <div className="flex items-center gap-3">
                    <span className="mono text-[10px] uppercase tracking-widest text-[#ffd700]">{m.tone}</span>
                    <span className={`mono text-[10px] uppercase tracking-widest px-2 py-0.5 border ${
                      m.status === "sent" ? "border-[#ffd700] text-[#ffd700]" :
                      m.status === "converted" ? "border-[#00ff88] text-[#00ff88]" :
                      "border-[#27272a] text-[#a1a1aa]"
                    }`}>{m.status}</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => copyText(m.message)} className="mono text-[10px] tracking-widest text-[#a1a1aa] hover:text-[#ffd700] px-2 py-1">COPY</button>
                    {m.status === "draft" && (
                      <button onClick={() => markSent(m.id)} data-testid={`mark-sent-${m.id}`} className="mono text-[10px] tracking-widest text-[#ffd700] hover:text-white px-2 py-1">MARK SENT</button>
                    )}
                    {m.status !== "converted" && (
                      <button onClick={() => markConverted(m.id)} data-testid={`mark-converted-${m.id}`} className="mono text-[10px] tracking-widest text-[#00ff88] hover:text-white px-2 py-1">CONVERTED</button>
                    )}
                  </div>
                </div>
                <div className="p-4 bg-[#0a0a0a]">
                  <p className="mono text-sm text-[#ededed] whitespace-pre-wrap leading-relaxed">{m.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
