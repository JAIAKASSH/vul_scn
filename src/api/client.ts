const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function postScan(url: string): Promise<{ message: string; scan_id: string }> {
  const res = await fetch(`${BASE_URL}/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) throw new Error(`Scan failed: ${res.statusText}`);
  return res.json();
}

export async function getResults(): Promise<{ vulnerabilities: any[] }> {
  const res = await fetch(`${BASE_URL}/results`);
  if (!res.ok) throw new Error(`Results fetch failed: ${res.statusText}`);
  return res.json();
}
