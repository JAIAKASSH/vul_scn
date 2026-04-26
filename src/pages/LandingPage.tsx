import { useEffect, useState, useMemo, useRef } from "react";
import { AppStatus } from "../App";

interface Props {
  url: string;
  setUrl: (v: string) => void;
  urlError: string;
  scanning: boolean;
  status: AppStatus;
  onScan: () => void;
  onDemo: () => void;
}

const SCAN_STEPS = [
  "INITIALIZING SCAN ENGINE...",
  "PROBING ATTACK SURFACE...",
  "TESTING SQL INJECTION VECTORS...",
  "CHECKING SECURITY HEADERS...",
  "ANALYZING AUTHENTICATION FLOWS...",
  "SCANNING XSS ENTRY POINTS...",
  "EVALUATING CORS POLICY...",
  "TESTING SSRF VECTORS...",
  "MAPPING OWASP TOP 10...",
  "COMPILING THREAT REPORT...",
];

const TERMINAL_LINES_INIT = [
  { text: "$ secure-scope --init", color: "text-cyan-400" },
  { text: "> Loading OWASP Top 10 · 2021 ruleset...", color: "text-slate-400" },
  { text: "> Injection engine: READY", color: "text-green-400" },
  { text: "> Auth scanner: READY", color: "text-green-400" },
  { text: "> Crypto analyzer: READY", color: "text-green-400" },
  { text: "> SSRF detector: READY", color: "text-green-400" },
  { text: "> All 10 OWASP modules loaded.", color: "text-cyan-300" },
];


const OWASP_LIST = [
  { id: "A01", label: "Broken Access Control" },
  { id: "A02", label: "Cryptographic Failures" },
  { id: "A03", label: "Injection" },
  { id: "A04", label: "Insecure Design" },
  { id: "A05", label: "Security Misconfiguration" },
  { id: "A06", label: "Vulnerable Components" },
  { id: "A07", label: "Auth Failures" },
  { id: "A08", label: "Data Integrity Failures" },
  { id: "A09", label: "Logging Failures" },
  { id: "A10", label: "SSRF" },
];

// Pure CSS matrix columns — no canvas, no black screen
const MATRIX_CHARS = "01アイウエカキクケコサシスセソタチツテトナニヌネノ";
function randomChar() {
  return MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
}

