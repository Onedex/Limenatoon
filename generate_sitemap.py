import os
from datetime import datetime, timezone
import requests
from dotenv import load_dotenv

load_dotenv()
load_dotenv(".env.local")
load_dotenv(os.path.expanduser("~/limenatoon_auto/.env"))

SUPABASE_URL = (os.getenv("VITE_SUPABASE_URL") or os.getenv("SUPABASE_URL") or "").rstrip("/")
SUPABASE_KEY = os.getenv("VITE_SUPABASE_ANON_KEY") or os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY")
SITE_URL = "https://limenatoon.web.id"
OUTPUT_PATH = "public/sitemap.xml"

def fetch_novels():
    endpoint = f"{SUPABASE_URL}/rest/v1/novels"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
    }
    params = {"select": "*"}
    res = requests.get(endpoint, headers=headers, params=params, timeout=30)
    if not res.ok:
        print("DETAIL ERROR:", res.text)
        res.raise_for_status()
    data = res.json()
    # Filter status UP di Python agar aman jika nama/nilai kolom beda
    return [n for n in data if str(n.get("status", "")).upper() == "UP"] or data

def generate_sitemap(novels):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    urls = [
        f"""  <url>
    <loc>{SITE_URL}/</loc>
    <lastmod>{today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>"""
    ]

    for novel in novels:
        novel_id = novel.get("id")
        if not novel_id:
            continue

        updated_at = novel.get("updated_at") or novel.get("created_at") or today
        lastmod = str(updated_at)[:10]

        urls.append(
            f"""  <url>
    <loc>{SITE_URL}/novel/{novel_id}</loc>
    <lastmod>{lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>"""
        )

    xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    xml += "\n".join(urls)
    xml += "\n</urlset>\n"

    os.makedirs(os.path.dirname(OUTPUT_PATH) or ".", exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.write(xml)

    print(f"Sitemap berhasil dibuat: {OUTPUT_PATH} ({len(urls)} URL)")

if __name__ == "__main__":
    novels = fetch_novels()
    generate_sitemap(novels)
