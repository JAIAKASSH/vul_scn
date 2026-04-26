"""
Secure Scope - Flask Backend API
Real OWASP Top 10 2021 Vulnerability Scanner
Performs actual HTTP-based checks against the target URL.
"""
import re
import ssl
import time
import uuid
import socket
import requests
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000"])

scan_store: dict = {}

HEADERS = {
    "User-Agent": "SecureScope-Scanner/1.0 (Security Assessment Tool)"
}
TIMEOUT = 10


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def fetch(url: str, method="GET", allow_redirects=True, verify=True):
    """Perform an HTTP request and return (response, error_string)."""
    try:
        resp = requests.request(
            method, url,
            headers=HEADERS,
            timeout=TIMEOUT,
            allow_redirects=allow_redirects,
            verify=verify,
        )
        return resp, None
    except requests.exceptions.SSLError as e:
        return None, f"SSL error: {e}"
    except requests.exceptions.ConnectionError as e:
        return None, f"Connection error: {e}"
    except requests.exceptions.Timeout:
        return None, "Request timed out"
    except Exception as e:
        return None, str(e)


def vuln(vid, name, icon, risk, owasp, owasp_title, description, fix, cve=None, evidence=None):
    v = {
        "id": vid, "name": name, "icon": icon, "risk": risk,
        "owasp": owasp, "owaspTitle": owasp_title,
        "description": description,
        "fix": fix,
    }
    if cve:
        v["cve"] = cve
    if evidence:
        v["evidence"] = evidence
    return v


# ---------------------------------------------------------------------------
# Individual checks
# ---------------------------------------------------------------------------

def check_https_and_tls(parsed_url, resp):
    """A02 - Check if site uses HTTPS and redirects HTTP to HTTPS."""
    findings = []
    if parsed_url.scheme == "http":
        # Try HTTPS version
        https_url = "https://" + parsed_url.netloc + parsed_url.path
        https_resp, err = fetch(https_url)
        if err or https_resp is None:
            findings.append(vuln(
                "a02-tls-01", "No HTTPS Support", "🔓", "high",
                "A02:2021", "Cryptographic Failures",
                f"The site does not support HTTPS. All data is transmitted in plaintext over HTTP.",
                "Obtain a TLS certificate (e.g. Let's Encrypt) and redirect all HTTP traffic to HTTPS.",
                "CWE-319",
                evidence=f"HTTPS request to {https_url} failed: {err}"
            ))
        else:
            findings.append(vuln(
                "a02-http-redirect-01", "HTTP Not Redirected to HTTPS", "🔓", "medium",
                "A02:2021", "Cryptographic Failures",
                "The site is accessible over plain HTTP without automatic redirect to HTTPS.",
                "Configure a 301 redirect from HTTP to HTTPS on your web server.",
                "CWE-319",
                evidence=f"HTTP URL returned status {resp.status_code} without redirect to HTTPS."
            ))
    return findings


def check_hsts(resp):
    """A02 - Strict-Transport-Security header."""
    findings = []
    hsts = resp.headers.get("Strict-Transport-Security", "")
    if not hsts:
        findings.append(vuln(
            "a02-hsts-01", "Missing HSTS Header", "🔒", "medium",
            "A02:2021", "Cryptographic Failures",
            "HTTP Strict-Transport-Security (HSTS) header is absent. Browsers may connect over HTTP, enabling SSL stripping attacks.",
            "Add: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
            "CWE-523",
            evidence="Strict-Transport-Security header not present in response."
        ))
    else:
        if "includeSubDomains" not in hsts:
            findings.append(vuln(
                "a02-hsts-02", "HSTS Missing includeSubDomains", "🔒", "low",
                "A02:2021", "Cryptographic Failures",
                "HSTS header is present but does not include 'includeSubDomains', leaving subdomains vulnerable.",
                "Update HSTS header to include 'includeSubDomains; preload'.",
                "CWE-523",
                evidence=f"Strict-Transport-Security: {hsts}"
            ))
    return findings


