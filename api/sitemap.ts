// Vercel serverless function: GET /sitemap.xml (rewritten in vercel.json).
// Uses only the public publishable key; sitemap_entries() returns active, public data.

const STATIC_PATHS = ['/', '/search', '/categories', '/stores', '/page/about', '/page/how-it-works', '/page/safety', '/page/terms', '/page/privacy', '/page/contact'];

interface Entry { kind: 'ad' | 'store' | 'category'; ref: string; title: string; updated_at: string }

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] as string);

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function pathFor(e: Entry): string {
  if (e.kind === 'ad') {
    const slug = slugify(e.title);
    return `/ad/${e.ref}${slug ? `/${encodeURIComponent(slug)}` : ''}`;
  }
  if (e.kind === 'store') return `/store/${e.ref}`;
  return `/category/${e.ref}`;
}

export async function GET(): Promise<Response> {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const supabaseUrl = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const site = (env.SITE_URL ?? env.VITE_SITE_URL ?? 'https://mobelea.com').replace(/\/$/, '');

  let entries: Entry[] = [];
  if (supabaseUrl && key) {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/sitemap_entries`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (res.ok) entries = (await res.json()) as Entry[];
  }

  const urls = [
    ...STATIC_PATHS.map((p) => `<url><loc>${escapeXml(site + p)}</loc><changefreq>daily</changefreq></url>`),
    ...entries.map((e) => `<url><loc>${escapeXml(site + pathFor(e))}</loc><lastmod>${new Date(e.updated_at).toISOString()}</lastmod></url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
