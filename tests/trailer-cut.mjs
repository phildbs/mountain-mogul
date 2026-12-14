// Joins the frames from capture-trailer.mjs into the trailer and the reel, each with captions and clean (no text).
//   node tests/trailer-cut.mjs <out dir of capture-trailer.mjs>
// Writes <out>/video/trailer.mp4, trailer-clean.mp4, reel.mp4, reel-clean.mp4 (silent, H.264, 30 fps) and
// timings.md: where each shot and caption falls, for adding music and sound later.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const OUT = process.argv[2], VID = `${OUT}/video`, TMP = `${OUT}/video/parts`;
mkdirSync(TMP, { recursive: true });
const FPS = 30;

// Each cut: shot (frames folder), from/to (seconds of the shot to use), speed, caption, fade = dissolve into the next.
// The player resorts after the building shots carry their name in a corner (from the shot's meta.json); notag leaves it off.
const TRAILER = [
  { shot: 'empty', text: 'Every mountain starts empty', fade: 0.25, notag: true },
  { shot: 'draw', text: 'Draw your trails', fade: 0.25, notag: true },
  { shot: 'lift', text: 'Raise the lifts', fade: 0.25, notag: true },
  { shot: 'grow', text: 'Build your dream resort', fade: 0.6 },
  { shot: 'ov1', text: 'Every resort here was built by a player', fade: 0.3, to: 2.4 },
  { shot: 'ov2', fade: 0.3, to: 2.4 },
  { shot: 'ov3', fade: 0.3, to: 2.4 },
  { shot: 'ov4', fade: 0.5, to: 2.4 },
  { shot: 'crowd1', text: 'Fill it with skiers', fade: 0.25 },
  { shot: 'village', fade: 0.25 },
  { shot: 'crowd2', fade: 0.25 },
  { shot: 'tram', text: 'Run the whole mountain', fade: 0.25 },
  { shot: 'summit', fade: 0.25 },
  { shot: 'crowd3', fade: 0.6 },
  { shot: 'summer', text: 'And summer too', fade: 0.6 },
  { shot: 'dusk', fade: 0.6 },
  { shot: 'fireworks', text: 'Light it up after dark', fade: 0.8 },
  { shot: 'finale', end: 2.2, notag: true },
];
const REEL = [
  { shot: 'grow', speed: 2, text: 'Build a ski resort from nothing', textAt: 0, fade: 0.25 },
  { shot: 'draw', from: 1.2, text: 'Draw the trails', fade: 0.25, notag: true },
  { shot: 'lift', from: 0.8, text: 'Raise the lifts', fade: 0.25, notag: true },
  { shot: 'ov1', to: 1.6, text: 'Built by players', fade: 0.2 },
  { shot: 'ov2', to: 1.4, fade: 0.2 },
  { shot: 'ov3', to: 1.4, fade: 0.3 },
  { shot: 'crowd1', to: 2.4, text: 'Fill it with skiers', fade: 0.2 },
  { shot: 'village', to: 2, fade: 0.2 },
  { shot: 'tram', to: 2.4, fade: 0.2 },
  { shot: 'crowd2', to: 2, fade: 0.4 },
  { shot: 'summer', to: 2.6, text: 'Summer too', fade: 0.4 },
  { shot: 'dusk', speed: 2.4, fade: 0.5 },
  { shot: 'fireworks', from: 1, text: 'Light it up', fade: 0.6 },
  { shot: 'finale', from: 1.5, end: 1.6, notag: true },
];

