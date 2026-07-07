import { useEffect, useState } from "react";
import { NavLink, useNavigate, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import {
  LayoutDashboard,
  Radar,
  MessageSquareText,
  BarChart3,
  Settings as SettingsIcon,
  Zap,
  LogOut,
  User,
} from "lucide-react";
import { useAuth } from "../lib/auth";

const links = [
  { to: "/app", label: "Command", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/app/opportunities", label: "Opportunities", icon: Radar, testid: "nav-opportunities" },
  { to: "/app/outreach", label: "Outreach", icon: MessageSquareText, testid: "nav-outreach" },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3, testid: "nav-analytics" },
  { to: "/app/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    if (!localStorage.getItem("acc_token")) navigate("/auth");
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [navigate]);

  return (
    <div className="min-h-screen flex bg-[#0a0a0a] text-[#ededed]">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[#27272a] flex flex-col shrink-0" data-testid="app-sidebar">
        <div className="p-6 border-b border-[#27272a]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#ffd700] flex items-center justify-center">
              <Zap className="w-5 h-5 text-black" strokeWidth={3} />
            </div>
            <div>
              <div className="display font-black text-lg leading-none tracking-tighter">AUTONOMIZE</div>
              <div className="overline text-[10px] mt-1">Command Center</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 py-4">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              data-testid={l.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-6 py-3 text-sm border-l-2 transition-all ${
                  isActive
                    ? "border-[#ffd700] bg-[#141414] text-[#ffd700]"
                    : "border-transparent text-[#a1a1aa] hover:text-[#ededed] hover:bg-[#141414]"
                }`
              }
            >
              <l.icon className="w-4 h-4" strokeWidth={2} />
              <span className="tracking-wide">{l.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[#27272a] space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#a1a1aa]">
            <User className="w-3.5 h-3.5" />
            <span data-testid="user-email" className="truncate">{user?.email || "guest"}</span>
          </div>
          <button
            onClick={logout}
            data-testid="logout-btn"
            className="w-full flex items-center gap-2 text-xs text-[#a1a1aa] hover:text-[#ff2a2a] py-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            SIGN OUT
          </button>
          <a
            href="https://emergent.sh"
            target="_blank"
            rel="noreferrer"
            data-testid="emergent-credit-link"
            className="block pt-3 mt-2 border-t border-[#27272a] mono text-[10px] tracking-widest text-[#a1a1aa] hover:text-[#ffd700] transition-colors"
          >
            BUILT BY <span className="text-[#ffd700]">EMERGENT</span> · E1
          </a>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="glass px-8 py-3 border-b border-[#27272a] flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-[#00ff88] rounded-full pulse-dot" />
              <span className="mono text-xs text-[#a1a1aa]">SYSTEM ONLINE</span>
            </div>
          </div>
          <div className="mono text-xs text-[#a1a1aa] tracking-wider">
            {now.toISOString().replace("T", " ").slice(0, 19)} UTC
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#141414",
            border: "1px solid #27272a",
            color: "#ededed",
            borderRadius: "2px",
            fontFamily: "JetBrains Mono, monospace",
          },
        }}
      />
    </div>
  );
}