def check_security_headers(resp):
    """A05 - Check for missing security headers."""
    findings = []
    headers = {k.lower(): v for k, v in resp.headers.items()}

    if "content-security-policy" not in headers:
        findings.append(vuln(
            "a05-csp-01", "Missing Content-Security-Policy", "🛡️", "medium",
            "A05:2021", "Security Misconfiguration",
            "No Content-Security-Policy header found. This significantly broadens the XSS attack surface.",
            "Implement a strict CSP: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'",
            "CWE-693",
            evidence="Content-Security-Policy header not present."
        ))

    if "x-frame-options" not in headers and "frame-ancestors" not in headers.get("content-security-policy", ""):
        findings.append(vuln(
            "a05-click-01", "Clickjacking Protection Missing", "🎯", "medium",
            "A05:2021", "Security Misconfiguration",
            "No X-Frame-Options or CSP frame-ancestors directive found. The page can be embedded in malicious iframes.",
            "Set X-Frame-Options: DENY or add frame-ancestors 'none' to your CSP.",
            "CWE-1021",
            evidence="X-Frame-Options header not present."
        ))

    if "x-content-type-options" not in headers:
        findings.append(vuln(
            "a05-mime-01", "Missing X-Content-Type-Options", "⚙️", "low",
            "A05:2021", "Security Misconfiguration",
            "X-Content-Type-Options header is absent. Browsers may MIME-sniff responses, enabling content injection.",
            "Add: X-Content-Type-Options: nosniff",
            "CWE-693",
            evidence="X-Content-Type-Options header not present."
        ))

    if "x-xss-protection" not in headers:
        findings.append(vuln(
            "a05-xss-hdr-01", "Missing X-XSS-Protection Header", "⚡", "low",
            "A05:2021", "Security Misconfiguration",
            "X-XSS-Protection header is absent. Older browsers lack reflected XSS filter activation.",
            "Add: X-XSS-Protection: 1; mode=block",
            "CWE-693",
            evidence="X-XSS-Protection header not present."
        ))

    referrer = headers.get("referrer-policy", "")
    if not referrer:
        findings.append(vuln(
            "a05-ref-01", "Missing Referrer-Policy", "🔍", "low",
            "A05:2021", "Security Misconfiguration",
            "No Referrer-Policy header. Sensitive URL data may leak to third-party sites via the Referer header.",
            "Add: Referrer-Policy: strict-origin-when-cross-origin",
            "CWE-116",
            evidence="Referrer-Policy header not present."
        ))

    server = headers.get("server", "")
    if server:
        findings.append(vuln(
            "a09-info-01", "Server Version Disclosure", "🔍", "low",
            "A09:2021", "Security Logging & Monitoring Failures",
            f"Server header reveals software and version information, aiding targeted attacks.",
            "Configure your web server to suppress or genericize the Server header (e.g. ServerTokens Prod in Apache).",
            "CWE-200",
            evidence=f"Server: {server}"
        ))

    powered_by = headers.get("x-powered-by", "")
    if powered_by:
        findings.append(vuln(
            "a09-info-02", "Technology Disclosure via X-Powered-By", "🔍", "low",
            "A09:2021", "Security Logging & Monitoring Failures",
            "X-Powered-By header exposes backend technology stack, helping attackers fingerprint the application.",
            "Remove the X-Powered-By header from all responses.",
            "CWE-200",
            evidence=f"X-Powered-By: {powered_by}"
        ))

    return findings


