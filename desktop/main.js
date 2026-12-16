// Mountain Mogul for Windows (test build). Opens the same index.html as mtmogul.com in its own window.
// The game is served from app://mtmogul/ (a fixed origin, so saves stay put when the folder moves or a new build
// replaces it), plays offline (every web request is blocked), and opens links in the player's own browser.
const { app, BrowserWindow, protocol, session, shell, net, ipcMain, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const HOST = 'mtmogul', ORIGIN = `app://${HOST}`, SITE = 'https://mtmogul.com';
const GAME = path.join(__dirname, 'game');
const GAME_URL = pathToFileURL(GAME + path.sep).href;
const BUILD = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'build.json'), 'utf8')); } catch (e) { return {}; } })();

// Saves live in %APPDATA%\Mountain Mogul, never in the install folder. MM_PROFILE_DIR is for the smoke test's clean profile.
app.setPath('userData', process.env.MM_PROFILE_DIR || path.join(app.getPath('appData'), 'Mountain Mogul'));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
// One window at a time: two would write the same saves.
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
const log = (...a) => { if (process.env.MM_LOG) console.log('[desktop]', ...a); };

// Window size and full screen, kept between runs.
const winFile = () => path.join(app.getPath('userData'), 'window.json');
const readWin = () => { try { return JSON.parse(fs.readFileSync(winFile(), 'utf8')); } catch (e) { return {}; } };
const keepWin = () => { if (!win) return; try { fs.writeFileSync(winFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized(), full: win.isFullScreen() })); } catch (e) { /* not worth stopping a quit */ } };

// Files from the game folder only; anything outside it, or missing, is a 404.
function serve(req) {
  const u = new URL(req.url);
  if (u.host !== HOST) return new Response('', { status: 404 });
  let p = decodeURIComponent(u.pathname);
  if (p === '/' || p === '') p = '/index.html';
  const file = path.normalize(path.join(GAME, p));
  if (!file.startsWith(GAME + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

// A link to another page of the site (the guide, privacy, updates) opens on mtmogul.com in the player's browser.
function openOutside(url) {
  let u;
  try { u = new URL(url); } catch (e) { return; }
  if (u.protocol === 'app:') u = new URL(u.pathname.replace(/^\/index\.html$/, '/') + u.search + u.hash, SITE);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return;
  log('external', u.toString());
  if (!process.env.MM_NO_EXTERNAL) shell.openExternal(u.toString()); // the smoke test only notes them
}
// (Node gives app: addresses no origin, so compare scheme and host.)
const isGamePage = (url) => { try { const u = new URL(url); return u.protocol === 'app:' && u.host === HOST && (u.pathname === '/' || u.pathname === '/index.html'); } catch (e) { return false; } };

function createWindow() {
  const was = readWin();
  win = new BrowserWindow({
    title: 'Mountain Mogul', icon: path.join(__dirname, 'icon.ico'),
    width: was.width || 1280, height: was.height || 800, x: was.x, y: was.y, minWidth: 800, minHeight: 560,
    backgroundColor: '#dfe9f3', show: false, autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false,
      devTools: !!process.env.MM_DEVTOOLS,
      additionalArguments: [`--mm-version=${BUILD.version || ''}`, `--mm-commit=${BUILD.commit || ''}`],
    },
  });
  if (was.max) win.maximize();
  if (was.full) win.setFullScreen(true);
  win.once('ready-to-show', () => win.show());
  win.on('close', keepWin);
  win.on('closed', () => { win = null; });

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!isGamePage(url)) { e.preventDefault(); openOutside(url); } });
  wc.on('will-redirect', (e, url) => { if (!isGamePage(url)) e.preventDefault(); });
  // F11 and Alt+Enter: the game's own full screen, so its menu says "Exit full screen" when it should.
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { e.preventDefault(); wc.executeJavaScript('toggleFullscreen()', true).catch(() => {}); }
  });
  wc.on('render-process-gone', (e, d) => log('renderer gone', d.reason));
  win.loadURL(`${ORIGIN}/index.html`);
}

// No spellchecker: on Linux it downloads dictionaries from Google as the window opens.
app.on('session-created', (ses) => { ses.setSpellCheckerEnabled(false); ses.setSpellCheckerDictionaryDownloadURL(`${ORIGIN}/no-dictionaries/`); });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const ses = session.defaultSession;
  protocol.handle('app', serve);
  // Offline: nothing leaves the computer. The game's own files and in-memory data (photos, resort files) only.
  ses.webRequest.onBeforeRequest((d, cb) => {
    const ok = /^(app|data|blob|devtools|chrome-extension):/.test(d.url) || d.url.startsWith(GAME_URL); // file: only for serve() reading the game folder
    if (!ok) log('blocked', d.url);
    cb({ cancel: !ok });
  });
  // Full screen is the one thing the page may ask for.
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'fullscreen'));
  ses.setPermissionCheckHandler((wc, perm) => perm === 'fullscreen');
  // Saving a resort file asks where to put it, as a browser would. The smoke test saves into a folder of its own.
  ses.on('will-download', (e, item) => {
    if (process.env.MM_DOWNLOADS) item.setSavePath(path.join(process.env.MM_DOWNLOADS, item.getFilename()));
  });
  ipcMain.on('mm-quit', () => { keepWin(); app.quit(); });
  createWindow();
});
