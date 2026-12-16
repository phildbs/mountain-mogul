// Smoke test for the packaged desktop app (after node build.mjs). Drives the real app with real clicks, the way a
// tester would, on a clean profile: start a resort, build a lift, save it to a file, quit, reopen, load resort files
// (the one just saved and one from 4.39), then run a copy of the app from another folder on the same profile.
// Writes build/smoke/report.md, report.json and screenshots. Exits 1 if any check fails.
// SOFT_GL=1 draws with Chromium's software renderer (machines with no graphics card, like this container).
import { _electron } from 'playwright';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = JSON.parse(readFileSync(join(HERE, 'build', 'build.json'), 'utf8'));
const OUT = join(HERE, 'build', 'smoke'), PROFILE = join(OUT, 'profile'), DL = join(OUT, 'downloads');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(DL, { recursive: true });
const exeIn = (dir) => join(dir, BUILD.platform === 'win32' ? 'Mountain Mogul.exe' : 'Mountain Mogul');
const FIXTURE = join(HERE, '..', 'tests', 'fixtures', 'files', 'v4.39-juniper.mogul.json.gz');

const checks = [], notes = [], blocked = new Set(), external = [];
let runs = 0;
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(dir = BUILD.app) {
  const args = [];
  if (BUILD.platform === 'linux') args.push('--no-sandbox');
  if (process.env.SOFT_GL) args.push('--use-gl=swiftshader', '--enable-unsafe-swiftshader');
  args.push(`--log-net-log=${join(OUT, `net-${++runs}.json`)}`); // every request Chromium makes, even outside the page
  const t0 = Date.now();
  const app = await _electron.launch({ executablePath: exeIn(dir), args, env: { ...process.env, MM_PROFILE_DIR: PROFILE, MM_DOWNLOADS: DL, MM_LOG: '1', MM_NO_EXTERNAL: '1' }, timeout: 120000 });
  app.process().stdout.on('data', (d) => { for (const m of String(d).matchAll(/\[desktop\] (blocked|external) (\S+)/g)) (m[1] === 'blocked' ? blocked.add(m[2]) : external.push(m[2])); });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForFunction(() => window.mmDesktop && !document.getElementById('loading') && document.getElementById('startBtn'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return { app, page, errors, ms: Date.now() - t0 };
}
// Every resort saved in this profile: { name, mt, lifts, trails }.
const saves = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('skiTycoon.')).flatMap((k) => {
  try { const v = JSON.parse(localStorage.getItem(k)); return v && v.world && Array.isArray(v.world.lifts) ? [{ name: v.clock && v.clock.resortName, mt: v.mt || 'juniper', lifts: v.world.lifts.length, trails: (v.world.trails || []).length }] : []; } catch (e) { return []; }
}));
const toasts = (page) => page.evaluate(() => document.getElementById('toast')?.textContent || '');
async function quit({ app, page }) {
  const gone = new Promise((r) => app.process().once('exit', r));
  await page.evaluate(() => document.getElementById('mQuit').click()); // the menu's Quit: saves, then closes
  return Promise.race([gone.then(() => true), sleep(20000).then(() => false)]);
}

