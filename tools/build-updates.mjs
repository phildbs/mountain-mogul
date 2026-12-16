// Builds updates.html (every update, newest first, as plain HTML search engines can read) from CHANGES in index.html,
// and keeps the page's <lastmod> in sitemap.xml current. Run it after adding a CHANGES entry:
//   node tools/build-updates.mjs
// Scenario 321 fails when updates.html or sitemap.xml is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 'Dec 15, 2026' → { y: 2026, m: 11, d: 15, iso: '2026-12-15' }
const day = (s) => { const [, mon, d, y] = s.match(/^(\w{3}) (\d{1,2}), (\d{4})$/), m = MONTHS.indexOf(mon);
  return { y: +y, m, d: +d, iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` }; };

// The player-facing changelog, less King of the Mountain's match-only changes (the mode ended), as in the game.
export function changes(indexHtml) {
  const i = indexHtml.indexOf('const CHANGES = ['), j = indexHtml.indexOf('\n];', i);
  return (0, eval)(indexHtml.slice(i + 'const CHANGES = '.length, j + 2)).filter((c) => !c.kotm);
}

export function buildPage(indexHtml) {
  const C = changes(indexHtml), latest = C[0], months = [];
  for (const c of C) { const t = day(c.date), key = `${t.y}-${String(t.m + 1).padStart(2, '0')}`;
    if (!months.length || months.at(-1).key !== key) months.push({ key, name: `${LONG[t.m]} ${t.y}`, short: `${MONTHS[t.m]} ${t.y}`, list: [] });
    months.at(-1).list.push(c); }
  const big = C.filter((c) => !c.small).length;
  const release = (c) => `    <article id="v${esc(c.v)}"${c.small ? ' class="fix"' : ''}>
      <h3>${esc(c.title)}</h3>
      <p class="meta"><time datetime="${day(c.date).iso}">${esc(c.date)}</time> · Version ${esc(c.v)}${c.small ? ' · Fixes' : ''}</p>
${c.sum ? `      <p class="sum">${esc(c.sum)}</p>\n` : ''}      <ul>
${c.items.map((x) => `        <li>${esc(x)}</li>`).join('\n')}
      </ul>
    </article>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- Made by tools/build-updates.mjs from CHANGES in index.html: edit those, not this page. -->
<title>Mountain Mogul Updates: Every New Feature and Fix</title>
<meta name="description" content="Every update to Mountain Mogul, the free ski resort tycoon game, newest first: new lifts, trails, buildings, events, summer and fixes. Latest: ${esc(latest.title)} (${esc(latest.date)}).">
<link rel="canonical" href="https://mtmogul.com/updates.html">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Mountain Mogul">
<meta property="og:title" content="Mountain Mogul updates">
<meta property="og:description" content="Every new feature and fix in the free ski resort tycoon game, newest first.">
<meta property="og:url" content="https://mtmogul.com/updates.html">
<meta property="og:image" content="https://mtmogul.com/og-image.jpg?v=4">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://mtmogul.com/og-image.jpg?v=4">
<link rel="icon" type="image/png" sizes="192x192" href="vendor/icon-192-v2.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Figtree:wght@400;500;600;700&display=swap">
<style>
:root {
  --ink: #14243a; --ink-2: #51627a; --muted: #7a8aa0; --line: rgba(20, 36, 58, 0.12);
  --card: rgba(255, 255, 255, 0.88); --accent: #df562c; --accent-soft: #fbe3da;
  --display: 'Big Shoulders Display', 'Arial Narrow', sans-serif; --ui: 'Figtree', system-ui, -apple-system, 'Segoe UI', sans-serif;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 64px; }
body { margin: 0; background: linear-gradient(180deg, #bfd3ea 0%, #e8eef6 30%, #eef2f7 100%) fixed; color: var(--ink); font-family: var(--ui); font-size: 15.5px; line-height: 1.55; -webkit-font-smoothing: antialiased; }
main { max-width: 820px; margin: 0 auto; padding: 22px 16px 60px; }
header { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
header svg { width: 44px; height: 44px; border-radius: 10px; flex: none; }
h1 { font-family: var(--display); font-weight: 800; font-size: clamp(30px, 6vw, 44px); letter-spacing: 0.02em; text-transform: uppercase; margin: 0; line-height: 1; }
.lede { color: var(--ink-2); margin: 10px 0 16px; font-size: 16px; }
.lede a { color: var(--ink); }
.play { margin-left: auto; flex: none; background: var(--accent); color: #fff; font: 700 14px var(--ui); text-decoration: none; padding: 10px 16px; border-radius: 10px; box-shadow: 0 4px 12px rgba(223, 86, 44, 0.3); }
nav.toc { position: sticky; top: 0; z-index: 2; display: flex; gap: 6px; overflow-x: auto; padding: 10px 16px; margin: 0 -16px 8px; background: rgba(238, 242, 247, 0.92); backdrop-filter: blur(6px); scrollbar-width: none; }
nav.toc::-webkit-scrollbar { display: none; }
nav.toc a { flex: none; font: 600 13px var(--ui); color: var(--ink); text-decoration: none; border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 6px 12px; }
nav.toc a:hover { border-color: var(--accent); color: var(--accent); }
section { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px 8px; margin: 14px 0; box-shadow: 0 6px 18px rgba(20, 36, 58, 0.06); }
h2 { font-family: var(--display); font-weight: 800; font-size: 26px; letter-spacing: 0.02em; text-transform: uppercase; margin: 0 0 6px; line-height: 1.1; }
article { border-top: 1px solid var(--line); padding: 12px 0 4px; }
article:first-of-type { border-top: 0; padding-top: 4px; }
h3 { font-size: 17px; margin: 0; line-height: 1.3; }
article.fix h3 { font-size: 15.5px; }
.meta { color: var(--muted); font-size: 13px; margin: 2px 0 6px; }
.sum { margin: 6px 0; background: var(--accent-soft); border-radius: 10px; padding: 8px 12px; font-size: 15px; }
ul { margin: 6px 0 10px; padding-left: 20px; }
li { margin: 4px 0; }
footer { text-align: center; color: var(--muted); font-size: 13px; margin-top: 24px; }
footer a { color: var(--ink-2); }
@media (max-width: 560px) { section { padding: 16px 15px 6px; } .play { padding: 9px 12px; } }
</style>
</head>
<body>
<main>
  <header>
    <svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" fill="#14243a"/><path fill="#e8f0f8" d="M215 122 L39.5 409 L418.5 409 Z M368 204 L198.5 409 L482.3 409 Z"/><path fill="#fff" d="M215 122 L167.3 200 L196 184 L226 209 L258.2 183 Z"/><rect y="409" width="512" height="103" fill="#c9472a"/><path stroke="#c9472a" stroke-width="9" d="M147.2 420 L264 274"/></svg>
    <h1>Updates</h1>
    <a class="play" href="./">Play ›</a>
  </header>
  <p class="lede">Every update to Mountain Mogul, the free ski resort tycoon game you play in your browser, newest first: ${C.length} so far, ${big} of them with new features. New to the game? Start with the <a href="guide.html">player’s guide</a>.</p>
  <nav class="toc" aria-label="Months">
    ${months.map((m) => `<a href="#${m.key}">${m.short}</a>`).join('')}
  </nav>
${months.map((m) => `
  <section id="${m.key}">
    <h2>${m.name}</h2>
${m.list.map(release).join('\n')}
  </section>`).join('\n')}

  <footer>Mountain Mogul is free to play in your browser. <a href="./">Play now</a> · <a href="guide.html">Player’s guide</a> · <a href="https://mossquake.itch.io/mountain-mogul">itch.io</a> · <a href="./?forum=blog">Dev blog</a><br>A <a href="https://mossquake.com">MossQuake</a> game.</footer>
</main>
</body>
</html>
`;
}

// sitemap.xml with updates.html's <lastmod> set to the newest release's date.
export function buildSitemap(indexHtml, sitemap) {
  const line = `  <url><loc>https://mtmogul.com/updates.html</loc><lastmod>${day(changes(indexHtml)[0].date).iso}</lastmod><changefreq>weekly</changefreq><priority>0.5</priority></url>`;
  return /<loc>https:\/\/mtmogul\.com\/updates\.html<\/loc>/.test(sitemap) ? sitemap.replace(/^.*<loc>https:\/\/mtmogul\.com\/updates\.html<\/loc>.*$/m, line) : sitemap.replace('</urlset>', `${line}\n</urlset>`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  writeFileSync(join(ROOT, 'updates.html'), buildPage(html));
  writeFileSync(join(ROOT, 'sitemap.xml'), buildSitemap(html, readFileSync(join(ROOT, 'sitemap.xml'), 'utf8')));
  console.log(`updates.html: ${changes(html).length} updates, latest ${changes(html)[0].v}`);
}
