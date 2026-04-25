"""
Secure Scope - Flask Backend API
OWASP Top 10 2021 Vulnerability Scanner
"""
import re
import time
import uuid
import random
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000"])

scan_store: dict = {}

# OWASP Top 10 2021 mapped vulnerabilities
VULNERABILITIES = [
    # A01 - Broken Access Control
    {
        "id": "a01-bac-01", "name": "Broken Access Control", "icon": "🚫", "risk": "high",
        "owasp": "A01:2021", "owaspTitle": "Broken Access Control",
        "description": "Unauthorized users can access restricted resources. IDOR vulnerability detected — object references not validated against session ownership.",
        "fix": "Enforce server-side access control on every request. Deny by default. Log and alert on access control failures.",
        "cve": "CWE-284",
    },
    {
        "id": "a01-trav-01", "name": "Directory Traversal", "icon": "📂", "risk": "high",
        "owasp": "A01:2021", "owaspTitle": "Broken Access Control",
        "description": "File parameter allows ../../etc/passwd style traversal outside the web root. Sensitive system files accessible.",
        "fix": "Canonicalize paths and verify they remain within the allowed base directory. Use chroot jails.",
        "cve": "CWE-22",
    },
    # A02 - Cryptographic Failures
    {
        "id": "a02-tls-01", "name": "Weak TLS Configuration", "icon": "🔓", "risk": "high",
        "owasp": "A02:2021", "owaspTitle": "Cryptographic Failures",
        "description": "Server accepts TLS 1.0/1.1 and weak cipher suites (RC4, DES). Sensitive data in transit is vulnerable to decryption.",
        "fix": "Enforce TLS 1.2+ only. Disable weak ciphers. Use HSTS with preload. Implement certificate pinning.",
        "cve": "CWE-326",
    },
    {
        "id": "a02-hsts-01", "name": "Missing HSTS", "icon": "🔒", "risk": "medium",
        "owasp": "A02:2021", "owaspTitle": "Cryptographic Failures",
        "description": "HTTP Strict-Transport-Security header absent, allowing SSL stripping and protocol downgrade attacks.",
        "fix": "Add: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
        "cve": "CWE-523",
    },
    # A03 - Injection
    {
        "id": "a03-sqli-01", "name": "SQL Injection", "icon": "💉", "risk": "high",
        "owasp": "A03:2021", "owaspTitle": "Injection",
        "description": "Unsanitized input in login form allows direct database queries via ' OR 1=1-- payloads. Full database access possible.",
        "fix": "Use parameterized queries / prepared statements. Never interpolate user input into SQL strings.",
        "cve": "CWE-89",
    },
    {
        "id": "a03-xss-01", "name": "Reflected XSS", "icon": "⚡", "risk": "high",
        "owasp": "A03:2021", "owaspTitle": "Injection",
        "description": "Search parameter reflects user input into DOM without encoding, enabling script injection via crafted URLs.",
        "fix": "Encode all output with context-aware escaping. Implement strict Content-Security-Policy headers.",
        "cve": "CWE-79",
    },
    {
        "id": "a03-cmd-01", "name": "Command Injection", "icon": "🖥️", "risk": "high",
        "owasp": "A03:2021", "owaspTitle": "Injection",
        "description": "Ping utility passes user input directly to OS shell without escaping — remote code execution is possible.",
        "fix": "Never pass user input to shell functions. Use language-native network libraries instead.",
        "cve": "CWE-78",
    },
    # A04 - Insecure Design
    {
        "id": "a04-redir-01", "name": "Open Redirect", "icon": "➡️", "risk": "medium",
        "owasp": "A04:2021", "owaspTitle": "Insecure Design",
        "description": "redirect= parameter accepts arbitrary URLs, enabling phishing campaigns via trusted domain.",
        "fix": "Whitelist allowed redirect destinations. Validate and sanitize all redirect URLs server-side.",
        "cve": "CWE-601",
    },
    {
        "id": "a04-csrf-01", "name": "CSRF Token Missing", "icon": "👤", "risk": "medium",
        "owasp": "A04:2021", "owaspTitle": "Insecure Design",
        "description": "State-changing POST endpoints lack CSRF tokens. Cross-site request forgery attacks are possible.",
        "fix": "Implement synchronizer token pattern. Verify Origin and Referer headers. Use SameSite=Strict cookies.",
        "cve": "CWE-352",
    },
    # A05 - Security Misconfiguration
    {
        "id": "a05-cors-01", "name": "CORS Misconfiguration", "icon": "🌐", "risk": "high",
        "owasp": "A05:2021", "owaspTitle": "Security Misconfiguration",
        "description": "Access-Control-Allow-Origin: * combined with credentials enabled. Cross-origin requests are unrestricted.",
        "fix": "Specify exact allowed origins. Never combine wildcard origin with credentials: true.",
        "cve": "CWE-346",
    },
    {
        "id": "a05-http-01", "name": "HTTP Methods Exposed", "icon": "⚙️", "risk": "low",
        "owasp": "A05:2021", "owaspTitle": "Security Misconfiguration",
        "description": "OPTIONS response reveals PUT, DELETE, TRACE methods enabled. TRACE enables cross-site tracing attacks.",
        "fix": "Disable unused HTTP methods in web server config. Explicitly deny TRACE and TRACK methods.",
        "cve": "CWE-650",
    },
    {
        "id": "a05-csp-01", "name": "Missing CSP Header", "icon": "🛡️", "risk": "medium",
        "owasp": "A05:2021", "owaspTitle": "Security Misconfiguration",
        "description": "No Content-Security-Policy header configured, significantly broadening the XSS and injection attack surface.",
        "fix": "Implement strict CSP: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'",
        "cve": "CWE-693",
    },
    # A06 - Vulnerable and Outdated Components
    {
        "id": "a06-dep-01", "name": "Outdated Dependencies", "icon": "📦", "risk": "medium",
        "owasp": "A06:2021", "owaspTitle": "Vulnerable & Outdated Components",
        "description": "jQuery 1.12.4 detected — contains multiple known XSS vulnerabilities (CVE-2020-11022, CVE-2020-11023).",
        "fix": "Update all dependencies to latest stable versions. Use automated SCA tools (Snyk, Dependabot) for continuous monitoring.",
        "cve": "CVE-2020-11022",
    },
    # A07 - Identification and Authentication Failures
    {
        "id": "a07-cookie-01", "name": "Weak Session Cookies", "icon": "🍪", "risk": "medium",
        "owasp": "A07:2021", "owaspTitle": "Identification & Auth Failures",
        "description": "Session cookies missing HttpOnly and Secure flags. Cookies accessible via JavaScript and plain HTTP.",
        "fix": "Set cookies with HttpOnly; Secure; SameSite=Strict attributes. Rotate session IDs after login.",
        "cve": "CWE-614",
    },
    {
        "id": "a07-brute-01", "name": "No Brute Force Protection", "icon": "🔑", "risk": "high",
        "owasp": "A07:2021", "owaspTitle": "Identification & Auth Failures",
        "description": "Login endpoint has no rate limiting or account lockout. Unlimited password guessing attempts allowed.",
        "fix": "Implement rate limiting, CAPTCHA after failed attempts, and account lockout policies.",
        "cve": "CWE-307",
    },
    # A08 - Software and Data Integrity Failures
    {
        "id": "a08-fi-01", "name": "File Inclusion", "icon": "📄", "risk": "high",
        "owasp": "A08:2021", "owaspTitle": "Software & Data Integrity Failures",
        "description": "lang= parameter includes arbitrary PHP files. Remote file inclusion may be possible via URL schemes.",
        "fix": "Whitelist allowed includes. Disable allow_url_include in PHP configuration. Use basename().",
        "cve": "CWE-98",
    },
    # A09 - Security Logging and Monitoring Failures
    {
        "id": "a09-info-01", "name": "Information Disclosure", "icon": "🔍", "risk": "low",
        "owasp": "A09:2021", "owaspTitle": "Security Logging & Monitoring Failures",
        "description": "Server header exposes Apache 2.4.51 version. Error pages reveal stack traces and absolute file paths.",
        "fix": "Suppress server version headers with ServerTokens Prod. Implement generic error pages without debug info.",
        "cve": "CWE-200",
    },
    {
        "id": "a09-err-01", "name": "Verbose Error Handling", "icon": "❌", "risk": "low",
        "owasp": "A09:2021", "owaspTitle": "Security Logging & Monitoring Failures",
        "description": "Unhandled exceptions expose internal file paths and database connection strings in error output.",
        "fix": "Catch all exceptions globally. Log internally with detail, show only generic messages to users.",
        "cve": "CWE-390",
    },
    # A10 - Server-Side Request Forgery
    {
        "id": "a10-ssrf-01", "name": "Server-Side Request Forgery", "icon": "🔄", "risk": "high",
        "owasp": "A10:2021", "owaspTitle": "Server-Side Request Forgery",
        "description": "URL fetch endpoint accepts arbitrary URLs including internal network addresses. Cloud metadata endpoints accessible.",
        "fix": "Validate and whitelist allowed URL schemes and destinations. Block requests to internal IP ranges (169.254.x.x, 10.x.x.x).",
        "cve": "CWE-918",
    },
    # A02 extra
    {
        "id": "a02-api-01", "name": "Sensitive Data Exposure", "icon": "📋", "risk": "medium",
        "owasp": "A02:2021", "owaspTitle": "Cryptographic Failures",
        "description": "API endpoint returns full user records including hashed passwords and internal system IDs.",
        "fix": "Return only fields needed by client. Implement field-level access controls. Use DTOs on API responses.",
        "cve": "CWE-200",
    },
    {
        "id": "a05-click-01", "name": "Clickjacking", "icon": "🎯", "risk": "medium",
        "owasp": "A05:2021", "owaspTitle": "Security Misconfiguration",
        "description": "No X-Frame-Options or CSP frame-ancestors directive. Page can be silently embedded in malicious iframes.",
        "fix": "Set X-Frame-Options: DENY or Content-Security-Policy: frame-ancestors 'none'",
        "cve": "CWE-1021",
    },
]