let A;
try {
  // 1. First start on a clean profile
  A = await open();
  const info = await A.page.evaluate(() => ({ v: window.mmDesktop.version, url: location.href, fonts: document.fonts.check('800 20px "Big Shoulders Display"') && document.fonts.check('500 14px Figtree'), gl: (() => { const c = document.createElement('canvas').getContext('webgl'); const d = c && c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : c ? 'WebGL' : 'none'; })() }));
  check('Opens on a clean profile', info.url === 'app://mtmogul/index.html', `${(A.ms / 1000).toFixed(1)} s to the title screen`);
  check('Game version matches the build', info.v === BUILD.version, info.v);
  check('Fonts come with the app', info.fonts);
  notes.push(`Graphics: ${info.gl}`);
  await A.page.screenshot({ path: join(OUT, '1-title.png') });

  // 2. Start a resort and build a lift with the mouse
  await A.page.click('#startBtn');
  await A.page.waitForFunction(() => document.getElementById('tLift')?.offsetParent, null, { timeout: 30000 });
  await A.page.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) { await A.page.keyboard.press('Escape'); await A.page.waitForTimeout(200); }
  const vp = A.page.viewportSize() || await A.page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  let built = false, tries = 0;
  // Lift lines from the bottom of the view up the slope; the first one the game accepts is built.
  outer: for (const bx of [0.5, 0.42, 0.58, 0.35, 0.65]) for (const [by, ty] of [[0.78, 0.4], [0.72, 0.45], [0.82, 0.3], [0.68, 0.5]]) {
    tries++;
    await A.page.click('#tLift');
    await A.page.waitForTimeout(250);
    await A.page.mouse.click(vp.width * bx, vp.height * by); await A.page.waitForTimeout(250);
    await A.page.mouse.click(vp.width * bx + 4, vp.height * ty); await A.page.waitForTimeout(500);
    const ok = await A.page.evaluate(() => { const b = document.querySelector('[data-action=build]'); return !!(b && b.offsetParent && !b.disabled); });
    if (ok) { await A.page.click('[data-action=build]'); built = true; break outer; }
    await A.page.keyboard.press('Escape'); await A.page.waitForTimeout(200); await A.page.keyboard.press('Escape'); await A.page.waitForTimeout(200);
  }
  await A.page.keyboard.press('Escape');
  let mine = [];
  for (let i = 0; i < 40 && !(mine[0] && mine[0].lifts); i++) { await A.page.waitForTimeout(500); mine = await saves(A.page); }
  check('Builds a lift with the mouse', built && mine.some((s) => s.lifts === 1), `${tries} lift line${tries > 1 ? 's' : ''} tried; saved: ${JSON.stringify(mine)}`);
  await A.page.waitForTimeout(2000);
  await A.page.screenshot({ path: join(OUT, '2-mountain.png') });

  // 3. Save the resort to a file (Menu › Save resort to a file)
  await A.page.evaluate(() => document.getElementById('mFile').click());
  let file = null;
  for (let i = 0; i < 40 && !file; i++) { await sleep(250); file = readdirSync(DL).find((f) => f.endsWith('.mogul.json')); }
  check('Saves the resort to a file', !!file, file || await toasts(A.page));

  // 4. Quit from the menu, reopen: the resort and its lift are still there
  check('Quits from the menu', await quit(A), 'window closed and the app exited');
  check('Remembers the window', existsSync(join(PROFILE, 'window.json')));
  eqErrors('first run', A.errors);
  A = await open();
  const back = await saves(A.page);
  check('Reopens with the resort and its lift', back.length === 1 && back[0].lifts === 1, JSON.stringify(back));
  const label = await A.page.evaluate(() => document.getElementById('startBtn').textContent.trim());
  notes.push(`Title button after reopening: "${label}"`);

  // 5. Load resort files from Your mountains: the one saved above, then one from version 4.39 (another mountain)
  const loadFile = async (name, buffer) => {
    await A.page.click('[data-slot=mine]');
    await A.page.waitForSelector('[data-slot=fileNew]', { timeout: 10000 });
    const [fc] = await Promise.all([A.page.waitForEvent('filechooser'), A.page.click('[data-slot=fileNew]')]);
    await fc.setFiles({ name, mimeType: 'application/json', buffer });
  };
  if (file) {
    await loadFile(file, readFileSync(join(DL, file)));
    await A.page.waitForFunction(() => /loaded from your file/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
    const t = await toasts(A.page);
    await A.page.waitForTimeout(1500);
    const all = await saves(A.page);
    check('Loads the saved file into a new slot', /loaded from your file/.test(t) && all.length === 2 && all.every((s) => s.lifts === 1), `${t.slice(0, 90)} | ${JSON.stringify(all)}`);
    await A.page.keyboard.press('Escape');
  }
  const fix = gunzipSync(readFileSync(FIXTURE)), fsv = JSON.parse(fix).save, want = { name: fsv.clock.resortName, mt: fsv.mt || 'juniper', lifts: fsv.world.lifts.length, trails: fsv.world.trails.length };
  const before = (await saves(A.page)).length;
  await A.page.evaluate(() => { window.__old = true; });
  await loadFile('v4.39-juniper.mogul.json', fix);
  // another mountain: the window reloads onto it, and says so
  const said = await waitAcrossReload(A.page, (n) => !window.__old && !document.getElementById('loading') && new RegExp(`${n} is loaded from your file`).test(document.getElementById('toast')?.textContent || ''), want.name);
  const after = await saves(A.page);
  check('Loads a resort file from version 4.39', said && after.length === before + 1 && after.some((s) => JSON.stringify(s) === JSON.stringify(want)), `${JSON.stringify(want)} expected | ${JSON.stringify(after)}`);
  await A.page.click('#startBtn');
  await A.page.waitForFunction(() => document.getElementById('tLift')?.offsetParent, null, { timeout: 60000 });
  await A.page.waitForTimeout(2500);
  const on = await A.page.evaluate(() => { const sl = JSON.parse(localStorage.getItem('skiTycoon.juniperRidge.v1.slots') || '{}'); return { active: (sl.list || []).find((x) => x.id === sl.active)?.name, shown: document.getElementById('resortName').textContent, sub: document.getElementById('resortSub').textContent }; });
  check('Plays the 4.39 resort on its own mountain', on.active === want.name && on.shown === want.name, JSON.stringify(on));
  await A.page.screenshot({ path: join(OUT, '3-old-resort.png') });
  check('Quits again', await quit(A));
  check('Nothing opened in the browser by itself', !external.length, external.join(', '));
  eqErrors('second run', A.errors);

  // 6. The same build in another folder, on the same profile (as when a new build replaces the old one)
  const second = join(OUT, 'second-install');
  cpSync(BUILD.app, second, { recursive: true, verbatimSymlinks: true });
  A = await open(second);
  const moved = await saves(A.page);
  check('Another install folder keeps the resorts', moved.length === after.length, JSON.stringify(moved));
  // The Player's guide opens on mtmogul.com in the player's own browser, and the game stays put
  await A.page.evaluate(() => [...document.querySelectorAll('a[href="guide.html"]')].find((a) => a.offsetParent).click()); // (Playwright's click would wait for a page change the app stops)
  for (let i = 0; i < 20 && !external.length; i++) await sleep(250);
  check('Links open in the player\'s browser', external.length === 1 && external[0] === 'https://mtmogul.com/guide.html' && await A.page.evaluate(() => location.href) === 'app://mtmogul/index.html', external.join(', ') || 'nothing opened');
  await A.app.close();
  eqErrors('third run', A.errors);
  A = null;
} catch (e) {
  check('Smoke test ran to the end', false, e.message.split('\n')[0]);
  if (A) { await A.page.screenshot({ path: join(OUT, 'failure.png') }).catch(() => {}); await A.app.close().catch(() => {}); }
}
// Wait for fn to be true on the page, through any reloads on the way (each one destroys the page's context).
async function waitAcrossReload(page, fn, arg, ms = 120000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await page.evaluate(fn, arg)) return true; } catch (e) { /* reloading */ } await sleep(300); }
  return false;
}
function eqErrors(when, errs) { check(`No game errors (${when})`, !errs.length, errs.slice(0, 3).join(' / ')); }