def check_cors(url, resp):
    """A05 - CORS misconfiguration."""
    findings = []
    # Send a cross-origin preflight-style request
    try:
        probe = requests.get(
            url,
            headers={**HEADERS, "Origin": "https://evil.com"},
            timeout=TIMEOUT,
            verify=False,
        )
        acao = probe.headers.get("Access-Control-Allow-Origin", "")
        acac = probe.headers.get("Access-Control-Allow-Credentials", "")
        if acao == "*":
            findings.append(vuln(
                "a05-cors-01", "CORS Wildcard Origin", "🌐", "medium",
                "A05:2021", "Security Misconfiguration",
                "Access-Control-Allow-Origin: * allows any origin to read responses. Combined with credentials this is critical.",
                "Specify exact allowed origins. Never use wildcard with credentials.",
                "CWE-346",
                evidence=f"Access-Control-Allow-Origin: {acao}"
            ))
        elif acao == "https://evil.com":
            findings.append(vuln(
                "a05-cors-02", "CORS Reflects Arbitrary Origin", "🌐", "high",
                "A05:2021", "Security Misconfiguration",
                "The server reflects any supplied Origin header, allowing cross-origin credential theft.",
                "Maintain an explicit allowlist of trusted origins. Validate against it server-side.",
                "CWE-346",
                evidence=f"Access-Control-Allow-Origin: {acao}, Credentials: {acac}"
            ))
    except Exception:
        pass
    return findings


def check_cookies(resp):
    """A07 - Insecure cookie attributes."""
    findings = []
    insecure_cookies = []
    missing_httponly = []
    missing_samesite = []

    for cookie in resp.cookies:
        if not cookie.secure:
            insecure_cookies.append(cookie.name)
        if not cookie.has_nonstandard_attr("HttpOnly"):
            missing_httponly.append(cookie.name)
        if not cookie.has_nonstandard_attr("SameSite"):
            missing_samesite.append(cookie.name)

    if insecure_cookies:
        findings.append(vuln(
            "a07-cookie-secure-01", "Cookies Missing Secure Flag", "🍪", "medium",
            "A07:2021", "Identification & Auth Failures",
            "One or more cookies are set without the Secure flag, allowing transmission over plain HTTP.",
            "Set the Secure attribute on all cookies: Set-Cookie: name=value; Secure; HttpOnly; SameSite=Strict",
            "CWE-614",
            evidence=f"Cookies without Secure flag: {', '.join(insecure_cookies)}"
        ))

    if missing_httponly:
        findings.append(vuln(
            "a07-cookie-httponly-01", "Cookies Missing HttpOnly Flag", "🍪", "medium",
            "A07:2021", "Identification & Auth Failures",
            "Cookies without HttpOnly are accessible via JavaScript, enabling theft through XSS attacks.",
            "Add HttpOnly attribute to all session and authentication cookies.",
            "CWE-1004",
            evidence=f"Cookies without HttpOnly: {', '.join(missing_httponly)}"
        ))

    if missing_samesite:
        findings.append(vuln(
            "a07-cookie-samesite-01", "Cookies Missing SameSite Attribute", "🍪", "low",
            "A07:2021", "Identification & Auth Failures",
            "Cookies without SameSite attribute are sent on cross-site requests, enabling CSRF attacks.",
            "Set SameSite=Strict or SameSite=Lax on all cookies.",
            "CWE-352",
            evidence=f"Cookies without SameSite: {', '.join(missing_samesite)}"
        ))

    return findings


def check_open_redirect(url, resp):
    """A04 - Open redirect via common redirect parameters."""
    findings = []
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    redirect_params = ["redirect", "url", "next", "return", "returnUrl", "goto", "dest", "destination"]

    for param in redirect_params:
        test_url = f"{base}/?{param}=https://evil.com"
        try:
            r = requests.get(test_url, headers=HEADERS, timeout=TIMEOUT,
                             allow_redirects=False, verify=False)
            location = r.headers.get("Location", "")
            if "evil.com" in location:
                findings.append(vuln(
                    "a04-redir-01", "Open Redirect", "➡️", "medium",
                    "A04:2021", "Insecure Design",
                    f"The '{param}' parameter accepts arbitrary external URLs and redirects users without validation.",
                    "Whitelist allowed redirect destinations. Reject or sanitize all external redirect URLs.",
                    "CWE-601",
                    evidence=f"GET /?{param}=https://evil.com → Location: {location}"
                ))
                break
        except Exception:
            pass
    return findings


