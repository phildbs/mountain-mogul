// updates.html: every update as a plain page search engines can read, built from CHANGES by tools/build-updates.mjs
// (Dec 16). Fails when a release was added without running `node tools/build-updates.mjs`, which also keeps the
// page's <lastmod> in sitemap.xml current.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openGame, eq, assert } from '../harness.mjs';
import { buildPage, buildSitemap, changes } from '../../tools/build-updates.mjs';
export default async function ({ browser, url }) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), read = (f) => readFileSync(join(root, f), 'utf8');
  const html = read('index.html'), page = read('updates.html'), C = changes(html);
  assert(page === buildPage(html), 'updates.html matches CHANGES: run `node tools/build-updates.mjs` after adding a release');
  eq(read('sitemap.xml'), buildSitemap(html, read('sitemap.xml')), 'sitemap.xml has the updates page with the newest release date: run `node tools/build-updates.mjs`');
  eq((page.match(/<article /g) || []).length, C.length, 'one entry a release');
  assert(page.includes(`id="v${C[0].v}"`) && C.every((c) => !c.kotm), 'newest first, King of the Mountain-only changes left out');
  assert(!/<script/i.test(page), 'plain HTML, nothing to run');
  // The title screen links to it (4.64.2), beside the privacy policy, with a finger-sized target.
  const g = await openGame(browser, url, { width: 390, height: 844 });
  const a = await g.ev(`(() => { const a = $('titleUpdates'), r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), foot: !!a.closest('.tfoot'), h: r.height, seen: a.checkVisibility() }; })()`);
  eq([a.href, a.foot, a.seen], ['updates.html', true, true], 'an Updates link in the title footer');
  assert(a.h >= 44, `easy to tap (${a.h}px)`);
  await g.page.close();
  return `${C.length} updates, latest ${C[0].v}`;
}
