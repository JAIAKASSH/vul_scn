export type RiskLevel = "high" | "medium" | "low" | "info";

export interface Vulnerability {
  id: string;
  name: string;
  icon: string;
  risk: RiskLevel;
  description: string;
  fix: string;
  cve?: string;
  owasp?: string;
  owaspTitle?: string;
}

export interface ScanResult {
  url: string;
  vulnerabilities: Vulnerability[];
  securityScore: number;
  high: number;
  medium: number;
  low: number;
  scannedAt: string;
}
