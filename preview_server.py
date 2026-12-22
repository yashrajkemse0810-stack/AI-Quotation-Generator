#!/usr/bin/env python3
"""
QuoteFlow AI — Zero-Dependency Local Preview Server
Renders Django 5 template-compatible HTML ({% extends %}, {% block %},
{% include %}, {% load static %}, {% static %}) and serves /static/ files
so the frontend runs locally without requiring Django installation.

Run:
    python3 preview_server.py
Open:
    http://127.0.0.1:8000/
"""

from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
import mimetypes
import re
import sys

BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

ROUTES = {
    "/home/": "public/home.html",
    "/about/": "public/about.html",
    "/contact/": "public/contact.html",
    "/login/": "login.html",
    "/register/": "register.html",
    "/": "dashboard.html",
    "/dashboard/": "dashboard.html",
    "/quotations/": "quotations/quotation_list.html",
    "/quotations/create/": "quotations/quotation_form.html",
    "/quotations/templates/": "quotations/template_selection.html",
    "/quotations/branding/": "quotations/upload_branding.html",
    "/quotations/preview/": "quotations/quotation_preview.html",
    "/quotations/edit/": "quotations/quotation_edit.html",
    "/clients/": "clients.html",
    "/company-profile/": "company_profile.html",
    "/settings/": "settings.html",
}

RE_EXTENDS = re.compile(r'{%\s*extends\s+["\']([^"\']+)["\']\s*%}')
RE_BLOCK = re.compile(r'{%\s*block\s+(\w+)\s*%}(.*?){%\s*endblock\s*%}', re.DOTALL)
RE_INCLUDE = re.compile(r'{%\s*include\s+["\']([^"\']+)["\']\s*%}')
RE_LOAD = re.compile(r'{%\s*load\s+[^%]+%}')
RE_STATIC = re.compile(r'{%\s*static\s+["\']([^"\']+)["\']\s*%}')


def resolve_includes(html: str, depth: int = 0) -> str:
    if depth > 6:
        return html

    def repl(match: re.Match) -> str:
        rel = match.group(1)
        path = TEMPLATES_DIR / rel
        if not path.is_file():
            return f"<!-- Missing include: {rel} -->"
        return resolve_includes(path.read_text(encoding="utf-8"), depth + 1)

    return RE_INCLUDE.sub(repl, html)


def render_django_template(template_rel: str, request_path: str = "/", host: str = "127.0.0.1:8000") -> str:
    tpl_path = TEMPLATES_DIR / template_rel
    if not tpl_path.is_file():
        raise FileNotFoundError(f"Template not found: {template_rel}")

    child_src = tpl_path.read_text(encoding="utf-8")
    extends_match = RE_EXTENDS.search(child_src)

    if extends_match:
        parent_rel = extends_match.group(1)
        parent_src = (TEMPLATES_DIR / parent_rel).read_text(encoding="utf-8")
        # Resolve includes in parent first so blocks inside includes (e.g. navbar_title) are captured
        parent_src = resolve_includes(parent_src)
        child_src = resolve_includes(child_src)

        child_blocks = {
            m.group(1): m.group(2)
            for m in RE_BLOCK.finditer(child_src)
        }

        def replace_block(m: re.Match) -> str:
            name = m.group(1)
            default = m.group(2)
            return child_blocks.get(name, default)

        rendered = RE_BLOCK.sub(replace_block, parent_src)
    else:
        rendered = resolve_includes(child_src)
        rendered = RE_BLOCK.sub(lambda m: m.group(2), rendered)

    # Strip {% load static %} and rewrite {% static 'path' %}
    rendered = RE_LOAD.sub("", rendered)
    rendered = RE_STATIC.sub(lambda m: f"/static/{m.group(1).lstrip('/')}", rendered)
    rendered = rendered.replace("{{ request.scheme }}", "http")
    rendered = rendered.replace("{{ request.get_host }}", host)
    rendered = rendered.replace("{{ request.path }}", request_path)
    return rendered


class QuoteFlowHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        req_path = parsed.path

        # Serve static assets
        if req_path.startswith("/static/"):
            rel = req_path[len("/static/"):]
            file_path = (STATIC_DIR / rel).resolve()
            if str(file_path).startswith(str(STATIC_DIR.resolve())) and file_path.is_file():
                mime, _ = mimetypes.guess_type(str(file_path))
                self.send_response(200)
                self.send_header("Content-Type", mime or "application/octet-stream")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(file_path.read_bytes())
                return
            self.send_error(404, f"Static file not found: {req_path}")
            return

        # Redirect missing trailing slash on known routes
        if not req_path.endswith("/") and (req_path + "/") in ROUTES:
            location = req_path + "/"
            if parsed.query:
                location += "?" + parsed.query
            self.send_response(302)
            self.send_header("Location", location)
            self.end_headers()
            return

        if req_path in ROUTES:
            try:
                html = render_django_template(ROUTES[req_path], req_path, self.headers.get("Host", "127.0.0.1:8000")).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(html)
                return
            except Exception as exc:
                self.send_error(500, f"Template render error: {exc}")
                return

        if req_path == "/robots.txt":
            host = self.headers.get("Host", "127.0.0.1:8000")
            body = ("User-agent: *\nAllow: /home/\nAllow: /about/\nAllow: /contact/\n"
                    "Disallow: /login/\nDisallow: /register/\nDisallow: /dashboard/\n"
                    "Disallow: /quotations/\nDisallow: /clients/\nDisallow: /settings/\n"
                    f"Sitemap: http://{host}/sitemap.xml\n").encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(body)
            return

        if req_path == "/sitemap.xml":
            urls = ["/home/", "/about/", "/contact/"]
            host = self.headers.get("Host", "127.0.0.1:8000")
            entries = "".join(f"<url><loc>http://{host}{url}</loc></url>" for url in urls)
            body = ("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                    "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">" + entries + "</urlset>").encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/xml; charset=utf-8")
            self.end_headers()
            self.wfile.write(body)
            return

        if req_path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return

        self.send_error(404, f"Route not found: {req_path}")

    def log_message(self, fmt, *args):
        sys.stdout.write(f"[QuoteFlow] {self.address_string()} - {fmt % args}\n")


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = HTTPServer(("127.0.0.1", port), QuoteFlowHandler)
    print(f"\n  QuoteFlow AI Preview Server running at: http://127.0.0.1:{port}/")
    print("  Press Ctrl+C to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()


if __name__ == "__main__":
    main()