def validate_url(url: str) -> bool:
    pattern = re.compile(
        r'^https?://'
        r'(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,6}\.?|'
        r'localhost|'
        r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})'
        r'(?::\d+)?'
        r'(?:/?|[/?]\S+)$', re.IGNORECASE
    )
    return bool(pattern.match(url))


def simulate_scan(url: str) -> list:
    random.seed(url)
    count = random.randint(10, len(VULNERABILITIES))
    found = random.sample(VULNERABILITIES, count)
    return found


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "secure-scope-api"})


@app.route("/scan", methods=["POST"])
def scan():
    data = request.get_json(silent=True) or {}
    url = data.get("url", "").strip()
    if not url:
        return jsonify({"error": "URL is required"}), 400
    if not validate_url(url):
        return jsonify({"error": "Invalid URL format"}), 400

    scan_id = str(uuid.uuid4())
    vulnerabilities = simulate_scan(url)
    scan_store[scan_id] = {
        "scan_id": scan_id, "url": url, "status": "complete",
        "scanned_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "vulnerabilities": vulnerabilities,
    }
    scan_store["latest"] = scan_id
    return jsonify({"message": "Scan complete", "scan_id": scan_id, "vulnerability_count": len(vulnerabilities)}), 200


@app.route("/results", methods=["GET"])
def results():
    scan_id = request.args.get("scan_id") or scan_store.get("latest")
    if not scan_id or scan_id not in scan_store:
        return jsonify({"error": "No scan results available"}), 404

    record = scan_store[scan_id]
    vulns = record["vulnerabilities"]
    high = sum(1 for v in vulns if v["risk"] == "high")
    medium = sum(1 for v in vulns if v["risk"] == "medium")
    low = sum(1 for v in vulns if v["risk"] in ("low", "info"))
    score = max(0, round(100 - high * 15 - medium * 7 - low * 2))

    return jsonify({
        "scan_id": scan_id, "url": record["url"], "scanned_at": record["scanned_at"],
        "security_score": score,
        "summary": {"high": high, "medium": medium, "low": low, "total": len(vulns)},
        "vulnerabilities": vulns,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
