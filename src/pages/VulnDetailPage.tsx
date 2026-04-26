import { useState, useEffect, useRef, useCallback } from "react";
import { ScanResult, Vulnerability } from "../types";

interface Props {
  result: ScanResult;
  selectedVuln: Vulnerability | null;
  initialFilter: string;
  onBack: () => void;
  onSelectVuln: (v: Vulnerability) => void;
}

const riskConfig = {
  high:   { color: "#ff4466", bg: "bg-red-500/10",     border: "border-red-400/30",     badge: "bg-red-500/15 text-red-400 border-red-500/30",         bar: "bg-red-500",     glow: "shadow-[0_0_40px_rgba(255,68,102,0.35)]",  particle: "rgba(255,68,102," },
  medium: { color: "#ff9933", bg: "bg-orange-500/10",  border: "border-orange-400/30",  badge: "bg-orange-500/15 text-orange-400 border-orange-500/30", bar: "bg-orange-500",  glow: "shadow-[0_0_40px_rgba(255,153,51,0.35)]",  particle: "rgba(255,153,51," },
  low:    { color: "#00cc66", bg: "bg-emerald-500/10", border: "border-emerald-400/30", badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30", bar: "bg-emerald-500", glow: "shadow-[0_0_40px_rgba(0,204,102,0.35)]", particle: "rgba(0,204,102,"  },
  info:   { color: "#00b4ff", bg: "bg-blue-500/10",    border: "border-blue-400/30",    badge: "bg-blue-500/15 text-blue-400 border-blue-500/30",       bar: "bg-blue-500",    glow: "shadow-[0_0_40px_rgba(0,180,255,0.35)]",   particle: "rgba(0,180,255," },
};

// Animated severity gauge with segments
function SeverityGauge({ risk }: { risk: string }) {
  const pct = risk === "high" ? 90 : risk === "medium" ? 60 : 30;
  const cfg = riskConfig[risk as keyof typeof riskConfig] || riskConfig.low;
  const [width, setWidth] = useState(0);
  const segments = 20;
  useEffect(() => { const t = setTimeout(() => setWidth(pct), 300); return () => clearTimeout(t); }, [pct]);
  return (
    <div className="space-y-2">
      <div className="flex justify-between font-mono text-[9px]">
        <span className="text-slate-500 tracking-widest">SEVERITY LEVEL</span>
        <span className="font-bold" style={{ color: cfg.color }}>{pct}%</span>
      </div>
      {/* Segmented bar */}
      <div className="flex gap-0.5">
        {Array.from({ length: segments }).map((_, i) => {
          const filled = (i / segments) * 100 < width;
          return (
            <div key={i} className="flex-1 h-2 rounded-sm transition-all"
              style={{
                background: filled ? cfg.color : "rgba(255,255,255,0.05)",
                boxShadow: filled ? `0 0 4px ${cfg.color}` : "none",
                transitionDelay: `${i * 30}ms`,
                transitionDuration: "400ms",
              }} />
          );
        })}
      </div>
      <div className="flex justify-between font-mono text-[7px] text-slate-700">
        <span>LOW</span><span>MEDIUM</span><span>HIGH</span><span>CRITICAL</span>
      </div>
    </div>
  );
}

// Particle burst canvas
function ParticleBurst({ color, trigger }: { color: string; trigger: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!trigger) return;
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    const W = c.width, H = c.height;
    const particles = Array.from({ length: 24 }, () => ({
      x: W / 2, y: H / 2,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      life: 1, size: Math.random() * 3 + 1,
    }));
    let raf: number;
    function draw() {
      ctx.clearRect(0, 0, W, H);
      particles.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.life -= 0.03; p.vx *= 0.96; p.vy *= 0.96;
        if (p.life <= 0) return;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = color.replace(")", `,${p.life})`);
        ctx.shadowColor = color.replace(")", ",1)");
        ctx.shadowBlur = 6;
        ctx.fill();
      });
      if (particles.some((p) => p.life > 0)) raf = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(raf);
  }, [trigger, color]);
  return <canvas ref={canvasRef} width={120} height={120} className="absolute inset-0 w-full h-full pointer-events-none" />;
}

