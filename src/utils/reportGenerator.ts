import { jsPDF } from "jspdf";
import { ScanResult, Vulnerability } from "../types";

const C = {
  bg:     [7,   9,   26]  as [number,number,number],
  card:   [15,  20,  50]  as [number,number,number],
  card2:  [12,  16,  40]  as [number,number,number],
  cyan:   [0,   212, 255] as [number,number,number],
  pink:   [236, 72,  153] as [number,number,number],
  purple: [100, 60,  200] as [number,number,number],
  white:  [255, 255, 255] as [number,number,number],
  muted:  [100, 120, 160] as [number,number,number],
  high:   [255, 68,  102] as [number,number,number],
  medium: [255, 153, 51]  as [number,number,number],
  low:    [0,   204, 102] as [number,number,number],
  border: [30,  40,  80]  as [number,number,number],
  dark:   [25,  35,  70]  as [number,number,number],
  orange: [255, 140, 0]   as [number,number,number],
};

function riskColor(risk: string): [number,number,number] {
  return risk === "high" ? C.high : risk === "medium" ? C.medium : C.low;
}
function scoreColor(score: number): [number,number,number] {
  return score >= 70 ? C.low : score >= 40 ? C.medium : C.high;
}
function safeName(url: string) {
  return url.replace(/https?:\/\//, "").replace(/[^a-z0-9]/gi, "_").slice(0, 40);
}
// Strip non-ASCII chars that helvetica can't render
function s(text: string): string {
  return (text || "")
    .replace(/\u00b7|\u2022|\u2027/g, "-")
    .replace(/\u2014|\u2013/g, "-")
    .replace(/\u2192|\u2190|\u2194/g, "->")
    .replace(/[^\x00-\x7E]/g, "");
}
function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

// ── JSON ──────────────────────────────────────────────────────────────────────
export function generateJSONReport(result: ScanResult): void {
  const payload = {
    meta: { tool: "Secure Scope", version: "1.0.0", standard: "OWASP Top 10 2021", generatedAt: new Date().toISOString() },
    scan: {
      url: result.url, scannedAt: result.scannedAt,
      securityScore: result.securityScore,
      grade: result.securityScore >= 80 ? "A" : result.securityScore >= 60 ? "B" : result.securityScore >= 40 ? "C" : "F",
    },
    summary: { high: result.high, medium: result.medium, low: result.low, total: result.vulnerabilities.length },
    vulnerabilities: result.vulnerabilities.map((v) => ({
      id: v.id, name: v.name, risk: v.risk,
      owasp: v.owasp, owaspTitle: v.owaspTitle,
      cve: v.cve, description: v.description, fix: v.fix,
    })),
  };
  triggerDownload(JSON.stringify(payload, null, 2), "SecureScope_" + safeName(result.url) + ".json", "application/json");
}

// ── TXT ───────────────────────────────────────────────────────────────────────
export function generateTXTReport(result: ScanResult): void {
  const line = (c = "-", n = 70) => c.repeat(n);
  const sorted = [...result.vulnerabilities].sort((a, b) => {
    const o: Record<string,number> = { high: 0, medium: 1, low: 2, info: 3 };
    return o[a.risk] - o[b.risk];
  });
  const grade = result.securityScore >= 80 ? "A" : result.securityScore >= 60 ? "B" : result.securityScore >= 40 ? "C" : "F";
  let txt = "";
  txt += line("=") + "\n";
  txt += "  SECURE SCOPE -- VULNERABILITY ASSESSMENT REPORT\n";
  txt += "  OWASP Top 10 - 2021\n";
  txt += line("=") + "\n\n";
  txt += "  Target URL   : " + result.url + "\n";
  txt += "  Scanned At   : " + new Date(result.scannedAt).toUTCString() + "\n";
  txt += "  Generated At : " + new Date().toUTCString() + "\n\n";
  txt += line() + "\n";
  txt += "  SECURITY SCORE: " + result.securityScore + "/100  (Grade: " + grade + ")\n";
  txt += "  HIGH: " + result.high + "   MEDIUM: " + result.medium + "   LOW: " + result.low + "   TOTAL: " + result.vulnerabilities.length + "\n";
  txt += line() + "\n\n";
  txt += "  VULNERABILITY FINDINGS\n\n";
  sorted.forEach((v, i) => {
    txt += "  " + String(i + 1).padStart(2, "0") + ". [" + v.risk.toUpperCase() + "] " + v.name + "\n";
    if (v.owasp) txt += "      OWASP  : " + v.owasp + " -- " + v.owaspTitle + "\n";
    if (v.cve)   txt += "      CVE    : " + v.cve + "\n";
    txt += "      ISSUE  : " + v.description + "\n";
    txt += "      FIX    : " + v.fix + "\n";
    txt += "      " + line("-", 60) + "\n";
  });
  txt += "\n" + line("=") + "\n";
  txt += "  CONFIDENTIAL -- FOR AUTHORIZED USE ONLY -- Secure Scope\n";
  txt += line("=") + "\n";
  triggerDownload(txt, "SecureScope_" + safeName(result.url) + ".txt", "text/plain");
}

// ── DOC (RTF) ─────────────────────────────────────────────────────────────────
export function generateDOCReport(result: ScanResult): void {
  const sorted = [...result.vulnerabilities].sort((a, b) => {
    const o: Record<string,number> = { high: 0, medium: 1, low: 2, info: 3 };
    return o[a.risk] - o[b.risk];
  });
  const grade = result.securityScore >= 80 ? "A" : result.securityScore >= 60 ? "B" : result.securityScore >= 40 ? "C" : "F";
  let rtf = "{\\rtf1\\ansi\\deff0\n";
  rtf += "{\\colortbl;\\red0\\green212\\blue255;\\red255\\green68\\blue102;\\red255\\green153\\blue51;\\red0\\green204\\blue102;\\red255\\green255\\blue255;\\red100\\green120\\blue160;}\n";
  rtf += "{\\fonttbl{\\f0 Courier New;}{\\f1 Arial;}}\n";
  const h1 = (t: string) => "\\f1\\fs28\\b\\cf5 " + t + "\\b0\\fs20\\par\n";
  const h2 = (t: string) => "\\f1\\fs22\\b\\cf1 " + t + "\\b0\\fs20\\par\n";
  const p  = (t: string) => "\\f0\\fs18\\cf6 " + t + "\\par\n";
  const br = () => "\\par\n";
  rtf += h1("SECURE SCOPE -- VULNERABILITY ASSESSMENT REPORT");
  rtf += p("OWASP Top 10 - 2021 | Secure Scope - Safe Vision");
  rtf += br();
  rtf += p("Target URL   : " + result.url);
  rtf += p("Scanned At   : " + new Date(result.scannedAt).toUTCString());
  rtf += p("Generated At : " + new Date().toUTCString());
  rtf += br();
  rtf += h2("Security Score: " + result.securityScore + "/100  (Grade: " + grade + ")");
  rtf += p("HIGH: " + result.high + "   MEDIUM: " + result.medium + "   LOW: " + result.low + "   TOTAL: " + result.vulnerabilities.length);
  rtf += br();
  rtf += h1("VULNERABILITY FINDINGS");
  rtf += br();
  sorted.forEach((v, i) => {
    const ci = v.risk === "high" ? 2 : v.risk === "medium" ? 3 : 4;
    rtf += "\\f1\\fs20\\b\\cf" + ci + " " + String(i + 1).padStart(2, "0") + ". [" + v.risk.toUpperCase() + "] " + v.name + "\\b0\\cf6\\f0\\fs18\\par\n";
    if (v.owasp) rtf += p("OWASP  : " + v.owasp + " -- " + v.owaspTitle);
    if (v.cve)   rtf += p("CVE    : " + v.cve);
    rtf += p("ISSUE  : " + v.description);
    rtf += p("FIX    : " + v.fix);
    rtf += br();
  });
  rtf += h2("CONFIDENTIAL -- FOR AUTHORIZED USE ONLY");
  rtf += "}";
  triggerDownload(rtf, "SecureScope_" + safeName(result.url) + ".doc", "application/msword");
}

// ── PDF ───────────────────────────────────────────────────────────────────────
export function generatePDFReport(result: ScanResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210, H = 297;
  let y = 0;

  const fill   = (...rgb: [number,number,number]) => doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  const stroke = (...rgb: [number,number,number]) => doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  const color  = (...rgb: [number,number,number]) => doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  const font   = (size: number, style: "normal"|"bold" = "normal") => {
    doc.setFontSize(size); doc.setFont("helvetica", style);
  };
  const t = (text: string, x: number, yy: number, opts?: { align?: "left"|"center"|"right" }) =>
    doc.text(s(text), x, yy, opts as any);

  const sc    = result.securityScore;
  const scCol = scoreColor(sc);
  const grade = sc >= 80 ? "A" : sc >= 60 ? "B" : sc >= 40 ? "C" : "F";

  function pageHeader() {
    fill(...C.card); doc.rect(0, 0, W, 16, "F");
    color(...C.cyan); font(8, "bold"); t("SECURE SCOPE", 10, 10);
    color(...C.muted); font(7);
    t("VULNERABILITY ASSESSMENT REPORT", W / 2, 10, { align: "center" });
    const su = result.url.length > 36 ? result.url.slice(0, 33) + "..." : result.url;
    t(su, W - 10, 10, { align: "right" });
    fill(...C.cyan); doc.rect(0, 15.5, W, 0.5, "F");
  }

  function newPage() {
    doc.addPage();
    fill(...C.bg); doc.rect(0, 0, W, H, "F");
    pageHeader();
    y = 24;
  }

  function checkPage(needed: number) {
    if (y + needed > H - 14) newPage();
  }

  // ── COVER ──────────────────────────────────────────────────────────────────
  fill(...C.bg); doc.rect(0, 0, W, H, "F");

  // Grid lines
  stroke(...C.border); doc.setLineWidth(0.06);
  for (let i = 0; i <= W; i += 10) doc.line(i, 0, i, H);
  for (let j = 0; j <= H; j += 10) doc.line(0, j, W, j);

  // Top accent
  fill(...C.cyan);   doc.rect(0,       0, W * 0.4, 3, "F");
  fill(...C.pink);   doc.rect(W * 0.4, 0, W * 0.3, 3, "F");
  fill(...C.purple); doc.rect(W * 0.7, 0, W * 0.3, 3, "F");

  // Logo box
  fill(...C.card); doc.roundedRect(W / 2 - 26, 28, 52, 52, 6, 6, "F");
  stroke(...C.cyan); doc.setLineWidth(0.8); doc.roundedRect(W / 2 - 26, 28, 52, 52, 6, 6, "S");
  color(...C.cyan);   font(22, "bold"); t("SS",           W / 2, 56, { align: "center" });
  color(...C.muted);  font(6);          t("SECURE SCOPE", W / 2, 65, { align: "center" });
  color(...C.purple); font(5);          t("SAFE VISION",  W / 2, 71, { align: "center" });

  // Title
  color(...C.white); font(22, "bold"); t("VULNERABILITY",    W / 2, 92,  { align: "center" });
  color(...C.cyan);  font(22, "bold"); t("ASSESSMENT REPORT",W / 2, 104, { align: "center" });
  fill(...C.cyan); doc.rect(W / 2 - 42, 109, 84, 0.5, "F");
  color(180, 200, 230); font(8); t("OWASP TOP 10 - 2021 COMPLIANT", W / 2, 117, { align: "center" });

  // Target URL box
  fill(...C.card); doc.roundedRect(18, 126, W - 36, 22, 3, 3, "F");
  stroke(...C.border); doc.setLineWidth(0.3); doc.roundedRect(18, 126, W - 36, 22, 3, 3, "S");
  fill(...C.cyan); doc.rect(18, 126, 3, 22, "F");
  color(...C.muted); font(6); t("TARGET URL", 26, 134);
  color(...C.white); font(8, "bold");
  t(result.url.length > 58 ? result.url.slice(0, 55) + "..." : result.url, 26, 143);

  // Score circle
  fill(...C.card); doc.circle(W / 2, 176, 25, "F");
  stroke(...scCol); doc.setLineWidth(2.5); doc.circle(W / 2, 176, 25, "S");
  color(...scCol); font(22, "bold"); t(String(sc), W / 2, 181, { align: "center" });
  color(...C.muted); font(7); t("/100", W / 2, 188, { align: "center" });
  color(...scCol); font(13, "bold"); t("GRADE " + grade, W / 2, 196, { align: "center" });

  // Stat boxes
  const boxes = [
    { label: "HIGH",   value: result.high,                   col: C.high },
    { label: "MEDIUM", value: result.medium,                 col: C.medium },
    { label: "LOW",    value: result.low,                    col: C.low },
    { label: "TOTAL",  value: result.vulnerabilities.length, col: C.cyan },
  ];
  const bw = 40, gap = 5;
  const bx0 = (W - boxes.length * bw - (boxes.length - 1) * gap) / 2;
  boxes.forEach((b, i) => {
    const bx = bx0 + i * (bw + gap);
    fill(...C.card); doc.roundedRect(bx, 206, bw, 26, 3, 3, "F");
    fill(...b.col); doc.rect(bx, 206, bw, 2.5, "F");
    color(...b.col); font(18, "bold"); t(String(b.value), bx + bw / 2, 220, { align: "center" });
    color(...C.muted); font(6); t(b.label, bx + bw / 2, 227, { align: "center" });
  });

  color(...C.muted); font(7);
  t("Scanned: " + new Date(result.scannedAt).toUTCString(), W / 2, 244, { align: "center" });
  t("Generated: " + new Date().toUTCString(), W / 2, 250, { align: "center" });

  // OWASP badge
  fill(...C.card); doc.roundedRect(W / 2 - 40, 258, 80, 12, 3, 3, "F");
  stroke(...C.orange); doc.setLineWidth(0.3); doc.roundedRect(W / 2 - 40, 258, 80, 12, 3, 3, "S");
  color(...C.orange); font(7, "bold"); t("OWASP TOP 10 - 2021 COMPLIANT", W / 2, 266, { align: "center" });

  color(...C.border); font(6);
  t("CONFIDENTIAL - FOR AUTHORIZED USE ONLY", W / 2, H - 8, { align: "center" });
  fill(...C.cyan); doc.rect(0, H - 2, W, 2, "F");

  // ── PAGE 2: FINDINGS ───────────────────────────────────────────────────────
  newPage();
  color(...C.white); font(14, "bold"); t("Vulnerability Findings", 10, y);
  color(...C.muted); font(7);
  t(result.vulnerabilities.length + " findings - sorted by severity", 10, y + 6);
  y += 16;

  const sorted = [...result.vulnerabilities].sort((a, b) => {
    const o: Record<string,number> = { high: 0, medium: 1, low: 2, info: 3 };
    return o[a.risk] - o[b.risk];
  });

  sorted.forEach((vuln: Vulnerability, idx: number) => {
    const cardH = 44;
    checkPage(cardH + 5);
    const rc = riskColor(vuln.risk);

    fill(...C.card); doc.roundedRect(10, y, W - 20, cardH, 2, 2, "F");
    fill(...rc); doc.rect(10, y, 3, cardH, "F");

    color(...C.muted); font(7); t(String(idx + 1).padStart(2, "0"), 17, y + 8);
    color(...C.white); font(9, "bold"); t(s(vuln.name), 26, y + 8);

    fill(...rc); doc.roundedRect(W - 42, y + 2, 30, 8, 2, 2, "F");
    color(...C.bg); font(6, "bold"); t(vuln.risk.toUpperCase(), W - 27, y + 7.5, { align: "center" });

    if (vuln.owasp) {
      fill(...C.dark); doc.roundedRect(26, y + 11, 68, 6, 1.5, 1.5, "F");
      color(...C.cyan); font(6);
      t(s(vuln.owasp + " - " + (vuln.owaspTitle || "")), 29, y + 15.5);
    }
    if (vuln.cve) {
      color(...C.muted); font(6); t(s(vuln.cve), W - 12, y + 15.5, { align: "right" });
    }

    color(160, 180, 210); font(7);
    const descLines = doc.splitTextToSize(s(vuln.description), W - 52) as string[];
    t(descLines.slice(0, 2).join("\n"), 26, y + 24);

    color(...C.low); font(6.5); t("FIX:", 26, y + 36);
    color(100, 180, 130); font(6);
    const fixLines = doc.splitTextToSize(s(vuln.fix), W - 58) as string[];
    t(fixLines[0] || "", 38, y + 36);

    y += cardH + 5;
  });

  // ── PAGE 3: OWASP COVERAGE ─────────────────────────────────────────────────
  newPage();
  color(...C.white); font(14, "bold"); t("OWASP Top 10 - 2021 Coverage", 10, y);
  color(...C.muted); font(7); t("Vulnerability mapping by OWASP category", 10, y + 6);
  y += 16;

  const owaspCats = [
    { id: "A01:2021", title: "Broken Access Control" },
    { id: "A02:2021", title: "Cryptographic Failures" },
    { id: "A03:2021", title: "Injection" },
    { id: "A04:2021", title: "Insecure Design" },
    { id: "A05:2021", title: "Security Misconfiguration" },
    { id: "A06:2021", title: "Vulnerable & Outdated Components" },
    { id: "A07:2021", title: "Identification & Auth Failures" },
    { id: "A08:2021", title: "Software & Data Integrity Failures" },
    { id: "A09:2021", title: "Security Logging & Monitoring Failures" },
    { id: "A10:2021", title: "Server-Side Request Forgery" },
  ];

  owaspCats.forEach((cat, i) => {
    const findings = result.vulnerabilities.filter((v) => v.owasp === cat.id);
    const rowH = 15;
    fill(...(i % 2 === 0 ? C.card : C.card2)); doc.rect(10, y, W - 20, rowH, "F");
    fill(...(findings.length > 0 ? C.high : C.border)); doc.rect(10, y, 3, rowH, "F");
    color(...C.cyan); font(8, "bold"); t(cat.id, 17, y + 10);
    color(...C.white); font(8); t(cat.title, 46, y + 10);
    const hasF = findings.length > 0;
    fill(...(hasF ? C.high : C.border)); doc.roundedRect(W - 38, y + 3.5, 26, 8, 2, 2, "F");
    color(...(hasF ? C.bg : C.muted)); font(7, "bold");
    t(hasF ? findings.length + " FOUND" : "CLEAR", W - 25, y + 9, { align: "center" });
    y += rowH + 2;
  });

  // Summary box
  y += 8; checkPage(32);
  const detected = owaspCats.filter((c) => result.vulnerabilities.some((v) => v.owasp === c.id)).length;
  fill(...C.card); doc.roundedRect(10, y, W - 20, 30, 3, 3, "F");
  fill(...C.cyan); doc.rect(10, y, W - 20, 2.5, "F");
  color(...C.cyan); font(9, "bold"); t("COVERAGE SUMMARY", W / 2, y + 12, { align: "center" });
  color(...C.white); font(8);
  t(detected + " of 10 OWASP categories detected", W / 2, y + 20, { align: "center" });
  color(...C.muted); font(7);
  t("Security Score: " + sc + "/100  |  Grade: " + grade + "  |  Total Findings: " + result.vulnerabilities.length, W / 2, y + 27, { align: "center" });

  // ── FOOTERS on all pages ───────────────────────────────────────────────────
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    fill(...C.bg); doc.rect(0, H - 10, W, 10, "F");
    fill(...C.cyan); doc.rect(0, H - 1.5, W, 1.5, "F");
    color(...C.border); font(6);
    t("Page " + p + " of " + totalPages + "  |  Secure Scope - Safe Vision  |  CONFIDENTIAL", W / 2, H - 4, { align: "center" });
  }

  doc.save("SecureScope_" + safeName(result.url) + "_" + new Date().toISOString().slice(0, 10) + ".pdf");
}