def check_http_methods(url, resp):
    """A05 - Dangerous HTTP methods enabled."""
    findings = []
    try:
        r = requests.options(url, headers=HEADERS, timeout=TIMEOUT, verify=False)
        allow = r.headers.get("Allow", "") + r.headers.get("Access-Control-Allow-Methods", "")
        dangerous = [m for m in ["TRACE", "TRACK", "PUT", "DELETE"] if m in allow.upper()]
        if dangerous:
            findings.append(vuln(
                "a05-http-01", "Dangerous HTTP Methods Enabled", "⚙️", "medium",
                "A05:2021", "Security Misconfiguration",
                f"The server allows potentially dangerous HTTP methods that should be disabled.",
                "Restrict allowed methods to GET, POST, HEAD only. Explicitly deny TRACE and TRACK.",
                "CWE-650",
                evidence=f"Allow: {allow.strip()} — Dangerous: {', '.join(dangerous)}"
            ))
    except Exception:
        pass
    return findings


def check_xss_reflection(url):
    """A03 - Basic reflected XSS probe."""
    findings = []
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    xss_payload = "<script>alert(1)</script>"
    test_url = f"{base}/?q={xss_payload}"
    try:
        r = requests.get(test_url, headers=HEADERS, timeout=TIMEOUT, verify=False)
        if xss_payload in r.text:
            findings.append(vuln(
                "a03-xss-01", "Reflected XSS", "⚡", "high",
                "A03:2021", "Injection",
                "User-supplied input is reflected in the response without encoding, enabling script injection.",
                "Encode all output with context-aware escaping. Implement a strict Content-Security-Policy.",
                "CWE-79",
                evidence=f"Payload reflected unencoded in response body: {xss_payload}"
            ))
    except Exception:
        pass
    return findings


def check_sql_injection(url):
    """A03 - Basic SQL injection probe on common parameters."""
    findings = []
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    sqli_payload = "' OR '1'='1"
    sql_errors = [
        "you have an error in your sql syntax",
        "warning: mysql",
        "unclosed quotation mark",
        "quoted string not properly terminated",
        "pg_query",
        "sqlite3",
        "odbc_exec",
        "sqlstate",
        "ora-",
    ]
    for param in ["id", "user", "username", "search", "q", "page"]:
        test_url = f"{base}/?{param}={sqli_payload}"
        try:
            r = requests.get(test_url, headers=HEADERS, timeout=TIMEOUT, verify=False)
            body_lower = r.text.lower()
            matched = [e for e in sql_errors if e in body_lower]
            if matched:
                findings.append(vuln(
                    "a03-sqli-01", "SQL Injection", "💉", "high",
                    "A03:2021", "Injection",
                    f"SQL error messages are exposed in the response, indicating unsanitized input reaches the database.",
                    "Use parameterized queries / prepared statements. Never interpolate user input into SQL strings.",
                    "CWE-89",
                    evidence=f"Parameter '{param}' with payload triggered SQL error: {matched[0]}"
                ))
                break
        except Exception:
            pass
    return findings


def check_directory_listing(url):
    """A01 - Directory listing enabled."""
    findings = []
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    paths = ["/images/", "/uploads/", "/files/", "/static/", "/assets/", "/backup/"]
    for path in paths:
        try:
            r = requests.get(base + path, headers=HEADERS, timeout=TIMEOUT, verify=False)
            if r.status_code == 200 and ("index of" in r.text.lower() or "parent directory" in r.text.lower()):
                findings.append(vuln(
                    "a01-dirlist-01", "Directory Listing Enabled", "📂", "medium",
                    "A01:2021", "Broken Access Control",
                    f"Directory listing is enabled, exposing file and folder structure to unauthenticated users.",
                    "Disable directory listing in your web server config (Options -Indexes in Apache, autoindex off in Nginx).",
                    "CWE-548",
                    evidence=f"Directory listing found at: {base + path}"
                ))
                break
        except Exception:
            pass
    return findings