// Animated ring icon
function PulseIcon({ icon, color, trigger }: { icon: string; color: string; trigger: number }) {
  return (
    <div className="relative flex items-center justify-center w-20 h-20 shrink-0">
      <ParticleBurst color={color.replace("#", "rgba(").replace(/(..)(..)(..)/, (_, r, g, b) =>
        `${parseInt(r,16)},${parseInt(g,16)},${parseInt(b,16)},`)} trigger={trigger} />
      {/* Rotating outer ring */}
      <div className="absolute inset-0 rounded-full animate-rotate-glow"
        style={{ background: `conic-gradient(${color}, transparent, ${color})`, opacity: 0.3 }} />
      {/* Ping rings */}
      <div className="absolute inset-1 rounded-full animate-ping opacity-15" style={{ background: color }} />
      <div className="absolute inset-2 rounded-full animate-pulse opacity-10" style={{ background: color }} />
      {/* Icon */}
      <div className="relative w-14 h-14 rounded-full flex items-center justify-center text-3xl border-2 z-10"
        style={{ background: `${color}18`, borderColor: `${color}50`, boxShadow: `0 0 24px ${color}50, inset 0 0 12px ${color}10` }}>
        {icon}
      </div>
    </div>
  );
}

// Mini terminal showing attack scenario
function AttackTerminal({ vuln }: { vuln: Vulnerability }) {
  const [lines, setLines] = useState<{ text: string; type: string }[]>([]);
  const [scanning, setScanning] = useState(false);
  const scenarios: Record<string, string[]> = {
    "a03-sqli-01": ["$ sqlmap -u target/login --dbs --level=5", "> Testing parameter: username", "> Payload: ' OR 1=1-- injected", "> [CRITICAL] SQL injection CONFIRMED", "> Extracting database schema...", "> Tables found: users, sessions, payments", "> [PWNED] Full database access achieved"],
    "a03-xss-01":  ["$ xsser --url 'target/search?q=<FUZZ>'", "> Injecting: <script>alert(document.cookie)</script>", "> Response: 200 OK â€” payload reflected", "> [HIGH] Reflected XSS CONFIRMED", "> Cookie theft payload deployed", "> Session hijack vector: ACTIVE"],
    "a10-ssrf-01": ["$ curl 'target/fetch?url=http://169.254.169.254/latest/meta-data/'", "> Probing AWS metadata endpoint...", "> HTTP 200 â€” metadata accessible!", "> [CRITICAL] Cloud credentials EXPOSED", "> IAM role: arn:aws:iam::123456789:role/prod", "> Access key extracted â€” FULL AWS ACCESS"],
    "a05-cors-01": ["$ curl -H 'Origin: https://evil.com' target/api/user", "> Access-Control-Allow-Origin: *", "> Access-Control-Allow-Credentials: true", "> [HIGH] CORS misconfiguration CONFIRMED", "> Cross-origin request with credentials: ALLOWED", "> Sensitive data exfiltration: POSSIBLE"],
    "a07-brute-01":["$ hydra -l admin -P rockyou.txt target/login", "> Attempting 14,344,391 passwords...", "> No rate limiting detected!", "> [HIGH] Brute force protection: ABSENT", "> Password found: admin:password123", "> [PWNED] Authentication bypassed"],
  };
  const defaultLines = [
    `$ secure-scope --probe ${vuln.id} --verbose`,
    `> Initializing ${vuln.owasp || "UNKNOWN"} attack vector`,
    `> Fuzzing target endpoints...`,
    `> Analyzing server responses...`,
    `> [${vuln.risk.toUpperCase()}] Vulnerability CONFIRMED`,
    `> CVE reference: ${vuln.cve || "N/A"}`,
    `> Generating remediation report...`,
  ];
  const script = scenarios[vuln.id] || defaultLines;

  useEffect(() => {
    setLines([]);
    setScanning(true);
    script.forEach((line, i) => {
      setTimeout(() => {
        setLines((prev) => [...prev, {
          text: line,
          type: line.startsWith("$") ? "cmd" : line.includes("[CRITICAL]") || line.includes("[PWNED]") ? "critical" : line.includes("[HIGH]") || line.includes("CONFIRMED") ? "high" : line.includes("found") || line.includes("extracted") ? "success" : "info"
        }]);
        if (i === script.length - 1) setScanning(false);
      }, i * 450 + 200);
    });
  }, [vuln.id]);

  const lineColor = (type: string) => {
    if (type === "cmd") return "text-cyan-400";
    if (type === "critical") return "text-red-400";
    if (type === "high") return "text-orange-400";
    if (type === "success") return "text-yellow-400";
    return "text-slate-400";
  };

  return (
    <div className="bg-black/70 border border-cyan-400/10 rounded-xl overflow-hidden font-mono text-[10px] scan-overlay">
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/5 bg-white/2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
        <span className="ml-2 text-slate-600 text-[9px] tracking-widest">attack-simulation â€” {vuln.id}</span>
        {scanning && <span className="ml-auto text-cyan-400/60 text-[8px] animate-pulse">â— RUNNING</span>}
        {!scanning && lines.length > 0 && <span className="ml-auto text-red-400/60 text-[8px]">â— COMPLETE</span>}
      </div>
      <div className="p-3 space-y-1 min-h-[120px]">
        {lines.map((line, i) => (
          <div key={i} className={`leading-relaxed animate-slide-in-up ${lineColor(line.type)}`}
            style={{ animationDelay: `${i * 20}ms` }}>
            {line.type === "critical" || line.type === "high" ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: line.type === "critical" ? "#ff4466" : "#ff9933" }} />
                {line.text}
              </span>
            ) : line.text}
          </div>
        ))}
        {scanning && <span className="inline-block w-2 h-3.5 bg-cyan-400 animate-pulse" />}
      </div>
    </div>
  );
}

