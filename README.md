# 🔐 Secure Scope — Intelligent Web Vulnerability Analysis Platform

> *See What Hackers See*

A professional dark-themed vulnerability scanning dashboard built with **React + TypeScript** (frontend) and **Python Flask** (backend). Features 16+ vulnerability types, demo mode, real-time charts, and a full cybersecurity UI aesthetic.

---

## 📁 Project Structure

```
secure-scope/
├── frontend/               # React + TypeScript + Vite
│   ├── src/
│   │   ├── App.tsx         # Root component + scan orchestration
│   │   ├── components/
│   │   │   ├── Navbar.tsx          # Top nav with live status badge
│   │   │   ├── Scanner.tsx         # URL input + scan controls
│   │   │   ├── SummaryCards.tsx    # Score + vuln count metrics
│   │   │   ├── VulnerabilityList.tsx  # Sorted vuln cards with fixes
│   │   │   └── ChartsPanel.tsx     # Doughnut + bar charts (Chart.js)
│   │   ├── api/
│   │   │   ├── client.ts       # Flask API calls (POST /scan, GET /results)
│   │   │   └── demoData.ts     # 16 vulnerability templates for demo mode
│   │   └── types/index.ts      # TypeScript interfaces
│   ├── index.html
│   ├── vite.config.ts      # Proxy: /scan and /results → localhost:5000
│   ├── tailwind.config.js
│   └── package.json
│
└── backend/
    ├── app.py              # Flask API with /health, /scan, /results
    └── requirements.txt
```

---

## 🚀 Quick Start

### 1. Backend (Flask API)

```bash
cd secure-scope/backend

# Create a virtual environment (recommended)
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the Flask server
python app.py
# → Running on http://localhost:5000
```

### 2. Frontend (React)

```bash
cd secure-scope/frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
# → Running on http://localhost:3000
```

Open **http://localhost:3000** in your browser.

---

## 🧪 Demo Mode

Don't have a Flask backend running? Click **DEMO MODE** in the UI to load 16 pre-populated vulnerabilities instantly without any backend connection.

---

## 🔌 API Reference

### `POST /scan`
Initiate a scan for a target URL.

```json
// Request body
{ "url": "https://example.com" }

// Response
{
  "message": "Scan complete",
  "scan_id": "uuid-here",
  "vulnerability_count": 12
}
```

### `GET /results`
Fetch the latest scan results. Optionally pass `?scan_id=uuid`.

```json
{
  "scan_id": "uuid",
  "url": "https://example.com",
  "scanned_at": "2024-01-01T12:00:00Z",
  "security_score": 43,
  "summary": { "high": 4, "medium": 5, "low": 3, "total": 12 },
  "vulnerabilities": [...]
}
```

### `GET /health`
Health check endpoint.

---

## 🛡 Supported Vulnerability Types

| # | Vulnerability | Risk |
|---|---------------|------|
| 1 | SQL Injection | 🔴 High |
| 2 | Reflected XSS | 🔴 High |
| 3 | Command Injection | 🔴 High |
| 4 | Directory Traversal | 🔴 High |
| 5 | CORS Misconfiguration | 🔴 High |
| 6 | File Inclusion (RFI/LFI) | 🔴 High |
| 7 | Open Redirect | 🟠 Medium |
| 8 | Missing HSTS | 🟠 Medium |
| 9 | Clickjacking | 🟠 Medium |
| 10 | Weak Session Cookies | 🟠 Medium |
| 11 | CSRF Token Missing | 🟠 Medium |
| 12 | Sensitive Data Exposure | 🟠 Medium |
| 13 | Information Disclosure | 🟢 Low |
| 14 | Error Handling Issues | 🟢 Low |
| 15 | HTTP Methods Exposed | 🟢 Low |
| 16 | Missing CSP Header | 🟢 Low |

---

## ⚙️ Configuration

Set `VITE_API_URL` in a `.env` file if your Flask API runs on a different host:

```env
# frontend/.env
VITE_API_URL=http://your-server:5000
```

---

## 🔧 Building for Production

```bash
# Frontend
cd frontend
npm run build
# Output in frontend/dist/

# Serve Flask with gunicorn
cd backend
pip install gunicorn
gunicorn -w 4 app:app -b 0.0.0.0:5000
```

---

## ⚠️ Legal Notice

This tool is intended **for authorized security testing only**. Always obtain written permission before scanning any system you do not own. Unauthorized scanning may be illegal.
