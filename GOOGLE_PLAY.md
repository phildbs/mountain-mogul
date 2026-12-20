# Mountain Mogul on Google Play

Notes for AI sessions on the Android app. This repo is public: never add the signing key, its password or Play Console data here.

## Current state (Dec 20, 2026)

**Internal testing is working.** Phil installed the first build through Google Play after an initial Store error. He reported “Ok it worked” after retrying. The game has not been released to the public. The next step is to check full-screen launch and gameplay on the installed build, then prepare for closed testing. Phil confirmed the browser toolbar disappeared after the multi-certificate deployment. Android’s status bar sometimes appears above the title screen. Check whether it auto-hides after a few seconds and whether any empty strip remains after the clock disappears.

| Item | Value |
| --- | --- |
| GitHub | [phildbs/mountain-mogul](https://github.com/phildbs/mountain-mogul) |
| Live game | [mtmogul.com](https://mtmogul.com/) on GitHub Pages from `main` |
| Android package | `com.mossquake.mountainmogul` |
| Play release | Internal testing, version 1.2 (3) tested on phone |
| Android support | Minimum API 26, target and compile API 36 |
| Signing | Google Play App Signing with a separate developer upload key |
| Internal tester list | Mountain Mogul Internal, one account at setup |

## Android full screen in web release 4.79.1

Phil confirmed that Menu → Settings → Full screen fills the display. [Commit e703e99](https://github.com/phildbs/mountain-mogul/commit/e703e99) requests the same mode on the first eligible game tap after a Play launch and on return from background. A manual exit in Settings disables this for the current page. The Android launcher already requests sticky immersive mode. System gestures can still reveal the Android bars.

The web code checks the Android app referrer and keeps that marker in session storage for resort reloads. Local Chromium scenarios 316, 321 and 332 passed with a simulated Play referrer and background cycle. On the phone, test a fresh launch, Play, Home and return, then manual exit. If the first tap does nothing, check that Chrome supplies the expected referrer. No Android bundle change was made for this release.

## Version 1.1 toolbar investigation

Phil removed the old installed PWA, which likely explains the two Recents cards. The Play app loads the game. Its persistent toolbar menu explicitly showed “Powered by Firefox”. Version 1.0 used an AndroidX lookup that allowed the default Custom Tabs browser to take priority over Chrome.

Version 1.1 preferred Chrome and showed a smaller toolbar. Version 1.2 (code 3) kept the browser connection open and requested relationship validation. Phil saw the negative validation message. The subsequent website change resolved the browser toolbar on the test phone.

## What we shipped

Phil chose a Trusted Web Activity (TWA) that opens the live game at `https://mtmogul.com/`. The launcher requests immersive mode through AndroidX Browser and can fall back to the browser. An internet connection is required. The browser handles website storage and authentication. Existing saves may depend on the browser profile and game account.

The Android bundle contains the launcher and icon. The game continues to run from the website. Ordinary website releases reach Android players through the existing GitHub Pages workflow. Follow `RELEASING.md` for game updates. Android version codes are independent of the game's `CHANGES` version.

We built and signed `Mountain-Mogul.aab`, validated it with bundletool, generated a universal APK and verified the APK signature. Phil created the Play Console game and uploaded the AAB from his phone. He selected the internal tester list and reached the installation page. The temporary package name and “unreviewed” label appeared during internal testing.

Google Play initially showed “Something went wrong on our end.” A later attempt worked. The cause was never established. Website verification controls the browser toolbar after launch and does not explain that installation error.

## Website verification

[Commit bb86eaa](https://github.com/phildbs/mountain-mogul/commit/bb86eaa) keeps three Play Console values in one Digital Asset Links statement. Phil confirmed the first two via the labelled SHA-256 copy buttons. The third came from the generated snippet. Its role is unconfirmed.

- Classical — `B7:56:67:83:E0:5A:82:0C:82:0D:FF:C3:E2:F8:1A:75:EA:46:D1:D8:3C:AD:81:A4:53:F7:DC:C2:43:0B:64:73`
- Post-quantum — `81:9D:79:3B:9B:B6:42:24:89:51:76:6C:AC:30:8B:08:3B:83:1C:66:2F:08:AA:D7:20:15:63:60:65:4E:4E:A8`
- Generated snippet — `EB:42:8B:C6:D3:F3:3B:23:8A:FC:96:7D:AF:28:CB:EC:58:0F:AC:56:A6:EF:13:D3:49:1A:70:80:BE:CF:A2:69`

The original B7:56 check returned linked=true while Chrome still showed a toolbar. The EB:42-only check returned maxAge without linked=true. Neither result identifies the certificate Chrome sees on the phone. The 1.2 browser validation callback failed before this latest deployment. The browser toolbar is now gone. Version 1.2 requests sticky immersive mode with default cutout handling. The game uses viewport-fit=cover and safe-area insets. Test the in-game Full screen button, launch, resume and rotation before changing layout or cutout handling. If failure persists, compare the signer of the Play-signed APK from App Bundle Explorer with these fingerprints. Keep browser data intact.

1. Open [the live statement](https://mtmogul.com/.well-known/assetlinks.json) or run `curl -i https://mtmogul.com/.well-known/assetlinks.json`. Expect HTTP 200, JSON content type, no redirect and the exact package and fingerprints above.
2. Launch from the installed icon with an up-to-date Chrome browser. Check whether the address bar stays hidden on the game origin. External sign-in pages may show browser controls.
3. If the toolbar persists, check the origin, browser provider and Digital Asset Links verification before changing the launcher. In Phil's Play Console layout, the certificate was under **Protected with Play → Play Store protection → Manage Play app signing → App signing key certificate**. Keep the developer upload certificate separate.

## Files and future builds

The Android source and draft listing were delivered separately from GitHub. A fresh clone at the deployment commit does not contain the launcher. Ask for the source archive if it is missing in your workspace.

| File | Contents |
| --- | --- |
| `Android-source.zip` | `android/Launcher.java`, manifest, strings, build script, README and icon |
| `Mountain-Mogul-listing.zip` | Draft listing, review checklist, 512 × 512 icon, 1024 × 500 feature graphic and two 1280 × 720 screenshots from test saves |
| `Mountain-Mogul.aab` | Signed version 1 bundle already uploaded to Play |

For a native update, keep the package name and choose a version code higher than every Play upload. After uploading version 1.2 use at least 4. Update the manifest and follow `android/README.md` for JDK 21, Android SDK, AndroidX dependencies and bundletool 1.18.2. Run `bash android/build.sh` from the extracted project root. Website verification is already deployed, so skip the README's placeholder example. Validate the new bundle and test through Play before wider rollout.

**Signing credentials are private.** Phil received separate download links for the encrypted PKCS12 upload key and its password. Confirm he has secure backups before relying on them for another release. The alias is `upload`. Keep both files outside the public repository, GitHub Pages, documentation and shared archives. Google signs the APKs delivered to testers.

## Remaining release work

- [ ] Confirm full-screen launch, rotation, Android Back, background/resume, sound, touch controls and behaviour with poor connectivity.
- [ ] Test guest save and reload, Google and email sign-in, cloud saves and account deletion with a disposable account. Avoid risking Phil's main resort.
- [ ] Review the draft listing and screenshots on a phone. Complete the Play Store listing, category, support contact, countries and pricing in Play Console.
- [ ] Complete app access, ads, target audience, content rating and Data safety declarations against production behaviour. Guest sessions create online IDs. Review Supabase saves, account information, diagnostics, feedback, public posts, invitations and photos.
- [ ] Check community reporting, user blocking, terms acceptance and the external Buy Me a Coffee link against current Play policies. Verify the [privacy policy](https://mtmogul.com/privacy.html) and [account deletion instructions](https://mtmogul.com/privacy.html#delete-account).
- [ ] Set up closed testing. Phil's dashboard explicitly requires it before production. Check his current Console for the required tester count and duration. Internal testing alone does not satisfy this requirement. Reuse the existing build if it passes testing.
- [ ] Review pre-launch results, address issues and apply for production access when eligible. Confirm with Phil before a public rollout.