function MatrixColumn({ left, duration, delay, chars }: { left: number; duration: number; delay: number; chars: string[] }) {
  return (
    <div
      className="absolute top-0 flex flex-col gap-0 pointer-events-none select-none"
      style={{
        left: `${left}px`,
        animation: `matrixFall ${duration}s linear ${delay}s infinite`,
        opacity: 0,
      }}
    >
      {chars.map((c, i) => (
        <span
          key={i}
          className="font-mono text-[13px] leading-5 block"
          style={{ color: i === 0 ? "rgba(0,212,255,0.9)" : `rgba(0,212,255,${Math.max(0.05, 0.4 - i * 0.04)})` }}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

function MatrixRain() {
  const cols = useMemo(() => {
    const count = Math.floor(window.innerWidth / 24);
    return Array.from({ length: count }, (_, i) => ({
      left: i * 24,
      duration: 6 + Math.random() * 8,
      delay: Math.random() * 8,
      chars: Array.from({ length: 18 }, () => randomChar()),
    }));
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0 }}>
      {cols.map((c, i) => (
        <MatrixColumn key={i} {...c} />
      ))}
    </div>
  );
}

// ── Dynamic Terminal ──────────────────────────────────────────────────────────
function ScanModules({ url, scanning }: { url: string; scanning: boolean }) {
  const [visibleLines, setVisibleLines] = useState(0);
  const [dynamicLines, setDynamicLines] = useState<{ text: string; color: string }[]>([]);
  const prevUrl = useRef("");

  // Reveal init lines one by one on mount
  useEffect(() => {
    let t = 0;
    TERMINAL_LINES_INIT.forEach((_, i) => {
      t += 180 + i * 60;
      setTimeout(() => setVisibleLines(i + 1), t);
    });
  }, []);

  // React to URL changes
  useEffect(() => {
    if (!url || url === prevUrl.current) return;
    prevUrl.current = url;
    const lines: { text: string; color: string }[] = [];
    try {
      const u = new URL(url);
      lines.push({ text: `$ target set → ${u.hostname}`, color: "text-cyan-400" });
      lines.push({ text: `> Protocol: ${u.protocol.replace(":", "").toUpperCase()} ${u.protocol === "https:" ? "✓ SECURE" : "⚠ INSECURE"}`, color: u.protocol === "https:" ? "text-green-400" : "text-yellow-400" });
      if (u.pathname && u.pathname !== "/") lines.push({ text: `> Path detected: ${u.pathname}`, color: "text-slate-400" });
      lines.push({ text: `> Resolving attack surface...`, color: "text-orange-400" });
      lines.push({ text: `> OWASP modules armed. Ready to scan.`, color: "text-pink-400" });
    } catch {
      if (url.length > 3) {
        lines.push({ text: `$ input → ${url}`, color: "text-cyan-400" });
        lines.push({ text: `> Parsing target...`, color: "text-slate-400" });
        lines.push({ text: `⚠ Awaiting valid URL format`, color: "text-yellow-400" });
      }
    }
    setDynamicLines(lines);
  }, [url]);

  // Scanning animation lines
  const [scanLine, setScanLine] = useState("");
  useEffect(() => {
    if (!scanning) { setScanLine(""); return; }
    const steps = ["Probing ports...", "Injecting payloads...", "Fuzzing endpoints...", "Analyzing responses...", "Mapping OWASP vectors..."];
    let i = 0;
    const iv = setInterval(() => { setScanLine(steps[i % steps.length]); i++; }, 600);
    return () => clearInterval(iv);
  }, [scanning]);

  const allLines = [
    ...TERMINAL_LINES_INIT.slice(0, visibleLines),
    ...dynamicLines,
  ];

  return (
    <div className="bg-[#07091a]/90 border border-cyan-400/15 rounded-xl overflow-hidden font-mono text-[11px] backdrop-blur-sm">
      <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/5 bg-white/2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
        <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
        <span className="ml-3 text-slate-600 text-[10px] tracking-widest">secure-scope — live terminal</span>
        {url && <span className="ml-auto text-cyan-400/50 text-[9px] truncate max-w-[140px]">{url}</span>}
      </div>
      <div className="p-4 space-y-1.5 min-h-[160px]">
        {allLines.map((l, i) => (
          <div key={i} className={`${l.color} leading-relaxed transition-all duration-300`}>{l.text}</div>
        ))}
        {scanning && scanLine && (
          <div className="text-cyan-300 animate-pulse">{`> ${scanLine}`}</div>
        )}
        {!url && visibleLines >= TERMINAL_LINES_INIT.length && (
          <div className="text-pink-400">$ awaiting target...</div>
        )}
        <span className="inline-block w-2 h-3.5 bg-cyan-400 animate-pulse ml-0.5" />
      </div>
    </div>
  );
}

// ── Radar / Threat Chart ───────────────────────────────────────────────────────
const RADAR_LABELS = ["SQLi", "XSS", "SSRF", "Auth", "CORS", "Crypto", "IDOR", "RCE", "LFI", "CSP"];

function hashUrl(url: string): number[] {
  if (!url || url.length < 4) return RADAR_LABELS.map(() => 20 + Math.random() * 15);
  return RADAR_LABELS.map((_, i) => {
    let h = 0;
    for (let j = 0; j < url.length; j++) h = (h * 31 + url.charCodeAt(j) + i * 17) & 0xffff;
    return 30 + (h % 65);
  });
}

function RadarChart({ url, scanning }: { url: string; scanning: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const currentVals = useRef<number[]>(RADAR_LABELS.map(() => 25));
  const targetVals = useRef<number[]>(RADAR_LABELS.map(() => 25));
  const phase = useRef(0);

  useEffect(() => {
    targetVals.current = hashUrl(url);
  }, [url]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const R = Math.min(W, H) / 2 - 28;
    const N = RADAR_LABELS.length;

    function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      phase.current += 0.018;

      // Lerp toward target
      currentVals.current = currentVals.current.map((v, i) =>
        lerp(v, targetVals.current[i] + (scanning ? Math.sin(phase.current + i) * 8 : 0), 0.04)
      );

      // Grid rings
      for (let ring = 1; ring <= 5; ring++) {
        const r = (R * ring) / 5;
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
          const x = cx + r * Math.cos(angle), y = cy + r * Math.sin(angle);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(0,212,255,${ring === 5 ? 0.12 : 0.06})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Spokes
      for (let i = 0; i < N; i++) {
        const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
        ctx.strokeStyle = "rgba(0,212,255,0.08)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Glow pulse ring
      const pulseR = R * 0.5 + Math.sin(phase.current * 1.5) * R * 0.08;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseR);
      grad.addColorStop(0, "rgba(0,212,255,0.04)");
      grad.addColorStop(1, "rgba(0,212,255,0)");
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Data polygon
      const pts = currentVals.current.map((v, i) => {
        const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
        const r = (v / 100) * R;
        return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
      });

      // Fill
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath();
      const fillGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      fillGrad.addColorStop(0, "rgba(236,72,153,0.35)");
      fillGrad.addColorStop(0.5, "rgba(0,212,255,0.18)");
      fillGrad.addColorStop(1, "rgba(0,212,255,0.04)");
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Stroke
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.strokeStyle = scanning ? `rgba(0,212,255,${0.7 + Math.sin(phase.current * 3) * 0.3})` : "rgba(0,212,255,0.6)";
      ctx.lineWidth = 1.5;
      ctx.shadowColor = "rgba(0,212,255,0.8)";
      ctx.shadowBlur = scanning ? 12 : 6;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Dots + labels
      pts.forEach((p, i) => {
        const v = currentVals.current[i];
        const color = v > 75 ? "#f87171" : v > 50 ? "#fb923c" : v > 30 ? "#facc15" : "#34d399";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;

        const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
        const lx = cx + (R + 18) * Math.cos(angle);
        const ly = cy + (R + 18) * Math.sin(angle);
        ctx.fillStyle = "rgba(148,163,184,0.8)";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(RADAR_LABELS[i], lx, ly);
      });

      animRef.current = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [scanning]);

  return (
    <div className="bg-[#07091a]/80 border border-white/5 rounded-xl p-4 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
          <span className="font-orbitron text-[9px] text-pink-400 tracking-[3px]">THREAT RADAR</span>
        </div>
        <span className={`font-mono text-[9px] border px-2 py-0.5 rounded-full transition-all duration-500 ${
          url ? "text-red-400 border-red-400/20 bg-red-400/5" : "text-slate-600 border-white/5"
        }`}>
          {url ? "TARGET LOCKED" : "NO TARGET"}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={320}
        height={220}
        className="w-full"
        style={{ imageRendering: "crisp-edges" }}
      />
      {url && (
        <div className="mt-2 grid grid-cols-5 gap-1">
          {RADAR_LABELS.map((label, i) => {
            const v = hashUrl(url)[i];
            const color = v > 75 ? "text-red-400" : v > 50 ? "text-orange-400" : v > 30 ? "text-yellow-400" : "text-green-400";
            return (
              <div key={label} className="text-center">
                <div className={`font-mono text-[8px] ${color}`}>{Math.round(v)}%</div>
                <div className="font-mono text-[7px] text-slate-700">{label}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function LandingPage({ url, setUrl, urlError, scanning, onScan, onDemo }: Props) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!scanning) { setStepIdx(0); return; }
    const iv = setInterval(() => setStepIdx((i) => (i + 1) % SCAN_STEPS.length), 400);
    return () => clearInterval(iv);
  }, [scanning]);

  return (
    <div className="min-h-screen bg-[#07091a] text-slate-300 font-rajdhani relative overflow-x-hidden">
      {/* CSS matrix rain — no canvas */}
      <MatrixRain />

      {/* Grid overlay */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 1,
        backgroundImage: "linear-gradient(rgba(0,212,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,255,0.025) 1px, transparent 1px)",
        backgroundSize: "50px 50px"
      }} />

      {/* Glow blobs */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] pointer-events-none" style={{ zIndex: 1,
        background: "radial-gradient(ellipse at center, rgba(0,212,255,0.07) 0%, transparent 70%)"
      }} />
      <div className="fixed bottom-0 right-0 w-[500px] h-[400px] pointer-events-none" style={{ zIndex: 1,
        background: "radial-gradient(ellipse at center, rgba(236,72,153,0.05) 0%, transparent 70%)"
      }} />

      {/* Navbar */}
      <nav className="relative z-10 flex items-center justify-between px-6 h-[68px] bg-[#07091a]/90 border-b border-white/5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Secure Scope" className="h-10 w-auto drop-shadow-[0_0_14px_rgba(0,212,255,0.6)]"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          <div className="leading-none">
            <div className="font-orbitron text-[15px] font-black tracking-[3px] text-white">
              SECURE<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-pink-500">SCOPE</span>
            </div>
            <div className="font-mono text-[9px] text-cyan-400/50 tracking-[3px] uppercase mt-0.5">Safe Vision</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:flex items-center gap-1.5 font-mono text-[9px] text-slate-500 border border-white/5 px-3 py-1 rounded-full bg-white/2">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400/70" />
            OWASP TOP 10 · 2021
          </span>
          <span className="flex items-center gap-1.5 font-mono text-[10px] border px-3 py-1 rounded-full bg-black/30 text-green-400 border-green-400/30">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
            ONLINE
          </span>
        </div>
      </nav>

      {/* Hero */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

          {/* Left */}
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] text-cyan-400 border border-cyan-400/20 bg-cyan-400/5 px-3 py-1.5 rounded-full tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              OWASP TOP 10 · 2021 VULNERABILITY SCANNER
            </div>

            <div className="space-y-2">
              <h1 className="font-orbitron text-4xl sm:text-5xl font-black leading-tight text-white">
                SEE WHAT
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-pink-500">
                  HACKERS SEE
                </span>
              </h1>
              <p className="font-mono text-[13px] text-slate-500 leading-relaxed max-w-md">
                Professional web vulnerability scanner. Detects all OWASP Top 10 threats — SQL injection, XSS, SSRF, broken auth, and more.
              </p>
            </div>

            {/* Scanner card */}
            <div className="relative bg-gradient-to-br from-[#0d1535]/95 to-[#080f28]/95 border border-white/8 rounded-2xl overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.6)]">
              <div className="h-[2px] bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-500" />
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                  <span className="font-orbitron text-[10px] text-cyan-400 tracking-[3px]">TARGET ACQUISITION</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                    <input
                      type="text" value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && !scanning && onScan()}
                      placeholder="https://target-domain.com"
                      disabled={scanning}
                      className="w-full bg-black/50 border border-white/8 rounded-xl pl-10 pr-4 h-12 font-mono text-[13px] text-slate-200 placeholder-slate-700 outline-none focus:border-cyan-400/50 focus:shadow-[0_0_20px_rgba(0,212,255,0.1)] transition-all disabled:opacity-50"
                    />
                  </div>
                  <button onClick={onScan} disabled={scanning}
                    className="relative px-7 h-12 rounded-xl font-orbitron text-[11px] font-black tracking-widest text-white overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed shrink-0">
                    <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-600 group-hover:from-cyan-400 group-hover:to-blue-500 transition-all" />
                    <span className="relative flex items-center gap-2">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      SCAN
                    </span>
                  </button>
                </div>

                {urlError && (
                  <div className="flex items-center gap-2 font-mono text-[11px] text-red-400 bg-red-400/5 border border-red-400/15 rounded-lg px-3 py-2">
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {urlError}
                  </div>
                )}

                {scanning && (
                  <div className="space-y-2">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-cyan-400 animate-pulse tracking-widest">{SCAN_STEPS[stepIdx]}</span>
                      <span className="text-slate-600">OWASP CHECK</span>
                    </div>
                    <div className="h-[3px] bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-pink-500 rounded-full animate-[scanProgress_2.5s_ease-in-out_infinite]" />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <div className="flex-1 h-px bg-white/5" />
                  <span className="font-mono text-[9px] text-slate-700">OR</span>
                  <div className="flex-1 h-px bg-white/5" />
                </div>

                <button onClick={onDemo} disabled={scanning}
                  className="w-full h-10 rounded-xl font-orbitron text-[10px] font-bold tracking-widest text-purple-300 border border-purple-500/25 bg-purple-500/5 hover:bg-purple-500/12 hover:border-purple-400/40 transition-all disabled:opacity-50">
                  ◈ TRY DEMO MODE — No backend required
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { val: "10", label: "OWASP Categories", color: "text-cyan-400" },
                { val: "20+", label: "Vulnerability Types", color: "text-pink-400" },
                { val: "PDF", label: "Report Export", color: "text-purple-400" },
              ].map((s) => (
                <div key={s.label} className="bg-white/2 border border-white/5 rounded-xl p-3 text-center">
                  <div className={`font-orbitron text-xl font-black ${s.color}`}>{s.val}</div>
                  <div className="font-mono text-[8px] text-slate-600 mt-0.5 tracking-widest">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <ScanModules url={url} scanning={scanning} />

            <div className="bg-[#07091a]/80 border border-white/5 rounded-xl p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                <span className="font-orbitron text-[9px] text-orange-400 tracking-[3px]">OWASP TOP 10 · 2021 COVERAGE</span>
                {url && <span className="ml-auto font-mono text-[8px] text-cyan-400/60">ARMED</span>}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {OWASP_LIST.map((item, idx) => {
                  const active = url.length > 3;
                  const lit = active && (url.charCodeAt(idx % url.length) + idx) % 3 !== 0;
                  return (
                    <div key={item.id}
                      className={`flex items-center gap-2 border rounded-lg px-2.5 py-2 transition-all duration-500 group ${
                        lit
                          ? "border-cyan-400/30 bg-cyan-400/8 shadow-[0_0_8px_rgba(0,212,255,0.1)]"
                          : "bg-white/2 border-white/5 hover:border-cyan-400/20 hover:bg-cyan-400/3"
                      }`}>
                      <span className={`font-mono text-[9px] shrink-0 w-7 transition-colors duration-300 ${lit ? "text-cyan-400" : "text-cyan-400/70"}`}>{item.id}</span>
                      <span className={`font-mono text-[9px] transition-colors truncate ${lit ? "text-slate-300" : "text-slate-500 group-hover:text-slate-400"}`}>{item.label}</span>
                      <span className={`ml-auto w-1.5 h-1.5 rounded-full shrink-0 transition-all duration-300 ${lit ? "bg-cyan-400 shadow-[0_0_6px_rgba(0,212,255,0.8)]" : "bg-green-400/40"}`} />
                    </div>
                  );
                })}
              </div>
            </div>

            <RadarChart url={url} scanning={scanning} />

            <div className="bg-[#07091a]/80 border border-white/5 rounded-xl p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="font-orbitron text-[9px] text-slate-500 tracking-[3px]">GLOBAL THREAT LEVEL</span>
                <span className={`font-mono text-[9px] border px-2 py-0.5 rounded-full transition-all duration-500 ${
                  url ? "text-red-400 border-red-400/20 bg-red-400/5" : "text-orange-400 border-orange-400/20 bg-orange-400/5"
                }`}>{url ? "CRITICAL" : "ELEVATED"}</span>
              </div>
              <div className="space-y-2">
                {[
                  { label: "Web App Attacks", base: 78, color: "from-red-500 to-red-400", glowColor: "rgba(239,68,68,0.4)" },
                  { label: "Injection Attempts", base: 65, color: "from-orange-500 to-orange-400", glowColor: "rgba(249,115,22,0.4)" },
                  { label: "Auth Bypass", base: 52, color: "from-yellow-500 to-yellow-400", glowColor: "rgba(234,179,8,0.4)" },
                ].map((t, i) => {
                  let pct = t.base;
                  if (url.length > 3) {
                    const boost = (url.charCodeAt(i % url.length) % 20);
                    pct = Math.min(99, t.base + boost);
                  }
                  return (
                    <div key={t.label}>
                      <div className="flex justify-between font-mono text-[9px] text-slate-600 mb-1">
                        <span>{t.label}</span>
                        <span className={url ? "text-red-400" : ""}>{pct}%</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${t.color} rounded-full transition-all duration-700`}
                          style={{
                            width: `${pct}%`,
                            boxShadow: url ? `0 0 8px ${t.glowColor}` : "none",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/5 py-4 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-2">
          <span className="font-mono text-[9px] text-slate-700 tracking-widest">SECURE SCOPE · SAFE VISION · OWASP TOP 10 · 2021</span>
          <span className="font-mono text-[9px] text-slate-700">CONFIDENTIAL — FOR AUTHORIZED USE ONLY</span>
        </div>
      </footer>
    </div>
  );
}
