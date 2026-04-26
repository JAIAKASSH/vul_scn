import { useState } from "react";
import LandingPage from "./pages/LandingPage";
import ResultsPage from "./pages/ResultsPage";
import VulnDetailPage from "./pages/VulnDetailPage";
import { ScanResult, Vulnerability } from "./types";
import { postScan, getResults } from "./api/client";
import { DEMO_VULNERABILITIES } from "./api/demoData";

export type AppStatus = "idle" | "scanning" | "done" | "error" | "demo";
export type PageName = "landing" | "results" | "detail";

export default function App() {
  const [page, setPage] = useState<PageName>("landing");
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<AppStatus>("idle");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [selectedVuln, setSelectedVuln] = useState<Vulnerability | null>(null);
  const [detailFilter, setDetailFilter] = useState("all");

  const validateUrl = (value: string): string | null => {
    if (!value.trim()) return "Target URL is required";
    try {
      const u = new URL(value);
      if (!["http:", "https:"].includes(u.protocol)) return "URL must use HTTP or HTTPS";
      return null;
    } catch {
      return "Invalid URL — example: https://example.com";
    }
  };

  const buildResult = (vulns: Vulnerability[]): ScanResult => {
    const high = vulns.filter((v) => v.risk === "high").length;
    const medium = vulns.filter((v) => v.risk === "medium").length;
    const low = vulns.filter((v) => v.risk === "low" || v.risk === "info").length;
    const score = Math.max(0, Math.round(100 - high * 15 - medium * 7 - low * 2));
    return { url, vulnerabilities: vulns, securityScore: score, high, medium, low, scannedAt: new Date().toISOString() };
  };

  const handleScan = async () => {
    const err = validateUrl(url);
    if (err) { setUrlError(err); return; }
    setUrlError("");
    setScanning(true);
    setStatus("scanning");
    try {
      await postScan(url);
      const data = await getResults();
      const r = buildResult(data.vulnerabilities);
      setResult(r);
      setStatus("done");
      setPage("results");
    } catch {
      setUrlError("Flask API unreachable at localhost:5000 — try Demo Mode");
      setStatus("error");
    } finally {
      setScanning(false);
    }
  };

  const handleDemo = () => {
    setStatus("demo");
    setScanning(true);
    const demoUrl = "https://demo-target.example.com";
    setUrl(demoUrl);
    setTimeout(() => {
      const r = buildResult(DEMO_VULNERABILITIES);
      setResult(r);
      setScanning(false);
      setPage("results");
    }, 3500);
  };

  const handleBack = () => {
    setPage("landing");
    setStatus("idle");
    setResult(null);
    setUrl("");
    setUrlError("");
    setSelectedVuln(null);
  };

  const handleOpenDetail = (vuln: Vulnerability) => {
    setSelectedVuln(vuln);
    setPage("detail");
  };

  const handleOpenFilteredDetail = (filter: string) => {
    setDetailFilter(filter);
    setPage("detail");
    setSelectedVuln(null);
  };

  const handleBackToResults = () => {
    setPage("results");
    setSelectedVuln(null);
  };

  return (
    <>
      {page === "landing" && (
        <LandingPage
          url={url} setUrl={setUrl}
          urlError={urlError}
          scanning={scanning}
          status={status}
          onScan={handleScan}
          onDemo={handleDemo}
        />
      )}
      {page === "results" && result && (
        <ResultsPage
          result={result}
          status={status}
          onBack={handleBack}
          onOpenDetail={handleOpenDetail}
          onOpenFilteredDetail={handleOpenFilteredDetail}
        />
      )}
      {page === "detail" && result && (
        <VulnDetailPage
          result={result}
          selectedVuln={selectedVuln}
          initialFilter={detailFilter}
          onBack={handleBackToResults}
          onSelectVuln={setSelectedVuln}
        />
      )}
    </>
  );
}
