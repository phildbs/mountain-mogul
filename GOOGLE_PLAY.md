# Mountain Mogul on Google Play

Notes for AI sessions on the Android app. This repo is public: never add the signing key, its password, reviewer sign-in details or Play Console data here. Updated Dec 20, 2026 from Phil's handoff (Android 1.4, closed Alpha).

**Live: title-screen beta card (4.80.0, published Dec 20; `supabase/beta.sql` on live).** The Alpha was approved Dec 20 ("Available to selected testers"); the group lets anyone join, with members list and posting limited to managers. `#betaCard` / `#betaBox` show Android browsers and computers (not the Play app or iPhones; taps counted by `supabase/beta.sql` for the stats page; `?betaCard=1` forces it) three steps: join the Google Group, opt in at `play.google.com/apps/testing/com.mossquake.mountainmogul`, install. `BETA_ON` turns it off after launch. Scenario 333.

**Start here.** Phil got Mountain Mogul running through Google Play internal testing and prepared **Android 1.4 (version code 5)** for **Closed testing → Alpha**. The last Play Console screenshot showed **17 changes awaiting submission**, with quick checks running and 177 countries or regions selected. It showed no confirmation of submission, approval or public release. This supersedes the earlier internal-testing handoff.

## Pick up at Publishing overview

