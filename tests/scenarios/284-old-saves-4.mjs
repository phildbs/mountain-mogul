// Save safety net, 4.x and later: saves made by released versions from 4.0 on (tests/fixtures/saves) load with
// everything intact and play a full day. After a release, add its saves: node tests/capture-saves.mjs (RELEASING.md).
import { oldSaves } from './32-old-saves.mjs';
export default (ctx) => oldSaves(ctx, (f) => !/^v[23]\./.test(f), 24);