// ---------- Text cards, drawn in the game's fonts ----------
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800;900&family=Figtree:wght@600;700&display=block');
  html, body { margin: 0; background: transparent; }
  .stage { position: relative; overflow: hidden; }
  .cap { position: absolute; display: inline-flex; align-items: center; gap: 0.5em; padding: 0.32em 0.62em 0.3em; border-radius: 0.28em;
    background: rgba(247, 250, 254, 0.9); box-shadow: 0 0.12em 0.6em rgba(20, 36, 58, 0.25);
    font: 800 1em 'Big Shoulders Display', sans-serif; text-transform: uppercase; letter-spacing: 0.01em; color: #14243a; line-height: 1; }
  .cap::before { content: ''; width: 0.14em; align-self: stretch; background: #df562c; border-radius: 0.1em; }
  .name { position: absolute; padding: 0.38em 0.7em 0.36em; border-radius: 0.4em; background: rgba(247, 250, 254, 0.82);
    font: 700 1em Figtree, sans-serif; color: #14243a; line-height: 1; box-shadow: 0 0.1em 0.5em rgba(20, 36, 58, 0.2); }
  .name small { display: block; font-weight: 600; font-size: 0.62em; color: #51627a; margin-bottom: 0.28em; letter-spacing: 0.04em; text-transform: uppercase; }
  .end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .end .panel { padding: 0.6em 1.1em 0.7em; border-radius: 0.35em; background: rgba(247, 250, 254, 0.88); box-shadow: 0 0.2em 1.2em rgba(20, 36, 58, 0.25); }
  .wordmark { font: 900 1em 'Big Shoulders Display', sans-serif; text-transform: uppercase; color: #14243a; line-height: 0.82; margin: 0; }
  .wordmark span { color: #df562c; }
  .tag { font: 700 0.2em Figtree, sans-serif; color: #14243a; margin-top: 0.55em; }
  .url { font: 600 0.15em Figtree, sans-serif; color: #51627a; margin-top: 0.4em; letter-spacing: 0.02em; }`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
async function cards(page, list, [w, h], tall, tag, dir) {
  for (const [i, c] of list.entries()) {
    const names = [], meta = `${dir}/${c.shot}/meta.json`, resort = !c.notag && existsSync(meta) && JSON.parse(readFileSync(meta, 'utf8')).resort;
    c.resort = resort;
    if (resort) names.push(['name', tall
      ? `<div class="name" style="font-size:${w * 0.034}px;right:${w * 0.05}px;bottom:${h * 0.16}px"><small>Player resort</small>${esc(resort)}</div>`
      : `<div class="name" style="font-size:${h * 0.026}px;right:${w * 0.03}px;top:${h * 0.045}px"><small>Player resort</small>${esc(resort)}</div>`]);
    if (c.text) names.push(['cap', tall
      ? `<div class="cap" style="font-size:${w * 0.064}px;left:50%;top:${h * 0.2}px;transform:translateX(-50%);max-width:${w * 0.84}px;width:max-content;line-height:1.08;text-align:left">${esc(c.text)}</div>`
      : `<div class="cap" style="font-size:${h * 0.06}px;left:${w * 0.05}px;bottom:${h * 0.09}px">${esc(c.text)}</div>`]);
    if (c.end != null) names.push(['end', `<div class="end" style="font-size:${tall ? w * 0.17 : h * 0.13}px${tall ? ';padding-bottom:' + h * 0.08 + 'px' : ''}"><div class="panel">
      <h1 class="wordmark">Mountain<br><span>Mogul</span></h1>
      <div class="tag">Build the ski resort of your dreams</div><div class="url">Free in your browser · mtmogul.com</div></div></div>`]);
    for (const [kind, html] of names) {
      await page.setContent(`<style>${CSS}</style><div class="stage" style="width:${w}px;height:${h}px">${html}</div>`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${TMP}/${tag}-${i}-${kind}.png`, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
      c[kind + 'Png'] = `${TMP}/${tag}-${i}-${kind}.png`;
    }
  }
}

// ---------- Video ----------
const ff = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart'];
// One cut as its own clip; with text, the caption fades in and out over it.
function clip(c, dir, tag, i, withText) {
  const n = (p) => `${dir}/${c.shot}/${p}`;
  if (!existsSync(n('00000.jpg'))) throw new Error('no frames for ' + c.shot);
  const sp = c.speed || 1, from = c.from || 0, out = `${TMP}/${tag}-${i}-${withText ? 'txt' : 'clean'}.mp4`;
  let f = `[0:v]trim=start=${from}${c.to ? ':end=' + c.to : ''},setpts=(PTS-STARTPTS)/${sp},fps=${FPS}[v]`;
  const inputs = ['-framerate', String(FPS), '-i', n('%05d.jpg')];
  const len = clipLen(c, dir);
  if (withText && c.capPng) {
    const a = c.textAt ?? 0.35, b = len - (c.fade || 0) - 0.35;
    inputs.push('-loop', '1', '-i', c.capPng);
    f += `;[1:v]format=rgba,fade=in:st=${a}:d=0.3:alpha=1,fade=out:st=${b - 0.3}:d=0.3:alpha=1[t];[v][t]overlay=shortest=1[v]`;
  }
  if (withText && c.namePng) {
    inputs.push('-loop', '1', '-i', c.namePng);
    f += `;[${inputs.filter((x) => x === '-i').length - 1}:v]format=rgba,fade=in:st=0.2:d=0.3:alpha=1,fade=out:st=${Math.max(0.5, len - (c.fade || 0) - 0.3)}:d=0.25:alpha=1[n];[v][n]overlay=shortest=1[v]`;
  }
  if (withText && c.endPng) {
    inputs.push('-loop', '1', '-i', c.endPng);
    f += `;[${inputs.filter((x) => x === '-i').length - 1}:v]format=rgba,fade=in:st=${c.end}:d=0.6:alpha=1[e];[v][e]overlay=shortest=1[v]`;
  }
  ff([...inputs, '-filter_complex', f, '-map', '[v]', '-t', String(len), ...enc, out]);
  return out;
}
const frames = (dir, shot) => { let k = 0; while (existsSync(`${dir}/${shot}/${String(k).padStart(5, '0')}.jpg`)) k++; return k; };
const clipLen = (c, dir) => ((c.to ?? frames(dir, c.shot) / FPS) - (c.from || 0)) / (c.speed || 1);
// Dissolve the clips together; returns the timing sheet rows.
function join(list, clips, dir, out) {
  if (clips.length === 1) { ff(['-i', clips[0], ...enc, out]); return; }
  let f = '', prev = '[0:v]', t = 0;
  const rows = [];
  list.forEach((c, i) => {
    const len = clipLen(c, dir);
    rows.push({ shot: c.shot + (c.resort ? ` (${c.resort})` : ''), start: t, text: c.text || (c.end != null ? 'End card: Mountain Mogul · mtmogul.com' : '') });
    if (i < list.length - 1) {
      t += len - c.fade;
      f += `${prev}[${i + 1}:v]xfade=transition=fade:duration=${c.fade}:offset=${t.toFixed(3)}[x${i}];`;
      prev = `[x${i}]`;
    } else t += len;
  });
  ff([...clips.flatMap((p) => ['-i', p]), '-filter_complex', f.replace(/;$/, ''), '-map', prev, ...enc, out]);
  return { rows, total: t };
}

const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const sheet = ['# Mountain Mogul trailer and reel: timings', '', 'Silent videos at 30 fps. Times are where each shot starts (seconds), for lining up music and sound.', ''];
for (const [name, list, size, tall, dir] of [['trailer', TRAILER, [1920, 1080], false, `${OUT}/wide`], ['reel', REEL, [1080, 1920], true, `${OUT}/tall`]]) {
  if (!existsSync(dir)) { console.log('skip', name, '(no frames in', dir + ')'); continue; }
  if (process.argv[3] && process.argv[3] !== name) continue; // node trailer-cut.mjs <out> reel: just that one
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  await cards(page, list, size, tall, name, dir);
  await page.close();
  let res;
  for (const withText of [true, false]) {
    const clips = list.map((c, i) => clip(c, dir, name, i, withText));
    res = join(list, clips, dir, `${VID}/${name}${withText ? '' : '-clean'}.mp4`);
    console.log('wrote', `${name}${withText ? '' : '-clean'}.mp4`, res.total.toFixed(1) + 's');
  }
  sheet.push(`## ${name === 'trailer' ? 'Trailer (16:9, 1920×1080)' : 'Reel (9:16, 1080×1920)'}: ${res.total.toFixed(1)} s`, '', '| Starts at | Shot | On screen |', '|---|---|---|');
  for (const r of res.rows) sheet.push(`| ${r.start.toFixed(1)} s | ${r.shot} | ${r.text} |`);
  sheet.push('');
}
writeFileSync(`${VID}/timings.md`, sheet.join('\n'));
await browser.close();