export default function VulnDetailPage({ result, selectedVuln, initialFilter, onBack, onSelectVuln }: Props) {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState(initialFilter);
  const [activeVuln, setActiveVuln] = useState<Vulnerability | null>(selectedVuln);
  const [particleTrigger, setParticleTrigger] = useState(0);
  const [prevVuln, setPrevVuln] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const t = setTimeout(() => setMounted(true), 50); return () => clearTimeout(t); }, []);

  const sorted = [...result.vulnerabilities].sort((a, b) => {
    const o: Record<string, number> = { high: 0, medium: 1, low: 2, info: 3 };
    return o[a.risk] - o[b.risk];
  });

  const isOwaspFilter = filter.startsWith("owasp:");
  const owaspCat = isOwaspFilter ? filter.replace("owasp:", "") : "";

  const filtered = isOwaspFilter
    ? sorted.filter((v) => v.owasp?.startsWith(owaspCat))
    : filter === "all" ? sorted : sorted.filter((v) =>
        filter === "low" ? (v.risk === "low" || v.risk === "info") : v.risk === filter
      );

  const counts = {
    all: sorted.length,
    high: sorted.filter((v) => v.risk === "high").length,
    medium: sorted.filter((v) => v.risk === "medium").length,
    low: sorted.filter((v) => v.risk === "low" || v.risk === "info").length,
  };

  const handleSelect = useCallback((v: Vulnerability) => {
    if (v.id !== prevVuln) {
      setParticleTrigger((n) => n + 1);
      setPrevVuln(v.id);
    }
    setActiveVuln(v);
    onSelectVuln(v);
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }, [prevVuln, onSelectVuln]);

  // Auto-select first item if none selected
  useEffect(() => {
    if (!activeVuln && filtered.length > 0) {
      setTimeout(() => handleSelect(filtered[0]), 400);
    }
  }, []);

  const cfg = activeVuln ? (riskConfig[activeVuln.risk] || riskConfig.low) : null;

  const filterBtns = [
    { key: "all",    label: `All (${counts.all})`,       active: "bg-white/10 text-white border-white/25",                active2: "glow-border-cyan"   },
    { key: "high",   label: `High (${counts.high})`,     active: "bg-red-400/15 text-red-400 border-red-400/40",          active2: "glow-border-red"    },
    { key: "medium", label: `Medium (${counts.medium})`, active: "bg-orange-400/15 text-orange-400 border-orange-400/40", active2: "glow-border-orange" },
    { key: "low",    label: `Low (${counts.low})`,       active: "bg-emerald-400/15 text-emerald-400 border-emerald-400/40", active2: "glow-border-green" },
  ];

  return (
    <div className={`min-h-screen bg-[#07091a] text-slate-300 font-rajdhani relative overflow-x-hidden transition-all duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}>

      {/* Animated background grid */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 0,
        backgroundImage: "linear-gradient(rgba(0,212,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,255,0.025) 1px,transparent 1px)",
        backgroundSize: "40px 40px" }} />

      {/* Dynamic color glow based on selected vuln */}
      <div className="fixed inset-0 pointer-events-none transition-all duration-1000" style={{ zIndex: 0,
        background: cfg
          ? `radial-gradient(ellipse 55% 45% at 75% 25%, ${cfg.color}0a 0%, transparent 65%), radial-gradient(ellipse 40% 35% at 20% 80%, ${cfg.color}05 0%, transparent 60%)`
          : "radial-gradient(ellipse 55% 45% at 75% 25%, rgba(0,212,255,0.04) 0%, transparent 65%)"
      }} />

      {/* Navbar */}
      <nav className="relative z-20 flex items-center justify-between px-6 h-[68px] bg-[#07091a]/95 border-b border-white/5 backdrop-blur-xl sticky top-0 shadow-[0_1px_40px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4">
          <button onClick={onBack}
            className="flex items-center gap-2 font-orbitron text-[10px] text-slate-500 hover:text-cyan-400 border border-white/8 hover:border-cyan-400/30 px-3 py-1.5 rounded-lg transition-all group">
            <svg className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            BACK TO REPORT
          </button>
          <div className="w-px h-6 bg-white/8" />
          <div className="leading-none">
            <div className="font-orbitron text-[14px] font-black tracking-[3px] text-white">
              SECURE<span className="gradient-text-animate">SCOPE</span>
            </div>
            <div className="font-mono text-[8px] text-cyan-400/40 tracking-[3px] mt-0.5">VULNERABILITY DETAIL</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:block font-mono text-[9px] text-slate-600 border border-white/5 px-2.5 py-1 rounded-full bg-white/2 truncate max-w-[200px]">
            {result.url}
          </span>
          {activeVuln && cfg && (
            <span className="font-mono text-[9px] border px-3 py-1 rounded-full animate-fade-scale"
              style={{ color: cfg.color, borderColor: `${cfg.color}50`, background: `${cfg.color}12`, boxShadow: `0 0 12px ${cfg.color}30` }}>
              {activeVuln.risk.toUpperCase()} SEVERITY
            </span>
          )}
          <span className="font-mono text-[9px] text-slate-600 border border-white/5 px-2 py-1 rounded-full">
            {filtered.length} FINDINGS
          </span>
        </div>
      </nav>

      <main className="relative z-10 px-4 sm:px-6 py-6 max-w-screen-2xl mx-auto">
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">

          {/* LEFT: Vulnerability list */}
          <div className={`xl:col-span-2 animate-slide-in-left delay-100`}>
            <div className="bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border border-white/8 rounded-2xl overflow-hidden sticky top-[84px]"
              style={{ boxShadow: cfg ? `0 0 30px ${cfg.color}10` : "none", transition: "box-shadow 0.5s" }}>
              <div className="h-[2px] bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-500" />
              <div className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  <h2 className="font-orbitron text-[10px] font-bold text-cyan-400 tracking-[3px]">
                    {isOwaspFilter ? `OWASP ${owaspCat} FINDINGS` : "SELECT VULNERABILITY"}
                  </h2>
                  {isOwaspFilter && (
                    <span className="ml-auto font-mono text-[8px] text-orange-400 border border-orange-400/20 bg-orange-400/5 px-2 py-0.5 rounded-full animate-pulse">
                      {owaspCat}
                    </span>
                  )}
                </div>

                {/* Filter tabs */}
                {!isOwaspFilter && (
                  <div className="flex gap-1.5 flex-wrap mb-3">
                    {filterBtns.map((f) => (
                      <button key={f.key} onClick={() => setFilter(f.key)}
                        className={`font-mono text-[8px] tracking-widest px-2.5 py-1 rounded-lg border transition-all duration-200 ${
                          filter === f.key ? `${f.active} ${f.active2}` : "text-slate-500 border-white/8 hover:border-white/15"
                        }`}>
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Vuln list */}
                <div className="space-y-1.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                  {filtered.length === 0 ? (
                    <div className="text-center py-8 font-mono text-[10px] text-slate-600">No findings for this filter</div>
                  ) : filtered.map((v, i) => {
                    const vcfg = riskConfig[v.risk] || riskConfig.low;
                    const isActive = activeVuln?.id === v.id;
                    return (
                      <button key={v.id} onClick={() => handleSelect(v)}
                        className={`w-full text-left relative border rounded-xl px-3 py-2.5 transition-all duration-300 group overflow-hidden animate-slide-in-up`}
                        style={{
                          animationDelay: `${i * 50 + 200}ms`,
                          borderColor: isActive ? `${vcfg.color}60` : "rgba(255,255,255,0.05)",
                          background: isActive ? `linear-gradient(135deg, ${vcfg.color}12, #080f28ee)` : "rgba(8,15,35,0.6)",
                          boxShadow: isActive ? `0 0 20px ${vcfg.color}20, inset 0 0 20px ${vcfg.color}05` : "none",
                          transform: isActive ? "scale(1.01)" : "scale(1)",
                        }}>
                        {/* Active left bar */}
                        {isActive && (
                          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-xl"
                            style={{ background: vcfg.color, boxShadow: `0 0 10px ${vcfg.color}` }} />
                        )}
                        {/* Hover shimmer */}
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                          style={{ background: `linear-gradient(135deg, ${vcfg.color}06, transparent)` }} />

                        <div className="flex items-center gap-2.5 pl-1">
                          <span className="font-mono text-[8px] text-slate-700 w-4 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                          <span className={`text-sm shrink-0 transition-transform duration-200 ${isActive ? "scale-125" : "group-hover:scale-110"}`}>{v.icon}</span>
                          <div className="min-w-0 flex-1">
                            <div className={`font-semibold text-[11px] truncate transition-colors duration-200 ${isActive ? "text-white" : "text-slate-200 group-hover:text-white"}`}>{v.name}</div>
                            {v.owasp && <div className="font-mono text-[8px] text-slate-600 truncate">{v.owasp} Â· {v.owaspTitle}</div>}
                          </div>
                          <span className="font-mono text-[7px] font-bold px-1.5 py-0.5 rounded border shrink-0 transition-all duration-200"
                            style={{
                              color: vcfg.color,
                              borderColor: `${vcfg.color}${isActive ? "60" : "30"}`,
                              background: `${vcfg.color}${isActive ? "18" : "0a"}`,
                              boxShadow: isActive ? `0 0 6px ${vcfg.color}40` : "none",
                            }}>
                            {v.risk.toUpperCase()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Detail panel */}
          <div ref={detailRef} className="xl:col-span-3 animate-slide-in-right delay-200">
            {!activeVuln ? (
              <div className="flex flex-col items-center justify-center h-96 bg-gradient-to-br from-[#0d1535]/60 to-[#080f28]/60 border border-white/5 rounded-2xl animate-float">
                <div className="text-6xl mb-4 opacity-20 animate-pulse">ðŸ”</div>
                <p className="font-orbitron text-[11px] text-slate-600 tracking-[3px]">SELECT A VULNERABILITY</p>
                <p className="font-mono text-[10px] text-slate-700 mt-2">Click any item from the list</p>
              </div>
            ) : (
              <div className="space-y-4" key={activeVuln.id}>

                {/* Header card */}
                <div className={`relative bg-gradient-to-br from-[#0d1535]/95 to-[#080f28]/95 border rounded-2xl overflow-hidden animate-fade-scale ${cfg!.glow}`}
                  style={{ borderColor: `${cfg!.color}35` }}>
                  {/* Animated top bar */}
                  <div className="h-[3px] animate-shimmer"
                    style={{ background: `linear-gradient(90deg, ${cfg!.color}, #00d4ff, #ec4899, ${cfg!.color})`, backgroundSize: "300% auto" }} />
                  {/* Background glow */}
                  <div className="absolute inset-0 pointer-events-none"
                    style={{ background: `radial-gradient(ellipse at top right, ${cfg!.color}0c 0%, transparent 55%)` }} />

                  <div className="p-6">
                    <div className="flex items-start gap-5">
                      <PulseIcon icon={activeVuln.icon} color={cfg!.color} trigger={particleTrigger} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <h1 className="font-orbitron text-xl font-black text-white leading-tight animate-slide-in-up">{activeVuln.name}</h1>
                            {activeVuln.owasp && (
                              <div className="flex items-center gap-2 mt-2 flex-wrap animate-slide-in-up delay-100">
                                <span className="font-mono text-[9px] text-cyan-400 bg-cyan-400/10 border border-cyan-400/20 px-2 py-0.5 rounded">{activeVuln.owasp}</span>
                                <span className="font-mono text-[9px] text-slate-500">{activeVuln.owaspTitle}</span>
                              </div>
                            )}
                          </div>
                          <span className={`font-mono text-[10px] font-bold px-3 py-1.5 rounded-lg border animate-fade-scale ${cfg!.badge}`}
                            style={{ boxShadow: `0 0 16px ${cfg!.color}50` }}>
                            {activeVuln.risk.toUpperCase()} SEVERITY
                          </span>
                        </div>

                        <div className="mt-4 animate-slide-in-up delay-200">
                          <SeverityGauge risk={activeVuln.risk} />
                        </div>

                        {activeVuln.cve && (
                          <div className="mt-3 inline-flex items-center gap-2 bg-blue-400/5 border border-blue-400/15 rounded-lg px-3 py-1.5 animate-slide-in-up delay-300">
                            <span className="font-mono text-[8px] text-blue-400/60 tracking-widest">REFERENCE</span>
                            <span className="font-mono text-[10px] text-blue-300 font-bold">{activeVuln.cve}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border border-white/8 rounded-2xl p-5 animate-slide-in-up delay-100">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                    <h3 className="font-orbitron text-[10px] text-red-400 tracking-[3px]">VULNERABILITY DESCRIPTION</h3>
                  </div>
                  <p className="font-mono text-[12px] text-slate-300 leading-relaxed">{activeVuln.description}</p>
                </div>

                {/* Attack simulation terminal */}
                <div className="bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border border-white/8 rounded-2xl p-5 animate-slide-in-up delay-200">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                    <h3 className="font-orbitron text-[10px] text-orange-400 tracking-[3px]">ATTACK SIMULATION</h3>
                    <span className="ml-auto font-mono text-[8px] text-slate-600 border border-white/5 px-2 py-0.5 rounded-full">SIMULATED â€” NOT REAL</span>
                  </div>
                  <AttackTerminal vuln={activeVuln} />
                </div>

                {/* Remediation */}
                <div className="bg-gradient-to-br from-[#071a10]/90 to-[#080f28]/90 border border-emerald-400/20 rounded-2xl p-5 animate-slide-in-up delay-300 glow-border-green">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <h3 className="font-orbitron text-[10px] text-emerald-400 tracking-[3px]">REMEDIATION GUIDE</h3>
                    <span className="ml-auto font-mono text-[8px] text-emerald-400/40 border border-emerald-400/10 px-2 py-0.5 rounded-full">HOW TO FIX</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-400/10 border border-emerald-400/25 flex items-center justify-center shrink-0 mt-0.5 animate-float">
                      <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="font-mono text-[12px] text-emerald-300/80 leading-relaxed">{activeVuln.fix}</p>
                  </div>
                </div>

                {/* Meta grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-slide-in-up delay-400">
                  {[
                    { label: "OWASP ID",    value: activeVuln.owasp || "N/A",                    color: "text-cyan-400",   glow: "rgba(0,212,255,0.1)" },
                    { label: "CATEGORY",    value: activeVuln.owaspTitle || "N/A",                color: "text-slate-300",  glow: "" },
                    { label: "CVE / CWE",   value: activeVuln.cve || "N/A",                       color: "text-blue-400",   glow: "rgba(0,180,255,0.1)" },
                    { label: "RISK LEVEL",  value: activeVuln.risk.toUpperCase(),                 color: "",                glow: `${cfg!.color}18`, style: { color: cfg!.color } },
                    { label: "VULN ID",     value: activeVuln.id,                                 color: "text-slate-500",  glow: "" },
                    { label: "SCAN TARGET", value: result.url.replace(/https?:\/\//, ""),         color: "text-slate-400",  glow: "" },
                  ].map((item, i) => (
                    <div key={item.label}
                      className="bg-white/2 border border-white/5 rounded-xl p-3 hover:border-white/10 hover:bg-white/4 transition-all duration-200 group"
                      style={{ boxShadow: item.glow ? `0 0 12px ${item.glow}` : "none" }}>
                      <p className="font-mono text-[8px] text-slate-600 tracking-widest mb-1">{item.label}</p>
                      <p className={`font-mono text-[10px] font-bold truncate transition-all ${item.color}`} style={item.style}>{item.value}</p>
                    </div>
                  ))}
                </div>

                {/* Prev / Next navigation */}
                <div className="flex gap-3 animate-slide-in-up delay-500">
                  {(() => {
                    const idx = filtered.findIndex((v) => v.id === activeVuln.id);
                    const prev = idx > 0 ? filtered[idx - 1] : null;
                    const next = idx < filtered.length - 1 ? filtered[idx + 1] : null;
                    const prevCfg = prev ? (riskConfig[prev.risk] || riskConfig.low) : null;
                    const nextCfg = next ? (riskConfig[next.risk] || riskConfig.low) : null;
                    return (
                      <>
                        <button onClick={() => prev && handleSelect(prev)} disabled={!prev}
                          className="flex-1 flex items-center gap-3 px-4 py-3 rounded-xl border border-white/8 bg-white/2 hover:bg-white/5 transition-all disabled:opacity-25 disabled:cursor-not-allowed group"
                          style={{ borderColor: prev && prevCfg ? `${prevCfg.color}20` : undefined }}>
                          <svg className="w-4 h-4 text-slate-500 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                          </svg>
                          <div className="text-left min-w-0">
                            <div className="font-mono text-[8px] text-slate-600 tracking-widest">PREVIOUS</div>
                            <div className="font-mono text-[10px] truncate" style={{ color: prevCfg?.color || "#94a3b8" }}>{prev?.name || "â€”"}</div>
                          </div>
                        </button>

                        <div className="flex flex-col items-center justify-center font-mono text-[9px] text-slate-600 px-3 shrink-0">
                          <span className="text-white font-bold">{idx + 1}</span>
                          <span className="text-[7px]">of</span>
                          <span>{filtered.length}</span>
                        </div>

                        <button onClick={() => next && handleSelect(next)} disabled={!next}
                          className="flex-1 flex items-center justify-end gap-3 px-4 py-3 rounded-xl border border-white/8 bg-white/2 hover:bg-white/5 transition-all disabled:opacity-25 disabled:cursor-not-allowed group"
                          style={{ borderColor: next && nextCfg ? `${nextCfg.color}20` : undefined }}>
                          <div className="text-right min-w-0">
                            <div className="font-mono text-[8px] text-slate-600 tracking-widest">NEXT</div>
                            <div className="font-mono text-[10px] truncate" style={{ color: nextCfg?.color || "#94a3b8" }}>{next?.name || "â€”"}</div>
                          </div>
                          <svg className="w-4 h-4 text-slate-500 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
