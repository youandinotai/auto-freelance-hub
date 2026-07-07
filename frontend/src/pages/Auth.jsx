import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { Zap, ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth";

export default function Auth() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get("mode") === "register" ? "register" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, register, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate("/app");
  }, [user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
        toast.success("Signed in.");
      } else {
        await register(email, password, name);
        toast.success("Account created.");
      }
      navigate("/app");
    } catch (err) {
      const msg = err?.response?.data?.detail || "Authentication failed.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] flex">
      {/* Left: form */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 md:px-12">
        <div className="w-full max-w-md">
          <Link to="/" className="flex items-center gap-2 mb-12" data-testid="auth-logo">
            <div className="w-8 h-8 bg-[#ffd700] flex items-center justify-center">
              <Zap className="w-5 h-5 text-black" strokeWidth={3} />
            </div>
            <div>
              <div className="display font-black text-lg leading-none tracking-tighter">AUTONOMIZE</div>
              <div className="overline text-[9px] mt-0.5">command center</div>
            </div>
          </Link>

          <div className="overline mb-3">// {mode === "login" ? "Access" : "Provision"}</div>
          <h1 className="display font-black text-4xl md:text-5xl tracking-tighter mb-2">
            {mode === "login" ? "Sign in" : "Create console"}
          </h1>
          <p className="text-sm text-[#a1a1aa] mb-10">
            {mode === "login"
              ? "Resume orchestrating your automation pipeline."
              : "Start scanning the freelance frontier."}
          </p>

          <form onSubmit={submit} className="space-y-4" data-testid="auth-form">
            {mode === "register" && (
              <div>
                <label className="overline block mb-2">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-name"
                  className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] focus:outline-none transition-colors"
                  placeholder="Alex"
                />
              </div>
            )}
            <div>
              <label className="overline block mb-2">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="input-email"
                className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] focus:outline-none transition-colors"
                placeholder="you@domain.com"
              />
            </div>
            <div>
              <label className="overline block mb-2">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="input-password"
                className="w-full bg-[#0a0a0a] border border-[#27272a] px-4 py-3 mono text-sm focus:border-[#ffd700] focus:outline-none transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="auth-submit-btn"
              className="w-full bg-[#ffd700] hover:bg-[#e6c200] disabled:opacity-60 text-black font-bold py-3 tracking-wide flex items-center justify-center gap-2 mt-6 transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {mode === "login" ? "SIGN IN" : "CREATE ACCOUNT"}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <button
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            data-testid="toggle-auth-mode-btn"
            className="mt-8 text-xs text-[#a1a1aa] hover:text-[#ffd700] mono transition-colors"
          >
            {mode === "login" ? "→ New here? Create console" : "→ Already have access? Sign in"}
          </button>
        </div>
      </div>

      {/* Right: visual */}
      <div className="hidden lg:flex flex-1 relative border-l border-[#27272a] overflow-hidden">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage: `url(https://static.prod-images.emergentagent.com/jobs/722a516e-e6b8-4730-9bc2-d91f4ff96ef3/images/a0e73ed9f4e5df46f325c7d4bf5f54f033a8cb38710bc9c18414f7dec65897da.png)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a]/70 to-transparent" />
        <div className="absolute inset-0 grid-bg opacity-40" />
        <div className="relative p-12 flex flex-col justify-end">
          <div className="overline mb-4 text-[#ffd700]">// live feed</div>
          <div className="display text-3xl font-black tracking-tighter max-w-md mb-6">
            &ldquo;Automation is the moat. This is the map.&rdquo;
          </div>
          <div className="mono text-xs text-[#a1a1aa]">
            → 47 opportunities scored last week<br />
            → 12 auto-approved via Telegram<br />
            → Average time to demo: 4 seconds
          </div>
        </div>
      </div>
    </div>
  );
}
