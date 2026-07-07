import { Link } from "react-router-dom";
import { ArrowRight, Zap, Radar, Bot, Send, BarChart3, MessageSquare, Terminal } from "lucide-react";
import { motion } from "framer-motion";

const heroImg = "https://static.prod-images.emergentagent.com/jobs/722a516e-e6b8-4730-9bc2-d91f4ff96ef3/images/a0e73ed9f4e5df46f325c7d4bf5f54f033a8cb38710bc9c18414f7dec65897da.png";

const stats = [
  { label: "SOURCES SCANNED", value: "Reddit + Fiverr + Upwork" },
  { label: "DETECTION MODE", value: "LLM + KEYWORD HYBRID" },
  { label: "DEMO FORMATS", value: "CODE / TEXT / MOCKUP / VIDEO" },
  { label: "CONTROL SURFACE", value: "WEB + TELEGRAM" },
];

const features = [
  {
    icon: Radar,
    title: "Real-time scanner",
    desc: "Continuously scans Reddit hire boards + curated freelance streams. Flags every gig that can be end-to-end automated.",
  },
  {
    icon: Bot,
    title: "AI opportunity analysis",
    desc: "Claude Sonnet 4.5 (or GPT-5.2 / Gemini 3) scores each task 0-100 on automatability with reasoning, suggested tools, and pricing.",
  },
  {
    icon: Terminal,
    title: "One-click demo generator",
    desc: "Turn any opportunity into a working Python demo, mockup spec, video script, or implementation plan — instantly.",
  },
  {
    icon: Send,
    title: "Outreach that converts",
    desc: "AI-crafted, personalised pitches in your voice. Track drafts → sent → replied → converted.",
  },
  {
    icon: MessageSquare,
    title: "Telegram command center",
    desc: "Approve, reject, or launch outreach from your phone. Push alerts the moment a high-value opportunity lands.",
  },
  {
    icon: BarChart3,
    title: "Revenue analytics",
    desc: "Conversion funnels, source breakdown, and revenue tracking. Know exactly where your money comes from.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] overflow-x-hidden">
      {/* Header */}
      <header className="glass sticky top-0 z-50 border-b border-[#27272a]">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" data-testid="logo-home">
            <div className="w-8 h-8 bg-[#ffd700] flex items-center justify-center">
              <Zap className="w-5 h-5 text-black" strokeWidth={3} />
            </div>
            <div>
              <div className="display font-black text-lg leading-none tracking-tighter">AUTONOMIZE</div>
              <div className="overline text-[9px] mt-0.5">v1.0 // COMMAND CENTER</div>
            </div>
          </Link>
          <nav className="flex items-center gap-4">
            <a href="#features" className="hidden md:block text-sm text-[#a1a1aa] hover:text-[#ededed]">
              Features
            </a>
            <a href="#how" className="hidden md:block text-sm text-[#a1a1aa] hover:text-[#ededed]">
              How it works
            </a>
            <Link
              to="/auth"
              data-testid="header-signin-btn"
              className="text-sm text-[#a1a1aa] hover:text-[#ededed] px-3 py-2"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              data-testid="header-cta-btn"
              className="bg-[#ffd700] hover:bg-[#e6c200] text-black text-sm font-bold px-4 py-2 tracking-wide transition-colors"
            >
              GET ACCESS
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `url(${heroImg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/70 via-[#0a0a0a]/85 to-[#0a0a0a]" />
        <div className="absolute inset-0 grid-bg opacity-40" />

        <div className="relative max-w-7xl mx-auto px-6 md:px-8 pt-20 pb-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-4xl"
          >
            <div className="inline-flex items-center gap-2 border border-[#27272a] bg-black/60 px-3 py-1.5 mb-8 backdrop-blur-sm">
              <div className="w-1.5 h-1.5 bg-[#ffd700] rounded-full pulse-dot" />
              <span className="overline text-[10px]">Live · scanning 5 subreddits</span>
            </div>

            <h1 className="display font-black text-5xl sm:text-6xl lg:text-7xl xl:text-8xl tracking-tighter leading-[0.95] mb-8">
              We find gigs.<br />
              <span className="text-[#ffd700]">Bots do the work.</span><br />
              You take the money.
            </h1>

            <p className="text-base md:text-lg text-[#a1a1aa] max-w-2xl leading-relaxed mb-10">
              An always-on scanner that watches Reddit, Fiverr and Upwork for freelance tasks that
              can be <span className="text-[#ededed]">fully automated</span>.
              Claude-powered analysis, instant demo generation, and a
              Telegram command center so you close deals from your phone.
            </p>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Link
                to="/auth?mode=register"
                data-testid="hero-cta-btn"
                className="group bg-[#ffd700] hover:bg-[#e6c200] text-black font-bold px-6 py-4 tracking-wide flex items-center gap-2 transition-all"
              >
                LAUNCH COMMAND CENTER
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/auth"
                data-testid="hero-secondary-btn"
                className="border border-[#27272a] hover:border-[#3a3a3a] bg-black/40 backdrop-blur-sm text-[#ededed] px-6 py-4 tracking-wide transition-all"
              >
                SIGN IN
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Stats bar */}
        <div className="relative border-y border-[#27272a] bg-black/60 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-6 md:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                viewport={{ once: true }}
              >
                <div className="overline mb-2">{s.label}</div>
                <div className="mono text-sm text-[#ededed] tracking-tight">{s.value}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 md:px-8 py-24">
        <div className="mb-16 max-w-2xl">
          <div className="overline mb-4">// Capabilities</div>
          <h2 className="display font-black text-4xl md:text-5xl tracking-tighter mb-4">
            Every step. Automated.
          </h2>
          <p className="text-[#a1a1aa] leading-relaxed">
            From discovery to delivery — this platform runs the entire freelance-arbitrage loop
            while you focus on shipping.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              viewport={{ once: true }}
              className="sharp-card p-6 group"
            >
              <div className="w-10 h-10 border border-[#27272a] flex items-center justify-center mb-6 group-hover:border-[#ffd700] group-hover:bg-[#ffd700]/10 transition-all">
                <f.icon className="w-5 h-5 text-[#ffd700]" strokeWidth={2} />
              </div>
              <h3 className="display text-xl font-bold tracking-tight mb-2">{f.title}</h3>
              <p className="text-sm text-[#a1a1aa] leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-[#27272a] bg-[#0d0d0d]">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-24">
          <div className="mb-16 max-w-2xl">
            <div className="overline mb-4">// Pipeline</div>
            <h2 className="display font-black text-4xl md:text-5xl tracking-tighter">
              Four moves. Zero friction.
            </h2>
          </div>

          <div className="grid md:grid-cols-4 gap-px bg-[#27272a]">
            {[
              { n: "01", t: "Scan", d: "Reddit + curated Fiverr / Upwork streams pulled every scan." },
              { n: "02", t: "Score", d: "Hybrid LLM + keyword engine ranks each gig 0-100." },
              { n: "03", t: "Demo", d: "One click generates working code, mockup, or plan." },
              { n: "04", t: "Close", d: "AI outreach + Telegram approvals → converted revenue." },
            ].map((s, i) => (
              <div key={s.n} className="bg-[#0a0a0a] p-8">
                <div className="mono text-[#ffd700] text-xs mb-6">STEP {s.n}</div>
                <div className="display text-3xl font-black tracking-tighter mb-3">{s.t}</div>
                <p className="text-sm text-[#a1a1aa] leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 md:px-8 py-24">
        <div className="sharp-card p-12 md:p-16 text-center relative overflow-hidden">
          <div className="absolute inset-0 grid-bg-fine opacity-50" />
          <div className="relative">
            <div className="overline mb-4">// Ready to run</div>
            <h2 className="display font-black text-4xl md:text-5xl lg:text-6xl tracking-tighter mb-6">
              Stop bidding. <br className="md:hidden" />
              <span className="text-[#ffd700]">Start harvesting.</span>
            </h2>
            <p className="text-[#a1a1aa] max-w-xl mx-auto mb-8">
              Free while in beta. Bring your own Telegram bot, or connect Cash App / PayPal QR codes to close deals.
            </p>
            <Link
              to="/auth?mode=register"
              data-testid="footer-cta-btn"
              className="inline-flex items-center gap-2 bg-[#ffd700] hover:bg-[#e6c200] text-black font-bold px-8 py-4 tracking-wide transition-all"
            >
              CLAIM YOUR CONSOLE
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#27272a]">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-8 flex items-center justify-between text-xs text-[#a1a1aa]">
          <span className="mono">© 2026 Autonomize — Automation Command Center</span>
          <span className="mono">v1.0 · built with claude sonnet 4.5</span>
        </div>
      </footer>
    </div>
  );
}
