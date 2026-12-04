# Releasing Mountain Mogul

Players are on the live site, so every release follows the same steps.

1. Work on a branch. Bump the top entry of `CHANGES` in `index.html` (that is the version).
2. Test what changed: run only the scenarios that cover the change (`cd tests && node run.mjs 38-community 41-likes`),
   plus screenshots where it's visual. Run the full suite (`node run.mjs`, about 10 minutes; `all` adds the slow economy
   test) only when the owner asks for it. `old-saves` and `285-old-resort-files` are the ones to add whenever saves or loading change.
3. Fast-forward `main` and push. GitHub Pages deploys it.
4. Check the stats page (mtmogul.com/stats.html) over the next day for new errors.

## Something broke

`./tools/rollback.sh 2.11.5` (on `main`) puts the previous release back live in a minute or two.
Players with the new version open get the update banner and reload into the old one.
Database changes are always additive (new tables or functions), so they never need undoing.

## Old saves

`tests/fixtures/saves/` holds saves made by releases (2.7 to 2.64.1, 3.0, 4.0, 4.10, 4.31, 4.39; three mountains, at
night and mid-day, with everything that version can build). `32-old-saves` loads the 2.x and 3.x ones,
`284-old-saves-4` the rest. `tests/fixtures/files/` holds resort files (Save resort to a file) from 4.31 and 4.39, on
Juniper Ridge, a builder mountain and a hand-shaped one; `285-old-resort-files` loads them the way a player does, on a
fresh device. After a release that adds something to saves, add its saves and files so later releases are checked
against them (a checkout of the release: `git worktree add --detach <dir> <commit>`, then link `tests/node_modules`):
`node tests/capture-saves.mjs <checkout> <version>` and `node tests/capture-files.mjs <checkout> <version>`.
