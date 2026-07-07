import { useEffect, useState } from "react";
import { Loader2, Trash2, Upload, Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { settings, payments } from "../lib/api";

export default function Settings() {
  const [s, setS] = useState({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pms, setPms] = useState([]);
  const [pmForm, setPmForm] = useState({ type: "cashapp", handle: "", qr_image_base64: "", is_default: false });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [se, pl] = await Promise.all([settings.get(), payments.list()]);
      setS(se.data);
      setPms(pl.data);
    } catch (e) {
      toast.error("Failed to load settings");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await settings.update({
        telegram_bot_token: s.telegram_bot_token || "",
        telegram_chat_id: s.telegram_chat_id || "",
        default_model: s.default_model,
        default_provider: s.default_provider,
      });
      toast.success("Settings saved");
    } catch (e) { toast.error("Save failed"); }
    finally { setSaving(false); }
  };

  const testTelegram = async () => {
    setTesting(true);
    try {
      const r = await settings.telegramTest();
      if (r.data.ok) toast.success("Telegram message sent!");
      else toast.error(r.data.description || r.data.error || "Test failed");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Test failed");
    } finally { setTesting(false); }
  };

  const onQrUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500000) return toast.error("QR image too large (max 500KB)");
    const reader = new FileReader();
    reader.onload = () => setPmForm({ ...pmForm, qr_image_base64: reader.result });
    reader.readAsDataURL(file);
  };

  const addPm = async (e) => {
    e.preventDefault();
    try {
      await payments.create(pmForm);
      toast.success("Payment method added");
      setPmForm({ type: "cashapp", handle: "", qr_image_base64: "", is_default: false });
      await load();
    } catch (e) { toast.error("Failed to add payment"); }
  };

  const delPm = async (id) => {
    try {
      await payments.remove(id);
      toast.success("Removed");
      load();
    } catch { toast.error("Delete failed"); }
  };

  const copyText = (t) => { navigator.clipboard.writeText(t); toast.success("Copied"); };

  if (loading) return <div className="p-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#ffd700]" /></div>;

  const webhookUrl = `${process.env.REACT_APP_BACKEND_URL}/api/telegram/webhook`;

  return (
    <div className="p-6 md:p-8 lg:p-12 max-w-4xl">
      <div className="mb-8">
        <div className="overline mb-2">// settings</div>
        <h1 className="display font-black text-4xl md:text-5xl tracking-tighter">System config</h1>
      </div>

      {/* Telegram */}
      <div className="sharp-card p-6 mb-6">
        <div className="overline mb-2">// telegram bot</div>
        <h2 className="display text-2xl font-bold tracking-tight mb-4">Command center on your phone</h2>
        <p className="mono text-xs text-[#a1a1aa] mb-6 leading-relaxed">
          1. Message @BotFather on Telegram → /newbot → copy the token below.<br/>
          2. Set the webhook URL below on Telegram (or via curl).<br/>
          3. Start a chat with your bot & send /start — the chat ID will be captured automatically.
        </p>

        <div className="grid gap-4">
          <div>
            <label className="overline block mb-2">Bot Token</label>
            <input
              type="text"
              value={s.telegram_bot_token || ""}
              onChange={(e) => setS({ ...s, telegram_bot_token: e.target.value })}
              data-testid="telegram-token-input"
              placeholder="123456:ABCDEF-..."
              className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
            />
          </div>

          <div>
            <label className="overline block mb-2">Chat ID (auto-captured)</label>
            <input
              type="text"
              value={s.telegram_chat_id || ""}
              readOnly
              data-testid="telegram-chatid-input"
              className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm text-[#a1a1aa]"
            />
          </div>

          <div>
            <label className="overline block mb-2">Webhook URL — set this on Telegram</label>
            <div className="flex gap-2">
              <input
                readOnly
                value={webhookUrl}
                className="flex-1 bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-xs text-[#ededed]"
              />
              <button onClick={() => copyText(webhookUrl)} className="border border-[#27272a] hover:border-[#ffd700] px-4">
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="mono text-[10px] text-[#a1a1aa] mt-2 leading-relaxed">
              Run once with your bot token:<br/>
              <code className="text-[#ffd700]">{`curl -F url=${webhookUrl} https://api.telegram.org/bot<TOKEN>/setWebhook`}</code>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={saveSettings}
              disabled={saving}
              data-testid="save-settings-btn"
              className="bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold px-5 py-2.5 text-xs tracking-widest flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              SAVE
            </button>
            <button
              onClick={testTelegram}
              disabled={testing || !s.telegram_bot_token || !s.telegram_chat_id}
              data-testid="test-telegram-btn"
              className="border border-[#27272a] hover:border-[#3a3a3a] disabled:opacity-40 text-[#ededed] px-5 py-2.5 text-xs mono tracking-widest"
            >
              {testing ? "SENDING…" : "TEST MESSAGE"}
            </button>
          </div>
        </div>
      </div>

      {/* LLM */}
      <div className="sharp-card p-6 mb-6">
        <div className="overline mb-2">// llm engine</div>
        <h2 className="display text-2xl font-bold tracking-tight mb-4">Model & provider</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="overline block mb-2">Provider</label>
            <select
              value={s.default_provider || "anthropic"}
              onChange={(e) => setS({ ...s, default_provider: e.target.value })}
              data-testid="provider-select"
              className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
            >
              <option value="anthropic">anthropic</option>
              <option value="openai">openai</option>
              <option value="gemini">gemini</option>
            </select>
          </div>
          <div>
            <label className="overline block mb-2">Model</label>
            <input
              type="text"
              value={s.default_model || ""}
              onChange={(e) => setS({ ...s, default_model: e.target.value })}
              data-testid="model-input"
              className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
            />
          </div>
        </div>
        <div className="mono text-[10px] text-[#a1a1aa] mt-3">
          Default: claude-sonnet-4-5-20250929 · Also supported: gpt-5.2, gemini-3-flash-preview
        </div>
      </div>

      {/* Payments */}
      <div className="sharp-card p-6">
        <div className="overline mb-2">// payments</div>
        <h2 className="display text-2xl font-bold tracking-tight mb-4">CashApp / PayPal QR codes</h2>
        <p className="mono text-xs text-[#a1a1aa] mb-6">Upload the QR to include in outreach follow-ups & invoices.</p>

        {/* List */}
        <div className="space-y-3 mb-6" data-testid="payment-methods-list">
          {pms.length === 0 && (
            <div className="mono text-xs text-[#a1a1aa] py-4 border border-dashed border-[#27272a] px-4">No payment methods yet.</div>
          )}
          {pms.map((p) => (
            <div key={p.id} className="border border-[#27272a] p-4 flex items-center gap-4">
              {p.qr_image_base64 && (
                <img src={p.qr_image_base64} alt="qr" className="w-16 h-16 object-cover border border-[#27272a]" />
              )}
              <div className="flex-1">
                <div className="mono text-[10px] uppercase tracking-widest text-[#ffd700]">{p.type} {p.is_default && "· DEFAULT"}</div>
                <div className="mono text-sm">{p.handle}</div>
              </div>
              <button onClick={() => delPm(p.id)} data-testid={`del-pm-${p.id}`} className="text-[#a1a1aa] hover:text-[#ff2a2a]">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Add form */}
        <form onSubmit={addPm} className="border-t border-[#27272a] pt-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="overline block mb-2">Type</label>
              <select
                value={pmForm.type}
                onChange={(e) => setPmForm({ ...pmForm, type: e.target.value })}
                data-testid="pm-type-select"
                className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
              >
                <option value="cashapp">cashapp</option>
                <option value="paypal">paypal</option>
                <option value="other">other</option>
              </select>
            </div>
            <div>
              <label className="overline block mb-2">Handle</label>
              <input
                required
                type="text"
                value={pmForm.handle}
                onChange={(e) => setPmForm({ ...pmForm, handle: e.target.value })}
                data-testid="pm-handle-input"
                placeholder="$yourhandle or paypal.me/…"
                className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] outline-none"
              />
            </div>
          </div>
          <div>
            <label className="overline block mb-2">QR code image (PNG/JPG, max 500KB)</label>
            <div className="flex items-center gap-3">
              <label className="border border-[#27272a] hover:border-[#3a3a3a] px-4 py-2.5 mono text-xs tracking-widest cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5" /> CHOOSE FILE
                <input type="file" accept="image/*" onChange={onQrUpload} className="hidden" data-testid="pm-qr-input" />
              </label>
              {pmForm.qr_image_base64 && <img src={pmForm.qr_image_base64} alt="preview" className="w-16 h-16 object-cover border border-[#27272a]" />}
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pmForm.is_default}
              onChange={(e) => setPmForm({ ...pmForm, is_default: e.target.checked })}
              className="accent-[#ffd700]"
            />
            <span className="mono text-xs">Set as default</span>
          </label>
          <button
            type="submit"
            data-testid="add-pm-btn"
            className="bg-[#ffd700] hover:bg-[#e6c200] text-black font-bold px-5 py-2.5 text-xs tracking-widest"
          >
            ADD PAYMENT METHOD
          </button>
        </form>
      </div>
    </div>
  );
}
