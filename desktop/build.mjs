// Builds the desktop app: copies a fixed list of game files from the checkout into build/stage, then packages it
// with Electron into build/out/Mountain Mogul. Usage: node build.mjs [--platform win32|linux] [--arch x64]
// The game file is the website's index.html with three changes made here (never in the repo): fonts from the
// app instead of Google, and no Supabase or web-app manifest tags. Each change must match exactly once, or the build stops.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { packager } from '@electron/packager';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const platform = arg('platform', process.platform), arch = arg('arch', 'x64');
const STAGE = join(HERE, 'build', 'stage'), OUT = join(HERE, 'build', 'out'), GAME = join(STAGE, 'game');

let html = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n'); // Windows checkouts have CRLF line ends
const version = (html.match(/\{ v: '(\d+\.\d+\.\d+)'/) || [])[1];
if (!version) throw new Error('no version in CHANGES');
const commit = process.env.GITHUB_SHA || execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();

const swap = (re, to, what) => {
  const n = (html.match(new RegExp(re.source, 'g')) || []).length;
  if (n !== 1) throw new Error(`index.html changed shape (${what}: ${n} matches); update desktop/build.mjs`);
  html = html.replace(re, to);
};
swap(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n/, '', 'fonts preconnect');
swap(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com"[^>]*>\n/, '', 'fonts.gstatic preconnect');
swap(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/, '<link rel="stylesheet" href="fonts/fonts.css">', 'Google Fonts');
swap(/<script src="vendor\/supabase\.js"><\/script>\n?/, '', 'Supabase');
swap(/<link rel="manifest" href="manifest\.webmanifest">\n?/, '', 'manifest');
// Nothing else may load from the web (links the player clicks open in their browser, which is fine).
const outside = html.match(/<(script|link)\b[^>]*(src|href)="https?:[^"]*"[^>]*>/g) || [];
const allowed = (t) => /rel="(canonical|alternate)"/.test(t);
if (outside.some((t) => !allowed(t))) throw new Error('web files still loaded: ' + outside.filter((t) => !allowed(t)).join(' '));

rmSync(join(HERE, 'build'), { recursive: true, force: true });
mkdirSync(join(GAME, 'vendor'), { recursive: true });
writeFileSync(join(GAME, 'index.html'), html);
for (const f of ['three.min.js', 'icon-192-v2.png', 'icon-512-v2.png', 'apple-touch-icon-v2.png']) cpSync(join(ROOT, 'vendor', f), join(GAME, 'vendor', f));
for (const dir of ['img', 'music']) {
  mkdirSync(join(GAME, dir));
  for (const f of readdirSync(join(ROOT, dir)).filter((f) => /\.(jpg|png|mp3)$/.test(f))) cpSync(join(ROOT, dir, f), join(GAME, dir, f));
}
cpSync(join(HERE, 'fonts'), join(GAME, 'fonts'), { recursive: true });
for (const f of ['main.js', 'preload.js', 'icon.ico']) cpSync(join(HERE, f), join(STAGE, f));
writeFileSync(join(STAGE, 'build.json'), JSON.stringify({ version, commit, built: new Date().toISOString() }, null, 1));
writeFileSync(join(STAGE, 'package.json'), JSON.stringify({ name: 'mountain-mogul', productName: 'Mountain Mogul', version, main: 'main.js', description: 'Mountain Mogul', author: 'MossQuake' }, null, 1));

const electronVersion = JSON.parse(readFileSync(join(HERE, 'node_modules', 'electron', 'package.json'), 'utf8')).version;
const [dir] = await packager({
  dir: STAGE, out: OUT, platform, arch, electronVersion, overwrite: true, asar: true, prune: false,
  name: 'Mountain Mogul', executableName: 'Mountain Mogul', appVersion: version, buildVersion: version,
  icon: join(HERE, 'icon.ico'), appCopyright: 'MossQuake',
  win32metadata: { CompanyName: 'MossQuake', ProductName: 'Mountain Mogul', FileDescription: 'Mountain Mogul', InternalName: 'Mountain Mogul' },
});
const app = join(OUT, 'Mountain Mogul');
renameSync(dir, app);
writeFileSync(join(HERE, 'build', 'build.json'), JSON.stringify({ version, commit, platform, arch, electronVersion, app }, null, 1));
console.log(`Built Mountain Mogul ${version} (${commit.slice(0, 7)}) for ${platform}-${arch} with Electron ${electronVersion}: ${app}`);
