# Mountain Mogul for Windows (test build)

Phase 1 of the Steam plan: a downloadable Windows version made from the same `index.html` as mtmogul.com, to find out
whether it plays well enough to pursue. It is **not** on Steam, not signed, and not for players yet.

## What it is
- Electron 45.7.0 (pinned with `package-lock.json`). The window loads the game from `app://mtmogul/` so saves stay put
  when the folder moves or a new build replaces it. Saves live in `%APPDATA%\Mountain Mogul`, never in the app folder.
- **Offline and guest-only.** The build leaves out Supabase (`vendor/supabase.js` and its tag) and the window blocks every
  web request. `DESKTOP` in `index.html` (set by `preload.js`) skips signing in and the update check, and says the build
  plays offline. Leaderboards, visits and the forum stay on the website.
- Links (the guide, privacy, Buy me a coffee) open on mtmogul.com in the player's own browser.
- Fonts come with the app (`fonts/`, both SIL Open Font License, licences included). Music is Phil's own (Google Flow Music).
- F11 or Alt+Enter: full screen. Menu › Quit saves and closes. The window remembers its size.
- Locked down: no Node in the page, sandboxed, context isolation, only full screen allowed, no other windows.

## Build and test
```
cd desktop && npm ci
node build.mjs                      # this computer's platform; --platform win32 on Windows
SOFT_GL=1 xvfb-run -a node smoke.mjs # Linux container: software graphics and a virtual screen
```
`build.mjs` copies a fixed list of files (index.html, three.js, icons, img, music, fonts) and changes three things in the
copy only: fonts from the app, no Supabase, no web-app manifest. If `index.html` changes shape it stops and says so.

`smoke.mjs` drives the packaged app with real clicks on a clean profile: start a resort, build a lift, save it to a
file, quit, reopen, load that file and one from 4.39, play the old one, run the app from a second folder on the same
profile, check a link opens outside, and check from Chromium's network log that nothing tried to reach the web.
Report and screenshots in `build/smoke/`.

GitHub Actions (`.github/workflows/desktop.yml`) builds and smoke-tests it on Windows for pushes to the desktop branch,
or by hand. The download is the app folder, zipped: unzip it all and run `Mountain Mogul.exe`.

## Not yet
Signing in, cloud saves, Steam, an installer, code signing (Windows warns about unsigned apps), auto-update, Mac/Linux.
