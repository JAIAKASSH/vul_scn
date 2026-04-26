import { useEffect, useRef } from "react";
import {
  Chart, ChartConfiguration, ArcElement, DoughnutController,
  BarController, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from "chart.js";
import { ScanResult } from "../types";

Chart.register(ArcElement, DoughnutController, BarController, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface Props {
  result: ScanResult;
  activeFilter: string;
  onFilterChange: (f: string) => void;
  onOpenFilteredDetail: (filter: string) => void;
}

const OWASP_CATEGORIES = ["A01","A02","A03","A04","A05","A06","A07","A08","A09","A10"];

export default function ChartsPanel({ result, activeFilter, onFilterChange, onOpenFilteredDetail }: Props) {
  const pieRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLCanvasElement>(null);
  const pieChart = useRef<Chart | null>(null);
  const barChart = useRef<Chart | null>(null);

  // Filtered counts for donut highlight
  const { high, medium, low } = result;
  const total = high + medium + low || 1;

  useEffect(() => {
    if (!pieRef.current || !barRef.current) return;
    pieChart.current?.destroy();
    barChart.current?.destroy();

    const tooltipBase = {
      backgroundColor: "rgba(7,9,26,0.97)",
      borderColor: "rgba(0,212,255,0.2)",
      borderWidth: 1,
      titleColor: "#00d4ff",
      bodyColor: "#94a3b8",
      padding: 10,
      titleFont: { family: "monospace", size: 11, weight: "bold" as const },
      bodyFont: { family: "monospace", size: 10 },
    };

    // Dim non-active slices when a filter is active
    const alpha = (key: string) => {
      if (activeFilter === "all") return 0.85;
      return activeFilter === key ? 1 : 0.2;
    };

    pieChart.current = new Chart(pieRef.current, {
      type: "doughnut",
      data: {
        labels: ["Critical/High", "Medium", "Low/Info"],
        datasets: [{
          data: [high, medium, low],
          backgroundColor: [
            `rgba(255,68,102,${alpha("high")})`,
            `rgba(255,153,51,${alpha("medium")})`,
            `rgba(0,204,102,${alpha("low")})`,
          ],
          borderColor: ["#ff4466","#ff9933","#00cc66"],
          borderWidth: activeFilter === "all" ? 2 : 3,
          hoverOffset: 12,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: "70%",
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipBase,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.raw} (${Math.round((ctx.raw as number) / total * 100)}%)`,
            },
          },
        },
        onClick: (_e, elements) => {
          if (!elements.length) { onFilterChange("all"); return; }
          const idx = elements[0].index;
          const keys = ["high", "medium", "low"];
          const key = keys[idx];
          onFilterChange(activeFilter === key ? "all" : key);
        },
        animation: { animateRotate: true, duration: 700 },
      },
    } as ChartConfiguration);

    // OWASP bar chart — dim bars not matching filter
    const owaspCounts = OWASP_CATEGORIES.map((cat) =>
      result.vulnerabilities.filter((v) => v.owasp?.startsWith(cat)).length
    );

    const barColors = owaspCounts.map((c, i) => {
      const cat = OWASP_CATEGORIES[i];
      const catVulns = result.vulnerabilities.filter((v) => v.owasp?.startsWith(cat));
      const hasActive = activeFilter === "all" || catVulns.some((v) =>
        activeFilter === "low" ? (v.risk === "low" || v.risk === "info") : v.risk === activeFilter
      );
      if (c === 0) return "rgba(30,40,80,0.5)";
      if (!hasActive) return "rgba(60,70,110,0.3)";
      return c >= 2 ? "rgba(255,68,102,0.8)" : "rgba(255,153,51,0.8)";
    });

    const barBorders = owaspCounts.map((c, i) => {
      const cat = OWASP_CATEGORIES[i];
      const catVulns = result.vulnerabilities.filter((v) => v.owasp?.startsWith(cat));
      const hasActive = activeFilter === "all" || catVulns.some((v) =>
        activeFilter === "low" ? (v.risk === "low" || v.risk === "info") : v.risk === activeFilter
      );
      if (c === 0 || !hasActive) return "rgba(50,60,100,0.3)";
      return c >= 2 ? "#ff4466" : "#ff9933";
    });

    barChart.current = new Chart(barRef.current, {
      type: "bar",
      data: {
        labels: OWASP_CATEGORIES,
        datasets: [{
          label: "Findings",
          data: owaspCounts,
          backgroundColor: barColors,
          borderColor: barBorders,
          borderWidth: 1.5,
          borderRadius: 5,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipBase,
            callbacks: {
              title: (ctx) => `OWASP ${ctx[0].label} — Click to explore`,
              label: (ctx) => ` ${ctx.raw} finding${(ctx.raw as number) !== 1 ? "s" : ""} — click bar to view details`,
            },
          },
        },
        onClick: (_e, elements) => {
          if (!elements.length) return;
          const idx = elements[0].index;
          const cat = OWASP_CATEGORIES[idx];
          const count = owaspCounts[idx];
          if (count > 0) onOpenFilteredDetail("owasp:" + cat);
        },
        scales: {
          x: {
            ticks: { color: "rgba(148,163,184,0.5)", font: { size: 9, family: "monospace" } },
            grid: { color: "rgba(255,255,255,0.03)" },
          },
          y: {
            ticks: { color: "rgba(148,163,184,0.4)", font: { size: 8 }, stepSize: 1 },
            grid: { color: "rgba(255,255,255,0.04)" },
            beginAtZero: true,
          },
        },
        animation: { duration: 600 },
      },
    } as ChartConfiguration);

    return () => { pieChart.current?.destroy(); barChart.current?.destroy(); };
  }, [result, activeFilter, onFilterChange, high, medium, low, total]);

  const coveredCategories = OWASP_CATEGORIES.filter((cat) =>
    result.vulnerabilities.some((v) => v.owasp?.startsWith(cat))
  ).length;

  const legendItems = [
    { label: "High",   color: "#ff4466", count: high,   key: "high" },
    { label: "Medium", color: "#ff9933", count: medium, key: "medium" },
    { label: "Low",    color: "#00cc66", count: low,    key: "low" },
  ];

  return (
    <div className="bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border border-white/8 rounded-2xl overflow-hidden">
      <div className="h-[2px] bg-gradient-to-r from-purple-500 via-cyan-500 to-pink-500" />
      <div className="p-5 space-y-6">

        {/* Risk Distribution */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <h2 className="font-orbitron text-[11px] font-bold text-cyan-400 tracking-[3px] uppercase">
                Risk Distribution
              </h2>
            </div>
            <span className="font-mono text-[9px] text-slate-600 border border-white/5 px-2 py-0.5 rounded-full">
              CLICK SLICE TO FILTER
            </span>
          </div>

          <div className="relative w-full h-52">
            <canvas ref={pieRef} role="img" aria-label="Risk distribution donut chart" className="cursor-pointer" />
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-orbitron text-2xl font-black text-white">{high + medium + low}</span>
              <span className="font-mono text-[8px] text-slate-600 tracking-widest">
                {activeFilter === "all" ? "TOTAL" : activeFilter.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Legend — clickable */}
          <div className="flex justify-center gap-4 mt-4 flex-wrap">
            {legendItems.map((item) => {
              const isActive = activeFilter === item.key;
              const isDimmed = activeFilter !== "all" && !isActive;
              return (
                <button key={item.label}
                  onClick={() => onFilterChange(isActive ? "all" : item.key)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all duration-200 ${
                    isActive ? "border-white/20 bg-white/5 scale-105" : isDimmed ? "opacity-40 border-transparent" : "border-transparent hover:border-white/10 hover:bg-white/3"
                  }`}>
                  <div className="w-2.5 h-2.5 rounded-sm transition-all"
                    style={{ background: item.color, boxShadow: isActive ? `0 0 8px ${item.color}` : "none" }} />
                  <span className="font-mono text-[10px] text-slate-400">
                    {item.label}
                    <span className="text-slate-200 font-semibold ml-1">{item.count}</span>
                    <span className="text-slate-600 ml-1">({Math.round(item.count / total * 100)}%)</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* View details button when filter active */}
          {activeFilter !== "all" && (
            <button
              onClick={() => onOpenFilteredDetail(activeFilter)}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 hover:bg-cyan-400/10 hover:border-cyan-400/40 transition-all font-orbitron text-[9px] text-cyan-400 tracking-widest group">
              <span>VIEW {activeFilter.toUpperCase()} DETAILS</span>
              <svg className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        {/* OWASP Coverage */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
              <h2 className="font-orbitron text-[11px] font-bold text-cyan-400 tracking-[3px] uppercase">
                OWASP Top 10 Coverage
              </h2>
            </div>
            <span className="font-mono text-[9px] text-orange-400 border border-orange-400/20 bg-orange-400/8 px-2 py-0.5 rounded-full">
              {coveredCategories}/10 DETECTED
            </span>
          </div>

          <div className="relative w-full h-44">
            <canvas ref={barRef} role="img" aria-label="OWASP Top 10 findings bar chart" className="cursor-pointer" />
            <div className="absolute top-0 right-0 font-mono text-[8px] text-slate-700 pointer-events-none">CLICK BAR TO EXPLORE</div>
          </div>

          {/* OWASP grid badges — clickable, opens detail page */}
          <div className="mt-3 grid grid-cols-5 gap-1">
            {OWASP_CATEGORIES.map((cat) => {
              const catVulns = result.vulnerabilities.filter((v) => v.owasp?.startsWith(cat));
              const count = catVulns.length;
              const hasActive = activeFilter === "all" || catVulns.some((v) =>
                activeFilter === "low" ? (v.risk === "low" || v.risk === "info") : v.risk === activeFilter
              );
              const clickable = count > 0;
              return (
                <button
                  key={cat}
                  disabled={!clickable}
                  onClick={() => clickable && onOpenFilteredDetail("owasp:" + cat)}
                  className={`text-center py-1.5 rounded-lg border text-[8px] font-mono transition-all duration-200 ${
                    clickable
                      ? hasActive
                        ? "bg-red-400/10 border-red-400/30 text-red-400 shadow-[0_0_8px_rgba(255,68,102,0.2)] hover:bg-red-400/20 hover:scale-105 cursor-pointer"
                        : "bg-white/3 border-white/8 text-slate-500 hover:bg-white/6 hover:border-white/15 cursor-pointer"
                      : "bg-white/2 border-white/5 text-slate-700 cursor-default"
                  }`}
                >
                  {cat}
                  {count > 0 && (
                    <div className="text-[7px] mt-0.5" style={{ color: hasActive ? "#ff4466cc" : "#ffffff40" }}>
                      {count}
                    </div>
                  )}
                  {clickable && (
                    <div className="text-[6px] mt-0.5 text-cyan-400/40">VIEW</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