1. Check the current status in [Play Console](https://play.google.com/console/). Phil was working from his phone. Ask for a current screenshot if you cannot see the console. If the changes are already in review, leave them there.
2. If still pending, review the changes with Phil. The expected release is **Closed testing – Alpha → 5 (1.4) → Start full rollout**. This rollout applies to eligible Alpha testers. Production was inactive. Managed publishing was off at the last check, so approved changes may go live on their selected track automatically.
3. Phil can tap **Submit 17 changes for review** if that is still the count and the changes are correct. Google can queue the submission while quick checks run. Check for any new blockers and confirm that the status changes to **In review**.
4. Once available, copy the actual opt-in link from **Closed testing → Alpha → Testers → How testers join your test**. Verify that the saved tester group is `mountain-mogul-testers@googlegroups.com`. Phil created the [Google Group](https://groups.google.com/g/mountain-mogul-testers). Confirm its join settings before inviting people.
5. Testers should join the group, opt in through the Play link with the same Google account, install from Play and use the game. Group membership alone does not count as opt-in. Internal testers may need to leave the internal test first.
6. Follow the production-access requirement shown on Phil’s dashboard. Plan for at least **12 testers continuously opted in for 14 days** if the standard new personal-account rule applies. Recruit a few extras and record real feedback, issues and fixes. Apply for production access when eligible. Public rollout is a separate decision for Phil.

## How the app works

| Item | Details |
| --- | --- |
| Owner and project | Phil · MossQuake · hobby project |
| Website | [mtmogul.com](https://mtmogul.com/) served by GitHub Pages from [phildbs/mountain-mogul](https://github.com/phildbs/mountain-mogul) on `main` |
| Android package | `com.mossquake.mountainmogul` |
| Android implementation | Java launcher using AndroidX Browser and a Trusted Web Activity (TWA), with browser fallback |
| SDK | Minimum 26, target and compile 36 |
| Last web release covered here | 4.79.2 at `e4f9994` |
| Last Android upload shown | 1.4 (5) for closed Alpha |

The bundle contains the launcher and icon. The game loads from the live website and requires internet access. The browser handles website storage and authentication. Different browser profiles can show different resorts. Protect local saves when troubleshooting. Avoid clearing browser storage or testing account deletion on Phil’s primary account.

## What happened on Android

| Build | Work and observations |
| --- | --- |
| 1.0 (1) | Built and signed the original AAB, validated it with bundletool and verified a generated universal APK. Phil created the Play game and used the one-person **Mountain Mogul Internal** list. The temporary unreviewed package label appeared. Play initially returned a generic install error. A retry worked and the cause remains unknown. |
| 1.1 (2) | Phil removed the old installed PWA, the likely source of the second Recents card. The first wrapper had opened a Firefox Custom Tab. We preferred Chrome, which still showed a smaller address bar. |
| 1.2 (3) | Kept the browser connection open and requested relationship validation. The phone reported “Browser could not verify mtmogul.com”. After the website certificate update below, Phil confirmed that the browser toolbar disappeared. Android system bars could still show. |
| 1.3 (4) | Requested sticky immersive mode with short-edge cutout support. Added `?mmDisplay=immersive` to the launch URL so the web game skips automatic HTML fullscreen and avoids triggering Chrome’s exit hint on every automatic request. |
| 1.4 (5) | Play rejected a reused version code. We retained 1.3 behaviour, bumped the version, signed and validated the bundle. Phil’s Alpha rollout screen showed 5 (1.4). Phone confirmation of the new fullscreen behaviour is still outstanding. |

### Domain verification

The [Digital Asset Links file](https://mtmogul.com/.well-known/assetlinks.json) grants `delegate_permission/common.handle_all_urls` to the Android package above. We first deployed [the classical fingerprint](https://github.com/phildbs/mountain-mogul/commit/4da00db), then [the generated Play snippet](https://github.com/phildbs/mountain-mogul/commit/2417618), then [all three values](https://github.com/phildbs/mountain-mogul/commit/bb86eaa). The final configuration worked on Phil’s phone.

- Classical — `B7:56:67:83:E0:5A:82:0C:82:0D:FF:C3:E2:F8:1A:75:EA:46:D1:D8:3C:AD:81:A4:53:F7:DC:C2:43:0B:64:73`
- Post-quantum — `81:9D:79:3B:9B:B6:42:24:89:51:76:6C:AC:30:8B:08:3B:83:1C:66:2F:08:AA:D7:20:15:63:60:65:4E:4E:A8`
- Generated snippet — `EB:42:8B:C6:D3:F3:3B:23:8A:FC:96:7D:AF:28:CB:EC:58:0F:AC:56:A6:EF:13:D3:49:1A:70:80:BE:CF:A2:69`

The third fingerprint’s exact role remains unconfirmed. Google’s API returned `linked: true` for the first fingerprint even while the phone still showed a toolbar. A check with the third alone returned only a cache lifetime. Neither result established which signer the phone saw.

If the address bar returns, check Chrome availability, the exact launch origin and the live file with `curl -i https://mtmogul.com/.well-known/assetlinks.json`. Expect HTTP 200, JSON and no redirect. Compare the installed Play APK signer with **Protected with Play → Play Store protection → Manage Play app signing** and the deployed statement. Preserve the working fingerprints during site deployments. The developer upload key is separate. External sign-in pages may legitimately show browser controls.

### Fullscreen and the exit message

Phil confirmed **Menu → Settings → Full screen** fills the display. The clock and battery strip is Android system UI. The message about swiping to exit fullscreen comes from the browser.

- [4.79.1 · e703e99](https://github.com/phildbs/mountain-mogul/commit/e703e99) detected Play launches via the Android referrer, persisted the marker in session storage and requested fullscreen on the first eligible tap and resume. Manual exit disables automation for that page. Regular browser tabs should retain their existing behaviour.
- [4.79.2 · e4f9994](https://github.com/phildbs/mountain-mogul/commit/e4f9994) remembers the immersive launch query across resort reloads and leaves fullscreen to the newer launcher. Older builds retain the previous behaviour. Manual fullscreen can still trigger browser guidance. System gestures can reveal the bars.
- 4.80.1 (Dec 20, Phil's screenshot): 1.4's immersive mode left a dark strip at the top, because Chrome keeps the page out of the camera cutout unless the page itself is in HTML fullscreen. The game asks for HTML fullscreen on the first tap again in Play launches, `?mmDisplay=immersive` included; Chrome's exit hint shows once.
- Local Chromium scenarios 316, 321 and 332 passed during the web changes. On a Play-installed 1.4 build, check cold start, first tap, resort switching, background/resume, rotation, cutout clearance, manual fullscreen and Back. Include Chrome enabled with Firefox as default. Record any returning toolbar, dark strip or exit hint separately.

## Store listing and declarations

We prepared an icon, feature graphic, six screenshots and listing copy. The final asset pack proposes **Mountain Mogul: Ski Tycoon** and “Build a ski resort, carve trails and keep the lifts running through winter.” The Console showed **Mountain Mogul** and a completed US English listing task. Verify the actual saved copy and images before claiming they match the pack.

Phil worked through privacy, reviewer sign-in details, ads, content rating, audience, Data safety, government, financial and health declarations, trader status, category and contact details. The screenshots do not establish every saved answer. Keep reviewer credentials out of this document.

- **Advertising ID** blocked submission. We inspected 1.4’s manifest and DEX. The bundle targeted API 36, declared no permissions and showed no advertising ID API or ad SDK references in the scan. We advised **No** for this build. The next screen showed quick checks running. Supabase user IDs and Google sign-in are separate from advertising ID. Recheck if SDKs change.
- **Data safety** should reflect the live game as well as the wrapper. Guest sessions create online IDs. Audit Supabase saves, sign-in, names, emails, IDs, diagnostics, feedback, public content, invitations, photos and third-party transfers against the saved form. Check whether browsing history or messages actually apply. The draft selections alone do not prove collection or sharing.
- Verify [privacy](https://mtmogul.com/privacy.html), [account deletion](https://mtmogul.com/privacy.html#delete-account), reviewer access, community reporting and blocking, terms acceptance and any external Buy Me a Coffee link. Phil described this as a hobby project. Confirm the trader declaration against his actual circumstances.
- Check Alpha release notes in Console. Phil initially mentioned missing notes. We have no confirmation of the final text.

## Future updates and files

**Game changes.** Follow `RELEASING.md` in the web repository. Work on a branch, bump the top `CHANGES` entry in `index.html`, run relevant scenarios and capture visual changes. Include old-save tests when changing loading or saves. Pushing `main` deploys to live players, including Android users. Check [stats](https://mtmogul.com/stats.html) for regressions. Ordinary web updates do not require a new AAB.

**Launcher changes.** The Android source was supplied separately from the public web repository. Extract `Android-source-1.4.zip` with its vendor icon intact. Follow `android/README.md`. Keep the package ID. Check every Play track and App Bundle Explorer for the highest uploaded code. Use **6 or higher** if 5 remains the maximum. To reuse an unchanged bundle on another track, select it from Play’s library or promote the existing release where available.

Use JDK 21, Android SDK 36, build tools 36.0.0, bundletool 1.18.2 and the exact dependency versions in the README. Set `SDK_PLATFORM`, `BUILD_TOOLS`, `LIBS`, `BUNDLETOOL`, `OUTPUT`, `UPLOAD_KEY` and `PASSFILE` as absolute paths. Run `bash android/build.sh` from the extracted root. Validate with bundletool, verify the AAB signature with jarsigner and test the Play-delivered build.

**Signing.** Google signs delivered APKs. Phil received the separate PKCS12 upload key and password file. The alias is `upload`. Keep secure backups outside GitHub, Pages and shared archives. Never paste credentials into Claude.

| File to request if needed | Purpose |
| --- | --- |
| `Android-source-1.4.zip` | Matching Java source, manifest, resources, icon, build script and instructions |
| `Mountain-Mogul-1.4.aab` | Signed Alpha bundle already shown in Console |
| `Mountain-Mogul-Play-Store.zip` | Current listing assets and copy. The earlier `Mountain-Mogul-listing.zip` was a draft. |
| `Listing-preview.jpg` | Listing artwork preview |

Local 1.4 AAB SHA-256 is `c87950c83fbf9a4ebae8637edd5554fb3bad57a2510773e041c6d04f45905cb9`. This identifies the file and is separate from the certificate fingerprints.

Before widening distribution, test guest reload, Google and email login, cloud saves, disposable-account deletion, sound, touch controls and poor connectivity. Review Play’s pre-launch report and tester feedback. Prior approvals covered the verification file and scoped fullscreen work. Confirm new live deployments, external announcements or public releases with Phil.
