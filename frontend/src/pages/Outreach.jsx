import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Loader2, ExternalLink, Send, Check } from "lucide-react";
import { toast } from "sonner";
import { outreach } from "../lib/api";

const STATUSES = ["all", "draft", "sent", "replied", "converted", "declined"];

const statusStyles = {
  draft: "border-[#27272a] text-[#a1a1aa]",
  sent: "border-[#ffd700]/50 text-[#ffd700]",
  replied: "border-[#0044ff]/50 text-[#4d7fff]",
  converted: "border-[#00ff88]/50 text-[#00ff88]",
  declined: "border-[#ff2a2a]/50 text-[#ff5555]",
};

export default function Outreach() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (status !== "all") params.status = status;
      const r = await outreach.list(params);
      setItems(r.data);
    } catch (e) {
      toast.error("Failed to load outreach");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [status]);

  const bump = async (id, s) => {
    try {
      await outreach.update(id, { status: s });
      toast.success(`Marked as ${s}`);
      load();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-[1400px]">
      <div className="mb-8">
        <div className="overline mb-2">// outreach</div>
        <h1 className="display font-black text-4xl md:text-5xl tracking-tighter">Outreach queue</h1>
        <p className="text-sm text-[#a1a1aa] mt-2">Every message drafted, sent, and converted.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            data-testid={`outreach-filter-${s}`}
            className={`mono text-[10px] px-3 py-1.5 tracking-widest uppercase border transition-colors ${
              status === s
                ? "border-[#ffd700] text-[#ffd700] bg-[#ffd700]/10"
                : "border-[#27272a] text-[#a1a1aa] hover:border-[#3a3a3a]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" /></div>
      ) : items.length === 0 ? (
        <div className="py-24 text-center border border-dashed border-[#27272a]" data-testid="empty-outreach">
          <Send className="w-8 h-8 mx-auto text-[#a1a1aa] mb-4" />
          <div className="mono text-sm text-[#a1a1aa] mb-2">No outreach messages match this filter.</div>
          <div className="mono text-xs text-[#a1a1aa]">Open an opportunity to generate one.</div>
        </div>
      ) : (
        <div className="space-y-3" data-testid="outreach-messages-list">
          {items.map((m, i) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="sharp-card p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`mono text-[10px] uppercase tracking-widest px-2 py-0.5 border ${statusStyles[m.status]}`}>{m.status}</span>
                  <span className="mono text-[10px] uppercase tracking-widest text-[#a1a1aa]">{m.tone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/app/opportunities/${m.opportunity_id}`}
                    className="mono text-[10px] tracking-widest text-[#a1a1aa] hover:text-[#ffd700] flex items-center gap-1"
                  >
                    OPPORTUNITY <ExternalLink className="w-3 h-3" />
                  </Link>
                  {m.status === "draft" && (
                    <button
                      onClick={() => bump(m.id, "sent")}
                      data-testid={`bump-sent-${m.id}`}
                      className="mono text-[10px] tracking-widest text-[#ffd700] hover:text-white border border-[#ffd700]/40 px-2 py-1"
                    >
                      MARK SENT
                    </button>
                  )}
                  {m.status !== "converted" && m.status !== "declined" && (
                    <button
                      onClick={() => bump(m.id, "converted")}
                      data-testid={`bump-converted-${m.id}`}
                      className="mono text-[10px] tracking-widest text-[#00ff88] hover:text-white border border-[#00ff88]/40 px-2 py-1 flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" /> CONVERTED
                    </button>
                  )}
                </div>
              </div>
              <p className="mono text-sm text-[#ededed] whitespace-pre-wrap leading-relaxed">{m.message}</p>
              <div className="mono text-[10px] text-[#a1a1aa] mt-3">
                created {(m.created_at || "").slice(0, 19).replace("T", " ")}
                {m.sent_at ? ` · sent ${m.sent_at.slice(0, 19).replace("T", " ")}` : ""}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