def check_sensitive_files(url):
    """A05/A09 - Exposed sensitive files."""
    findings = []
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    sensitive_paths = [
        "/.env", "/.git/config", "/config.php", "/wp-config.php",
        "/phpinfo.php", "/server-status", "/admin", "/backup.zip",
        "/database.sql", "/.htaccess", "/web.config",
    ]
    exposed = []
    for path in sensitive_paths:
        try:
            r = requests.get(base + path, headers=HEADERS, timeout=5, verify=False)
            if r.status_code in (200, 403):
                exposed.append(path)
        except Exception:
            pass
    if exposed:
        findings.append(vuln(
            "a05-files-01", "Sensitive Files Exposed", "📄", "high",
            "A05:2021", "Security Misconfiguration",
            "Sensitive configuration or backup files are accessible from the web root.",
            "Remove sensitive files from the web root. Restrict access via server config. Use .gitignore to prevent committing secrets.",
            "CWE-538",
            evidence=f"Accessible paths: {', '.join(exposed)}"
        ))
    return findings


def check_mixed_content(url, resp):
    """A02 - Mixed content (HTTP resources on HTTPS page)."""
    findings = []
    parsed = urlparse(url)
    if parsed.scheme != "https":
        return findings
    try:
        soup = BeautifulSoup(resp.text, "html.parser")
        http_resources = []
        for tag in soup.find_all(["script", "link", "img", "iframe", "form"]):
            src = tag.get("src") or tag.get("href") or tag.get("action") or ""
            if src.startswith("http://"):
                http_resources.append(src[:80])
        if http_resources:
            findings.append(vuln(
                "a02-mixed-01", "Mixed Content", "🔓", "medium",
                "A02:2021", "Cryptographic Failures",
                "HTTPS page loads resources over HTTP, allowing man-in-the-middle attacks on those resources.",
                "Ensure all resources are loaded over HTTPS. Use protocol-relative URLs or enforce HTTPS in your CDN.",
                "CWE-319",
                evidence=f"HTTP resources found: {', '.join(http_resources[:3])}"
            ))
    except Exception:
        pass
    return findings


def check_forms_csrf(resp):
    """A04 - Forms without CSRF tokens."""
    findings = []
    try:
        soup = BeautifulSoup(resp.text, "html.parser")
        forms = soup.find_all("form", method=re.compile("post", re.I))
        csrf_names = ["csrf", "_token", "authenticity_token", "__requestverificationtoken", "csrfmiddlewaretoken"]
        vulnerable_forms = []
        for form in forms:
            inputs = form.find_all("input", type="hidden")
            has_csrf = any(
                any(c in (inp.get("name", "") + inp.get("id", "")).lower() for c in csrf_names)
                for inp in inputs
            )
            if not has_csrf:
                action = form.get("action", "(current page)")
                vulnerable_forms.append(action)
        if vulnerable_forms:
            findings.append(vuln(
                "a04-csrf-01", "CSRF Token Missing on Forms", "👤", "medium",
                "A04:2021", "Insecure Design",
                "POST forms were found without CSRF tokens, making them vulnerable to cross-site request forgery.",
                "Implement synchronizer token pattern. Verify Origin/Referer headers. Use SameSite=Strict cookies.",
                "CWE-352",
                evidence=f"Forms without CSRF token: {', '.join(vulnerable_forms[:3])}"
            ))
    except Exception:
        pass
    return findings