// Offline: no request anywhere in the app (page, fonts, Chromium itself) tried to reach the web.
const web = new Set();
for (let i = 1; i <= runs; i++) { try { for (const m of readFileSync(join(OUT, `net-${i}.json`), 'utf8').matchAll(/"url":"(https?:\/\/[^"]+)"/g)) web.add(m[1]); } catch (e) { web.add(`(no network log for run ${i})`); } }
check('Nothing tries to reach the web', !web.size, web.size ? [...web].slice(0, 5).join(', ') : `${runs} runs, network logs checked`);
if (blocked.size) notes.push(`Page requests blocked: ${[...blocked].join(', ')}`);
const failed = checks.filter((c) => !c.ok);
const md = [`# Desktop smoke test: Mountain Mogul ${BUILD.version} (${BUILD.commit.slice(0, 7)}), ${BUILD.platform}-${BUILD.arch}, Electron ${BUILD.electronVersion}`, '',
  failed.length ? `**${failed.length} of ${checks.length} checks failed.**` : `**All ${checks.length} checks passed.**`, '',
  ...checks.map((c) => `- ${c.ok ? '✅' : '❌'} ${c.name}${c.detail ? `: ${c.detail}` : ''}`), '', ...notes.map((n) => `- ${n}`)].join('\n');
writeFileSync(join(OUT, 'report.md'), md + '\n');
writeFileSync(join(OUT, 'report.json'), JSON.stringify({ build: BUILD, checks, notes, blocked: [...blocked] }, null, 1));
console.log('\n' + md);
process.exit(failed.length ? 1 : 0);