def check_ssl_certificate(parsed_url):
    """A02 - SSL certificate validity."""
    findings = []
    if parsed_url.scheme != "https":
        return findings
    host = parsed_url.hostname
    port = parsed_url.port or 443
    try:
        ctx = ssl.create_default_context()
        with ctx.wrap_socket(socket.create_connection((host, port), timeout=TIMEOUT), server_hostname=host):
            pass  # Certificate is valid
    except ssl.CertificateError as e:
        findings.append(vuln(
            "a02-cert-01", "Invalid SSL Certificate", "🔓", "high",
            "A02:2021", "Cryptographic Failures",
            "The SSL/TLS certificate is invalid or does not match the domain.",
            "Obtain a valid certificate from a trusted CA. Ensure the CN/SAN matches the domain.",
            "CWE-295",
            evidence=str(e)
        ))
    except ssl.SSLError as e:
        findings.append(vuln(
            "a02-cert-02", "SSL/TLS Error", "🔓", "high",
            "A02:2021", "Cryptographic Failures",
            "An SSL/TLS error occurred when connecting to the server.",
            "Review your TLS configuration. Ensure TLS 1.2+ is used with strong cipher suites.",
            "CWE-326",
            evidence=str(e)
        ))
    except Exception:
        pass
    return findings


# ---------------------------------------------------------------------------
# URL validation
# ---------------------------------------------------------------------------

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


# ---------------------------------------------------------------------------
# Main scanner
# ---------------------------------------------------------------------------

def run_scan(url: str) -> list:
    """Run all real checks against the target URL and return findings."""
    parsed = urlparse(url)
    findings = []

    # Initial fetch (follow redirects)
    resp, err = fetch(url, verify=False)
    if resp is None:
        # Can't reach the target — report it and return
        findings.append(vuln(
            "scan-err-01", "Target Unreachable", "❌", "info",
            "N/A", "Scan Error",
            f"Could not connect to the target URL: {err}",
            "Ensure the target is online and accessible from this machine.",
        ))
        return findings

    # Run all checks
    findings += check_https_and_tls(parsed, resp)
    findings += check_hsts(resp)
    findings += check_security_headers(resp)
    findings += check_cors(url, resp)
    findings += check_cookies(resp)
    findings += check_open_redirect(url, resp)
    findings += check_http_methods(url, resp)
    findings += check_xss_reflection(url)
    findings += check_sql_injection(url)
    findings += check_directory_listing(url)
    findings += check_sensitive_files(url)
    findings += check_mixed_content(url, resp)
    findings += check_forms_csrf(resp)
    findings += check_ssl_certificate(parsed)

    return findings


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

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
    vulnerabilities = run_scan(url)

    scan_store[scan_id] = {
        "scan_id": scan_id,
        "url": url,
        "status": "complete",
        "scanned_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "vulnerabilities": vulnerabilities,
    }
    scan_store["latest"] = scan_id

    return jsonify({
        "message": "Scan complete",
        "scan_id": scan_id,
        "vulnerability_count": len(vulnerabilities),
    }), 200


@app.route("/results", methods=["GET"])
def results():
    scan_id = request.args.get("scan_id") or scan_store.get("latest")
    if not scan_id or scan_id not in scan_store:
        return jsonify({"error": "No scan results available"}), 404

    record = scan_store[scan_id]
    vulns = record["vulnerabilities"]
    high   = sum(1 for v in vulns if v["risk"] == "high")
    medium = sum(1 for v in vulns if v["risk"] == "medium")
    low    = sum(1 for v in vulns if v["risk"] in ("low", "info"))
    score  = max(0, round(100 - high * 15 - medium * 7 - low * 2))

    return jsonify({
        "scan_id": scan_id,
        "url": record["url"],
        "scanned_at": record["scanned_at"],
        "security_score": score,
        "summary": {"high": high, "medium": medium, "low": low, "total": len(vulns)},
        "vulnerabilities": vulns,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
