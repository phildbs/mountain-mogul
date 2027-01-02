// Stand-in for Supabase for the tests, with the same rules as supabase/schema.sql: owners,
// the five-mountain limit, public resorts (guests' stamped as such), and only your own rows writable.
(() => {
  const db = () => JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
  const put = (d) => localStorage.setItem('FAKE_DB', JSON.stringify(d));
  const sess = () => JSON.parse(localStorage.getItem('FAKE_SESSION') || 'null');
  const setSess = (s) => s ? localStorage.setItem('FAKE_SESSION', JSON.stringify(s)) : localStorage.removeItem('FAKE_SESSION');
  let listeners = [];
  const tidy = (t) => String(t || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 200); // forum_tidy
  const mkUser = (id, anon, email) => { const d = db(); d.users[id] = { anon }; put(d); return { id, is_anonymous: anon, email: email || '', identities: anon ? [] : [{ provider: 'google', identity_data: { email } }] }; };
  const uid = () => (sess() || {}).user?.id;
  window.__fakeSwitch = (id, email) => { const s = { user: mkUser(id, false, email) }; setSess(s); listeners.forEach((f) => f('SIGNED_IN', s)); };
  // Seasons (supabase/seasons.sql): open, voting (locked) or over by d.seasons[id] = { opens, locks, closes } (ISO).
  // Without it, First Tracks is open (from yesterday, for ten days). The game takes the same times (window.__seasonTimes).
  const seasonsOf = (d) => d.seasons || { 'first-tracks': { opens: new Date(Date.now() - 864e5).toISOString(), locks: new Date(Date.now() + 864e6).toISOString(), closes: new Date(Date.now() + 1037e6).toISOString() } };
  const seasonRow = (id, S) => ({ name: id === 'january-thaw' ? 'January Thaw' : 'First Tracks', years: 3, rules: id === 'january-thaw' ? 2 : 1, opens_at: S.opens, locks_at: S.locks, closes_at: S.closes, prize_slots: id === 'first-tracks' ? 1 : 0, awarded_at: null });
  window.__seasonTimes = seasonsOf(db());
  if (db().mapVoteTimes) window.__mapVoteTimes = db().mapVoteTimes; // the vote on a season's mountain: { opens, closes, won }
  window.__seasonNow = db().seasonNow; // d.seasonNow: which season the title has (without it, the game's own)
function seasonAt(d, id) {
  const S = seasonsOf(d)[id]; if (!S) return 'open';
  const t = Date.now(); return t < Date.parse(S.opens) ? 'soon' : t < Date.parse(S.locks) ? 'open' : t < Date.parse(S.closes) ? 'voting' : 'over';
}
// Five mountains, and one more for a season's winners, written down once as supabase/season-prize.sql does it
// (d.noPrize: before it's run).
function slotsOf(d, me) {
  const id = 'first-tracks';
  if (!d.noPrize && !d.prizes && seasonAt(d, id) === 'over') {
    const own = d.rows.filter((r) => r.season === id && r.public), pts = (r) => (Array.isArray(r.summary?.cmp?.years) ? r.summary.cmp.years : []);
    const top = own.filter((r) => pts(r).length).sort((a, b) => pts(b).reduce((x, y) => x + y, 0) - pts(a).reduce((x, y) => x + y, 0) || String(a.season_at).localeCompare(String(b.season_at))).slice(0, 3);
    const n = (r) => (d.votes || []).filter((v) => v.season === id && v.mountain_id === r.id).length, pics = own.filter((r) => (d.gallery || []).some((g) => g.mountain_id === r.id));
    const placed = own.filter((r) => pts(r).length).sort((a, b) => pts(b).reduce((x, y) => x + y, 0) - pts(a).reduce((x, y) => x + y, 0) || String(a.season_at).localeCompare(String(b.season_at)));
    d.places = [...placed.map((r, i) => ({ user: r.owner, season: id, name: 'First Tracks', list: 'points', place: i + 1, of: placed.length, score: pts(r).reduce((x, y) => x + y, 0) })),
      ...pics.map((r) => ({ user: r.owner, season: id, name: 'First Tracks', list: 'votes', place: pics.filter((o) => n(o) > n(r)).length + 1, of: pics.length, score: n(r) })).filter((p) => p.score && p.place <= 3)];
    d.prizes = [...new Set([...top, ...pics.filter((r) => n(r) && pics.filter((o) => n(o) > n(r)).length < 3)].map((r) => r.owner))];
  }
  return 5 + ((d.prizes || []).includes(me) ? 1 : 0);
}
function seasonCheck(d, ex, o, me) {
  const was = ex ? ex.season || null : null, now = 'season' in o ? o.season || null : was;
  if (ex && was !== now) return 'season_entry';
  if (!now) return null;
  const at = seasonAt(d, now);
  if (at === 'soon') return 'season_closed';
  if (at !== 'open') return 'season_locked';
  const nc = (o.summary && o.summary.cmp) || null;
  if (!nc || nc.id !== now || nc.rules !== ({ 'january-thaw': 2 }[now] || 1)) return 'season_rules';
  if (o.save && !(typeof o.save.gv === 'string' && /^\d+(\.\d+)*$/.test(o.save.gv) && o.save.gv.split('.').map(Number).reduce((a, v, i) => a || (v !== [4, 54, 0][i] ? (v > ([4, 54, 0][i] || 0) ? 1 : -1) : 0), 0) >= 0)) return 'season_rules'; // older than 4.54.0
  if (!Array.isArray(nc.years) || nc.years.length > 3 || nc.years.some((v) => !Number.isInteger(v))) return 'season_rules';
  if (!ex) { if (d.rows.some((r) => r.owner === me && r.season === now && r.id !== o.id)) return 'season_entry'; o.season_at = new Date().toISOString(); return null; }
  const oc = ex.summary && ex.summary.cmp, k = (c) => [c.run || 1, c.y || 1, c.d || 0];
  if (oc) { const a = k(nc), b = k(oc); for (let i = 0; i < 3; i++) { if (a[i] > b[i]) break; if (a[i] < b[i]) return 'season_rewind'; } }
  if (oc && (nc.run || 1) === (oc.run || 1) && (oc.years || []).some((v, i) => nc.years[i] !== v)) return 'season_rewind'; // finished winters stay
  if (oc && (nc.run || 1) > (oc.run || 1)) d.gallery = (d.gallery || []).filter((g) => g.mountain_id !== ex.id); // a restart takes its photo with it
  if (!oc || JSON.stringify(oc.years) !== JSON.stringify(nc.years) || oc.run !== nc.run) o.season_at = new Date().toISOString();
  return null;
}
function query(table) {
    const q = { filters: [], ins: [], gts: [], ors: [], op: 'select', cols: '*', ord: [], rng: null, lim: null };
    const run = () => {
      const d = db(), me = uid();
      // FAKE_OFFLINE: the connection is down, so every call fails as a real one would
      if (localStorage.getItem('FAKE_OFFLINE')) return { data: null, error: { message: 'Failed to fetch' } };
      // feedback: anyone signed in (guests too) can send; nobody can read it back
      if (table === 'feedback') {
        if (q.op !== 'insert') return { data: null, error: { code: '42501', message: 'permission denied for table feedback' } };
        if (!me) return { data: null, error: { code: '42501', message: 'not signed in' } };
        const m = String(q.obj.message || '');
        if (m.length < 1 || m.length > 2000) return { data: null, error: { code: '23514', message: 'check constraint' } };
        (d.feedback || (d.feedback = [])).push({ user_id: me, message: m, context: q.obj.context, created_at: new Date().toISOString() });
        put(d); return { data: null, error: null };
      }
      // errors: crash reports, insert-only like feedback
      if (table === 'errors') {
        if (q.op !== 'insert' || !me) return { data: null, error: { code: '42501', message: 'permission denied for table errors' } };
        (d.errors || (d.errors = [])).push({ user_id: me, ...q.obj });
        put(d); return { data: null, error: null };
      }
      // likes and visits: signed-in players like someone else's public resort once; anyone counts a daily visit
      if (table === 'likes' || table === 'visits') {
        const list = d[table] || (d[table] = []);
        if (q.op === 'select') {
          if (table === 'visits') return { data: null, error: { code: '42501', message: 'permission denied' } };
          let rows = list.filter((r) => r.user_id === me);
          for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
          return { data: q.single ? rows[0] || null : rows, error: null };
        }
        // taking a like back (supabase/comments.sql adds the policy; before it, nothing is deleted and no error, as for real)
        if (q.op === 'delete' && table === 'likes') {
          const gone = d.noComments ? [] : list.filter((r) => r.user_id === me && q.filters.every(([c, v]) => r[c] === v));
          d.likes = list.filter((r) => !gone.includes(r)); put(d); return { data: gone.map((r) => ({ mountain_id: r.mountain_id })), error: null };
        }
        if (q.op !== 'insert') return { data: null, error: { code: '42501', message: 'permission denied' } };
        const m = d.rows.find((r) => r.id === q.obj.mountain_id);
        if (!me || !m || !m.public || m.owner === me || (table === 'likes' && (d.users[me] || {}).anon)) return { data: null, error: { code: '42501', message: 'row-level security' } };
        const day = new Date().toISOString().slice(0, 10);
        if (list.some((r) => r.mountain_id === m.id && r.user_id === me && (table === 'likes' || r.day === day))) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        list.push({ mountain_id: m.id, user_id: me, day }); put(d); return { data: null, error: null };
      }
      // profiles: public ones (and your own) readable; written only through set_profile
      if (table === 'profiles') {
        if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table profiles' } };
        if (d.noLooks && /banner|patch/.test(q.cols)) return { data: null, error: { code: '42703', message: 'column profiles.banner does not exist' } };
        let rows = Object.entries(d.profiles || {}).map(([id, p]) => ({ id, bio: '', banner: 'photo', patch: 'initial', ...p })).filter((p) => p.public || p.id === me);
        for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
        for (const [c, v] of q.ins || []) rows = rows.filter((r) => v.includes(r[c]));
        return { data: q.single ? rows[0] || null : rows, error: null };
      }
      // shared mountains (supabase/shared-mountains.sql): anyone reads; written through share_mountain; makers delete
      // their own. d.noShared: before that file is run, the table isn't there.
      if (table === 'shared_mountains') {
        if (d.noShared) return { data: null, error: { code: '42P01', message: 'relation "public.shared_mountains" does not exist' } };
        if (d.noVersions && q.filters.some(([c]) => c === 'hidden')) return { data: null, error: { code: '42703', message: 'column shared_mountains.hidden does not exist' } };
        let rows = d.shared || [];
        for (const [c, v] of q.filters) rows = rows.filter((r) => (c === 'hidden' ? !!r[c] : r[c]) === v);
        for (const [c, v] of q.ins || []) rows = rows.filter((r) => v.includes(r[c]));
        if (q.op === 'delete') { const gone = new Set(rows.filter((r) => r.owner === me)); d.shared = (d.shared || []).filter((r) => !gone.has(r)); put(d); return { data: null, error: null }; }
        if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table shared_mountains' } };
        const cols = q.cols === '*' ? null : q.cols.split(',').map((c) => c.trim());
        if (d.noPhotos && cols && cols.includes('photo')) return { data: null, error: { code: '42703', message: 'column shared_mountains.photo does not exist' } };
        const inDoc = (c) => /^\w+:doc->\w+$/.test(c) && c.split(/:|->/); // alias:doc->field, like the real one
        const data = rows.map((r) => (cols ? Object.fromEntries(cols.map((c) => { const j = inDoc(c); return j ? [j[0], r.doc?.[j[2]] ?? null] : [c, r[c] ?? null]; })) : { ...r }));
        return { data: q.single ? data[0] || null : data, error: null };
      }
      // a shared mountain's likes and ratings: your own rows only; one each; never on your own mountain; no guests
      if (table === 'shared_mountain_likes' || table === 'shared_mountain_ratings' || table === 'shared_mountain_reports') {
        if (d.noShared || (table === 'shared_mountain_reports' && d.noSharedAdmin)) return { data: null, error: { code: '42P01', message: 'relation does not exist' } };
        const key = { shared_mountain_likes: 'sLikes', shared_mountain_ratings: 'sRatings', shared_mountain_reports: 'sReports' }[table], list = d[key] || (d[key] = []);
        let rows = list.filter((r) => r.user_id === me);
        for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
        if (q.op === 'select') return { data: rows.map((r) => ({ ...r })), error: null };
        if (q.op === 'delete') { d[key] = list.filter((r) => !rows.includes(r)); put(d); return { data: null, error: null }; }
        const m = (d.shared || []).find((x) => x.id === q.obj.mountain_id);
        if (!me || (d.users[me] || {}).anon || !m || m.owner === me) return { data: null, error: { code: '42501', message: 'row-level security' } };
        if (key === 'sRatings' && !(q.obj.stars >= 1 && q.obj.stars <= 5)) return { data: null, error: { code: '23514', message: 'check constraint' } };
        const ex = list.find((r) => r.mountain_id === m.id && r.user_id === me);
        if (ex && q.op === 'insert') return { data: null, error: { code: '23505', message: 'duplicate key' } };
        if (ex) ex.stars = q.obj.stars; else list.push({ mountain_id: m.id, user_id: me, ...(key === 'sRatings' ? { stars: q.obj.stars } : {}), ...(key === 'sReports' ? { reason: q.obj.reason || null } : {}) });
        put(d); return { data: null, error: null };
      }
      // comments on resorts and shared mountains (supabase/comments.sql): readable by anyone (hidden ones aside), written
      // only through comment_post; which have comments off; reports are your own rows, once, never on your own comment.
      // d.noComments: before that file is run.
      if (table === 'comments' || table === 'comments_off' || table === 'comment_reports') {
        if (d.noComments) return { data: null, error: { code: '42P01', message: 'relation "public.' + table + '" does not exist' } };
        const pick = (rows) => { for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v); for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c])); return rows; };
        if (table === 'comments') {
          if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table comments' } };
          return { data: pick((d.comments || []).filter((c) => !c.hidden)).sort((a, b) => b.id - a.id).map(({ hidden, owner, ...c }) => c), error: null };
        }
        if (table === 'comments_off') {
          if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table comments_off' } };
          return { data: pick((d.commentsOff || []).map((o) => ({ ...o }))), error: null };
        }
        const list = d.commentReports || (d.commentReports = []);
        if (q.op === 'select') return { data: pick(list.filter((r) => r.user_id === me)).map((r) => ({ ...r })), error: null };
        const c = q.op === 'insert' && (d.comments || []).find((x) => x.id === q.obj.comment_id && !x.hidden);
        if (!c || !me || (d.users[me] || {}).anon || c.user_id === me) return { data: null, error: { code: '42501', message: 'row-level security' } };
        if (list.some((r) => r.comment_id === c.id && r.user_id === me)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        list.push({ comment_id: c.id, user_id: me, reason: q.obj.reason || null }); put(d); return { data: null, error: null };
      }
      // the forum (supabase/forum.sql): threads and replies that are up, for anyone (ordered, paged); written only through
      // the forum_ functions; votes and reports are your own rows; reports once, never your own post. d.noForum: before it.
      if (table.startsWith('forum_')) {
        if (d.noForum) return { data: null, error: { code: '42P01', message: 'relation "public.' + table + '" does not exist' } };
        const F = d.forum || (d.forum = { threads: [], replies: [], votes: [], reports: [] });
        const pick = (rows) => { for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v); for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c])); for (const [c, v] of q.gts) rows = rows.filter((r) => r[c] > v); for (const l of q.ors) rows = rows.filter((r) => l.some(([c, re]) => re.test(r[c] || ''))); return rows; };
        const shape = (rows) => {
          rows = rows.slice().sort((a, b) => { for (const [c, up] of q.ord) { const x = a[c], y = b[c]; if (x !== y) return (x < y ? -1 : 1) * (up ? 1 : -1); } return 0; });
          if (q.rng) rows = rows.slice(q.rng[0], q.rng[1] + 1); else if (q.lim) rows = rows.slice(0, q.lim);
          const cols = q.cols === '*' ? null : q.cols.split(',').map((c) => c.trim());
          return rows.map((r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c] ?? null])) : { ...r }));
        };
        if (table === 'forum_threads' || table === 'forum_replies') {
          if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table ' + table } };
          const up = new Set(F.threads.filter((t) => !t.hidden).map((t) => t.id));
          const all = pick(table === 'forum_threads' ? F.threads.filter((t) => !t.hidden) : F.replies.filter((r) => !r.hidden && up.has(r.thread_id)));
          if (q.head) return { data: null, count: all.length, error: null }; // select('id', { count: 'exact', head: true })
          const rows = shape(all);
          return { data: q.single ? rows[0] || null : rows, error: null };
        }
        if (!me) return { data: null, error: { code: '42501', message: 'permission denied for table ' + table } };
        if (table === 'forum_reactions') { // Dev blog emoji: your own rows, once per emoji, on a blog thread that's up
          const list = F.reacts || (F.reacts = []);
          if (q.op === 'select') return { data: shape(pick(list.filter((r) => r.user_id === me))), error: null };
          if (q.op === 'delete') { const gone = new Set(pick(list.filter((r) => r.user_id === me))); F.reacts = list.filter((r) => !gone.has(r)); put(d); return { data: null, error: null }; }
          const o = q.obj, t = F.threads.find((x) => x.id === o.thread_id && x.cat === 'blog' && !x.hidden);
          if (q.op !== 'insert' || !t || !['heart', 'thumbs', 'party', 'laugh', 'wow', 'ski'].includes(o.emoji)) return { data: null, error: { code: '42501', message: 'row-level security' } };
          if (list.some((r) => r.thread_id === o.thread_id && r.emoji === o.emoji && r.user_id === me)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
          list.push({ thread_id: o.thread_id, emoji: o.emoji, user_id: me, created_at: new Date().toISOString() }); put(d); return { data: null, error: null };
        }
        if (table === 'forum_votes') {
          if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table forum_votes' } };
          return { data: shape(pick(F.votes.filter((v) => v.user_id === me))), error: null };
        }
        if (q.op === 'select') return { data: shape(pick(F.reports.filter((r) => r.user_id === me))), error: null };
        if (q.op !== 'insert') return { data: null, error: { code: '42501', message: 'permission denied for table forum_reports' } };
        const o = q.obj, list = o.kind === 'thread' ? F.threads : o.kind === 'reply' ? F.replies : o.kind === 'blog' ? (d.blogComments || []) : [];
        const x = list.find((r) => r.id === o.target && !r.hidden);
        if (!x || x.user_id === me) return { data: null, error: { code: '42501', message: 'row-level security' } };
        if (F.reports.some((r) => r.kind === o.kind && r.target === o.target && r.user_id === me)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        F.reports.push({ kind: o.kind, target: o.target, user_id: me, reason: o.reason || null, created_at: new Date().toISOString() }); put(d); return { data: null, error: null };
      }
      // Resort of the day (supabase/rotd.sql): anyone reads; written only by rotd_today. d.noRotd: before that file is run.
      if (table === 'rotd') {
        if (d.noRotd) return { data: null, error: { code: '42P01', message: 'relation "public.rotd" does not exist' } };
        if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table rotd' } };
        let rows = (d.rotd || []).map((r) => ({ ...r }));
        for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
        return { data: rows, error: null };
      }
      // featured: the staff picks, readable by anyone, written only by the owner (not from the game)
      if (table === 'update_reactions') {
        if (q.op !== 'upsert') return { data: null, error: null };
        d.reactions = (d.reactions || []).filter((r) => !(r.version === q.obj.version && r.user_id === me));
        d.reactions.push({ ...q.obj, user_id: me }); put(d); return { data: null, error: null };
      }
      // dev blog (supabase/blog.sql): comments readable by anyone (hidden ones aside), written only through blog_comment;
      // reactions are your own rows, once per emoji per post. d.noBlog: before that file is run.
      if (table === 'blog_comments' || table === 'blog_reactions') {
        if (d.noBlog) return { data: null, error: { code: '42P01', message: 'relation "public.' + table + '" does not exist' } };
        const pick = (rows) => { for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v); for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c])); return rows; };
        if (table === 'blog_comments') {
          if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table blog_comments' } };
          return { data: pick((d.blogComments || []).filter((c) => !c.hidden)).map((c) => ({ ...c })), error: null };
        }
        const list = d.blogReactions || (d.blogReactions = []);
        if (!me) return { data: null, error: { code: '42501', message: 'permission denied for table blog_reactions' } };
        if (q.op === 'select') return { data: pick(list.filter((r) => r.user_id === me)).map(({ post, emoji }) => ({ post, emoji })), error: null };
        if (q.op === 'delete') { const gone = new Set(pick(list.filter((r) => r.user_id === me))); d.blogReactions = list.filter((r) => !gone.has(r)); put(d); return { data: null, error: null }; }
        if (q.op !== 'insert' || q.obj.user_id !== me || !['heart', 'thumbs', 'party', 'laugh', 'wow', 'ski'].includes(q.obj.emoji)) return { data: null, error: { code: '42501', message: 'row-level security' } };
        if (list.some((r) => r.post === q.obj.post && r.emoji === q.obj.emoji && r.user_id === me)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        list.push({ post: q.obj.post, emoji: q.obj.emoji, user_id: me }); put(d); return { data: null, error: null };
      }
      // roadmap votes: your own rows only; one per idea, replaced or taken back
      if (table === 'roadmap_votes') {
        if (!me) return { data: null, error: { code: '42501', message: 'permission denied for table roadmap_votes' } };
        const v = d.votes || (d.votes = []);
        if (q.op === 'upsert') { if (q.obj.user_id !== me) return { data: null, error: { code: '42501', message: 'row-level security' } }; d.votes = v.filter((r) => !(r.idea === q.obj.idea && r.user_id === me)); d.votes.push({ idea: q.obj.idea, user_id: me, vote: q.obj.vote }); put(d); return { data: null, error: null }; }
        let rows = v.filter((r) => r.user_id === me);
        for (const [c, val] of q.filters) rows = rows.filter((r) => r[c] === val);
        if (q.op === 'delete') { d.votes = v.filter((r) => !rows.includes(r) && !rows.some((x) => x.idea === r.idea && x.user_id === r.user_id)); put(d); return { data: null, error: null }; }
        return { data: rows.map((r) => ({ idea: r.idea, vote: r.vote })), error: null };
      }
      // multiplayer: lobbies, players and resorts are readable by anyone (closed lobbies aside); written only
      // by the match server and match_join / match_leave, as in supabase/multiplayer.sql
      if (table.startsWith('match_')) {
        const m = d.match || (d.match = {});
        // chat: messages are written only through match_say; reactions, reports and mutes are your own rows
        if (['match_messages', 'match_reactions', 'match_reports', 'match_mutes'].includes(table)) {
          const key = { match_messages: 'messages', match_reactions: 'reactions', match_reports: 'reports', match_mutes: 'mutes' }[table], list = m[key] || (m[key] = []);
          const pick = (rows) => { for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v); for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c])); return rows; };
          if (q.op === 'select') {
            let rows = table === 'match_mutes' ? list.filter((r) => r.user_id === me) : table === 'match_reports' ? [] : list.filter((r) => !r.hidden);
            return { data: pick(rows), error: null };
          }
          if (!me || (d.users[me] || {}).anon || table === 'match_messages') return { data: null, error: { code: '42501', message: 'row-level security' } };
          if (q.op === 'insert') {
            const row = { ...q.obj, user_id: me };
            if (table === 'match_reactions') {
              const msg = (m.messages || []).find((x) => x.id === row.message_id), L = msg && (m.lobbies || []).find((l) => l.id === msg.lobby_id);
              if (!L || !['open', 'running'].includes(L.status) || !['👍', '😂', '🔥', '😮', '❄️', '🏆'].includes(row.emoji)) return { data: null, error: { code: '42501', message: 'row-level security' } };
              if (list.some((r) => r.message_id === row.message_id && r.user_id === me && r.emoji === row.emoji)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
            }
            if (table === 'match_reports' && list.some((r) => r.message_id === row.message_id && r.user_id === me)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
            list.push(row); put(d); return { data: null, error: null };
          }
          if (q.op === 'delete') { const gone = new Set(pick(list.filter((r) => r.user_id === me))); m[key] = list.filter((r) => !gone.has(r)); put(d); return { data: null, error: null }; }
        }
        if (table === 'match_orders') { // your own slice of a running match only; you read back only your own
          const o = m.orders || (m.orders = []);
          if (q.op === 'insert') {
            const L = (m.lobbies || []).find((l) => l.id === q.obj.lobby_id), P = (m.players || []).find((p) => p.lobby_id === q.obj.lobby_id && p.slot === q.obj.slot);
            if (!me || (d.users[me] || {}).anon || !L || L.status !== 'running' || !P || P.user_id !== me) return { data: null, error: { code: '42501', message: 'row-level security' } };
            o.push({ id: o.length + 1, user_id: me, applied_day: null, error: null, ...q.obj }); put(d); return { data: null, error: null };
          }
          let rows = o.filter((r) => r.user_id === me);
          for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
          for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c]));
          return { data: rows, error: null };
        }
        if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table ' + table } };
        const key = { match_lobbies: 'lobbies', match_players: 'players', match_resorts: 'resorts', match_days: 'days', match_badges: 'badges' }[table];
        let rows = (m[key] || []).filter((r) => table !== 'match_lobbies' || r.status !== 'closed');
        for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
        for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c]));
        if (table === 'match_resorts' && !q.cols.split(',').includes('save')) rows = rows.map(({ save, ...r }) => r); // only the columns asked for, like the real one
        return { data: q.single ? rows[0] || null : rows, error: null };
      }
      if (table === 'seasons') return { data: Object.entries(seasonsOf(d)).map(([id, S]) => ({ id, ...seasonRow(id, S) })), error: null };
      if (table === 'featured') {
        if (q.op !== 'select') return { data: null, error: { code: '42501', message: 'permission denied for table featured' } };
        let rows = d.featured || [];
        for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v);
        return { data: rows, error: null };
      }
      if (table === 'season_gallery') { // People's Choice photos, as supabase/seasons.sql checks them
        const g = d.gallery || (d.gallery = []);
        if (q.op === 'select') {
          // as supabase/season-gallery-private.sql: your own photo, or a public resort's
          let rows = g.filter((r) => r.owner === me || (d.rows.find((m) => m.id === r.mountain_id) || {}).public);
          for (const [c, v] of q.filters) rows = rows.filter((r) => r[c] === v); for (const [c, v] of q.ins) rows = rows.filter((r) => v.includes(r[c]));
          const cols = q.cols.split(',').map((c) => c.trim());
          return { data: rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))), error: null };
        }
        if (!me) return { data: null, error: { code: '42501', message: 'row-level security' } };
        if (q.op === 'delete') {
          const gone = g.filter((r) => r.owner === me && q.filters.every(([c, v]) => r[c] === v));
          if (gone.some((r) => seasonAt(d, r.season) === 'voting')) return { data: null, error: { code: 'P0001', message: 'season_locked' } };
          d.gallery = g.filter((r) => !gone.includes(r)); put(d); return { data: null, error: null };
        }
        const o = { ...q.obj, owner: me }, at = seasonAt(d, o.season), m = d.rows.find((r) => r.id === o.mountain_id);
        if (at === 'soon') return { data: null, error: { code: 'P0001', message: 'season_closed' } };
        if (at !== 'open') return { data: null, error: { code: 'P0001', message: 'season_locked' } };
        if (!m || m.owner !== me || m.season !== o.season) return { data: null, error: { code: 'P0001', message: 'season_entry' } };
        if (!(o.photo || '').length || o.photo.length >= 200000 || (o.note || '').length > 140) return { data: null, error: { code: '23514', message: 'check constraint' } };
        const ex = g.find((r) => r.mountain_id === o.mountain_id);
        if (ex) Object.assign(ex, o, { updated_at: new Date().toISOString() }); else g.push({ note: '', look: 'day', ...o, updated_at: new Date().toISOString() });
        put(d); return { data: null, error: null };
      }
      if (q.op === 'update') { // your own rows only, like the "update own" policy
        for (const r of d.rows.filter((x) => x.owner === me && q.filters.every(([c, v]) => x[c] === v))) Object.assign(r, q.obj);
        put(d); return { data: null, error: null };
      }
      if (q.op === 'upsert') {
        const o = { ...q.obj, summary: { ...(q.obj.summary || {}), guest: !!(d.users[me] || {}).anon } }, ex = d.rows.find((r) => r.id === o.id);
        if (d.referrals && Number(o.save?.clock?.referralCredit || 0) !== Number(d.referrals.balances?.[o.id] || 0)) return { data: null, error: { code: '40001', message: 'referral_save_conflict' } };
        // like the real save_size check: 2 MB in the database's own form, about 1.38 times the text at most
        if (o.save && JSON.stringify(o.save).length * 1.38 >= 2000000) return { data: null, error: { code: '23514', message: 'new row for relation "mountains" violates check constraint "save_size"' } };
        if (ex && ex.owner !== me) return { data: null, error: { code: '42501', message: 'row-level security' } };
        // seasons, as supabase/seasons.sql checks them (d.seasons sets their times; without it a season is open)
        const sz = seasonCheck(d, ex, o, me); if (sz) return { data: null, error: { code: 'P0001', message: sz } };
        if (ex) Object.assign(ex, o);
        else {
          if (!o.season && d.rows.filter((r) => r.owner === me && !r.season).length >= slotsOf(d, me)) return { data: null, error: { code: 'P0001', message: 'mountain_limit' } };
          d.rows.push({ owner: me, ...o });
        }
        put(d); return { data: null, error: null };
      }
      let rows = d.rows.filter((r) => r.public || r.owner === me);
      for (const [c, v] of q.filters) rows = rows.filter((r) => { const j = /^(\w+)->>(\w+)$/.exec(c); return (j ? (r[j[1]] || {})[j[2]] : r[c]) === v; }); // and json fields, summary->>mt
      for (const [c, v] of q.ins) rows = rows.filter((r) => { const j = /^(\w+)->>(\w+)$/.exec(c); return v.includes(j ? (r[j[1]] || {})[j[2]] : r[c]); });
      if (q.op === 'delete' && rows.some((r) => r.owner === me && r.season && seasonAt(d, r.season) === 'voting')) return { data: null, error: { code: 'P0001', message: 'season_locked' } };
      if (q.op === 'delete') { const ids = new Set(rows.filter((r) => r.owner === me).map((r) => r.id)); d.rows = d.rows.filter((r) => !ids.has(r.id)); put(d); return { data: null, error: null }; }
      const cols = q.cols.split(',').map((c) => c.trim());
      const inSave = (c) => /^\w+:save(->\w+)*->>?\w+$/.test(c) && c.split(/:|->>?/); // alias:save->>field or alias:save->part->field, like the real one
      for (const [c, up] of q.ord.slice().reverse()) rows = rows.slice().sort((x, y) => (x[c] === y[c] ? 0 : (x[c] < y[c] ? -1 : 1) * (up ? 1 : -1))); // order and limit, like the real one
      if (q.lim) rows = rows.slice(0, q.lim);
      for (const c of cols) if (c !== '*' && !inSave(c) && !['id', 'owner', 'summary', 'public', 'updated_at', 'save', 'photo', 'season', ...(d.noLooks ? [] : ['featured'])].includes(c)) return { data: null, error: { code: '42703', message: 'column mountains.' + c + ' does not exist' } };
      const data = rows.map((r) => Object.fromEntries(cols.map((c) => { const j = inSave(c); return j ? [j[0], j.slice(2).reduce((o, k) => o?.[k], r.save) ?? null] : [c, r[c] ?? (c === 'photo' ? null : undefined)]; })));
      return { data: q.single ? data[0] || null : data, error: null };
    };
    const b = {
      select(c, o) { q.cols = c; q.head = !!(o && o.head); return b; }, gt(c, v) { q.gts.push([c, v]); return b; }, eq(c, v) { q.filters.push([c, v]); return b; }, in(c, v) { q.ins.push([c, v]); return b; }, is(c, v) { q.filters.push([c, v]); return b; },
      order(c, o) { q.ord.push([c, !(o && o.ascending === false)]); return b; }, limit(n) { q.lim = n; return b; },
      or(s) { if (/\.(is\.null|eq\.)/.test(s) && !/ilike/.test(s)) { q.ors.push(s.split(',').map((x) => { const [c, op, v] = x.split('.'); return [c, new RegExp(op === 'is' ? '^$' : `^${v}$`)]; })); return b; } /* status.is.null,status.eq.exploring */ q.ors.push([...s.matchAll(/(\w+)\.ilike\."([^"]*)"/g)].map(([, c, p]) => [c, new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '[^]*').replace(/_/g, '[^]') + '$', 'i')])); return b; }, // col.ilike."%word%",… (the forum's search)
      range(a, z) { q.rng = [a, z]; return b; },
      maybeSingle() { q.single = true; return b; }, upsert(o) { q.op = 'upsert'; q.obj = o; return b; }, update(o) { q.op = 'update'; q.obj = o; return b; }, delete() { q.op = 'delete'; return b; },
      insert(o) { q.op = 'insert'; q.obj = o; return b; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    return b;
  }
  window.supabase = { createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: sess() } }),
      signInAnonymously: async () => { const s = { user: mkUser('anon-' + Math.random().toString(36).slice(2, 8), true) }; setSess(s); listeners.forEach((f) => f('SIGNED_IN', s)); return { data: { session: s }, error: null }; },
      signOut: async () => { setSess(null); return { error: null }; },
      onAuthStateChange: (f) => { listeners.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
      linkIdentity: async () => ({ error: { message: 'no' } }), signInWithIdToken: async () => ({ error: { message: 'no' } }),
      signInWithOAuth: async () => ({ error: { message: 'no' } }), updateUser: async () => ({ error: null }), signInWithOtp: async () => ({ error: null }),
      resend: async () => ({ error: null }), resetPasswordForEmail: async () => ({ data: {}, error: null }),
      signInWithPassword: async () => ({ data: {}, error: { status: 400, message: 'Invalid login credentials' } }),
      refreshSession: async () => ({ data: { session: sess() }, error: null }),
    },
    from: (table) => query(table),
    // set_profile: signed-in players only; the name goes on all their resorts (blank while private)
    // Like the real client, rpc results can be filtered with .eq (e.g. social_counts for one resort).
    rpc: (fn, args) => {
      const N = (window.__rpcN = window.__rpcN || {}); N[fn] = (N[fn] || 0) + 1; // calls per function, for tests
      // .or('likes.gt.0,visits.gt.0') keeps rows matching any term. Like the real server, a list comes back at most
      // maxRows long (1,000 by default), after the filters.
      const sub = (r, f) => (Array.isArray(r.data) ? { ...r, data: r.data.filter(f) } : r);
      const any = (s) => (x) => s.split(',').some((t) => { const [c, op, n] = t.split('.'); return op === 'gt' && x[c] > +n; });
      const cap = (r) => (Array.isArray(r.data) ? { ...r, data: r.data.slice(0, db().maxRows || 1000) } : r);
      const filt = (p) => ({ eq: (k, v) => filt(p.then((r) => sub(r, (x) => x[k] === v))), in: (k, vs) => filt(p.then((r) => sub(r, (x) => vs.includes(x[k])))), or: (s) => filt(p.then((r) => sub(r, any(s)))),
        then: (res, rej) => p.then(cap).then(res, rej) });
      return filt(rpcCall(fn, args));
    },
  }) };
  async function rpcCall(fn, args) {
      const d = db(), me = uid();
      // Referral UI fixtures. Real authorization/qualification rules are tested in SQL.
      if (fn.startsWith('referral_') && d.referrals) {
        const r = d.referrals;
        if (r.offline) return { data: null, error: { message: 'network unavailable' } };
        if (fn === 'referral_accept') {
          (r.accepted || (r.accepted = {}))[me] ||= args.invite_code; put(d);
          return { data: { accepted: true }, error: null };
        }
        if (fn === 'referral_status') return { data: { available: true, signed_in: !(d.users[me] || {}).anon, ...(r.status || {}) }, error: null };
        if (fn === 'referral_balance') return { data: { mountain: args.mountain_id, credit: r.balances?.[args.mountain_id] || 0 }, error: null };
        if (fn === 'referral_claim') {
          const f = r.status.friends.find(f => f.id === args.invitation_id), row = d.rows.find(m => m.id === args.mountain_id && m.owner === me);
          if (!f || !f.qualified || !row) return { data: null, error: { message: 'friend_not_qualified' } };
          if (!f.claimed) {
            if (r.status.claimed >= 3) return { data: null, error: { message: 'referral_cap' } };
            f.claimed = true; r.status.claimed++;
            (r.balances || (r.balances = {}))[row.id] = (r.balances?.[row.id] || 0) + 100000;
            row.save.cash += 100000; row.save.clock.referralCredit = r.balances[row.id]; row.updated_at = new Date().toISOString(); // as the real one (statement_timestamp)
            r.claims = (r.claims || 0) + 1;
          }
          put(d);
          if (r.loseClaimResponse) return { data: null, error: { message: 'network response lost' } };
          return { data: { mountain: row.id, credit: r.balances[row.id], paid: true }, error: null };
        }
      }
      // delete_my_account, as supabase/account-delete.sql: signed-in players only; refused while an entry is being judged
      if (fn === 'delete_my_account') {
        const err = (m, hint) => ({ data: null, error: { code: 'P0001', message: m, hint } });
        if (!me || (d.users[me] || {}).anon) return err('sign_in_needed');
        if (d.rows.some((r) => r.owner === me && r.season && seasonAt(d, r.season) === 'voting')) return err('season_locked', '2027-01-01T00:00:00Z');
        if (!d.users[me]) return { data: { deleted: false }, error: null };
        const n = d.rows.filter((r) => r.owner === me).length;
        d.rows = d.rows.filter((r) => r.owner !== me); delete d.users[me]; (d.deleted || (d.deleted = [])).push(me); put(d);
        return { data: { deleted: true, resorts: n }, error: null };
      }
      // record_source: one row per account, kept from the first call (the real one also skips old accounts)
      if (fn === 'record_source') {
        if (!me) return { data: null, error: { code: '42501', message: 'not signed in' } };
        const src = d.sources || (d.sources = {});
        if (!src[me]) { src[me] = { ...args, src: String(args.src || '').toLowerCase() }; put(d); }
        return { data: true, error: null };
      }
      if (fn === 'social_counts') {
        return { data: d.rows.filter((r) => r.public || r.owner === me).map((r) => ({ mountain_id: r.id,
          likes: (d.likes || []).filter((l) => l.mountain_id === r.id).length, visits: (d.visits || []).filter((v) => v.mountain_id === r.id).length })), error: null };
      }
      if (fn === 'season_standings') { // as supabase/seasons.sql ranks them
        const yrs = 3, num = (v) => (typeof v === 'number' ? v : null);
        const e = d.rows.filter((r) => r.season === args.pid && r.public).map((r) => { const c = (r.summary && r.summary.cmp) || {};
          const w = (Array.isArray(c.years) ? c.years.slice(0, yrs) : []).filter((v) => typeof v === 'number');
          return { id: r.id, owner: r.owner, name: r.summary.name, guest: !!r.summary.guest, n: w.length, score: w.reduce((a, v) => a + v, 0), live: num(c.live),
            y: c.y, d: c.d, sum: !!c.sum, done: !!c.done, years: c.years, at: r.season_at, summary: r.summary }; });
        // a place needs a finished winter; ties go to whoever got there first; the rest follow unranked by this winter so far
        e.sort((a, b) => (b.n > 0) - (a.n > 0) || b.score - a.score || (a.n > 0 ? String(a.at).localeCompare(String(b.at)) : 0) || (b.live ?? -1e15) - (a.live ?? -1e15) || String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)));
        return { data: e.map(({ n, ...r }, i) => ({ rank: n > 0 ? i + 1 : null, ...r })), error: null };
      }
      if (fn === 'season_badges') { if (d.noPrize) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; slotsOf(d, me); put(d); return { data: (d.places || []).filter((p) => p.user === args.pid).map(({ user, ...p }) => p), error: null }; }
      if (fn === 'my_mountain_slots') { if (d.noPrize) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; const n = slotsOf(d, me); put(d); return { data: n, error: null }; }
      if (fn === 'season_vote') { // three votes each, signed-in players only, not your own, while voting
        const at = seasonAt(d, args.pid), V = d.votes || (d.votes = []);
        const err = (m) => ({ data: null, error: { code: 'P0001', message: m } });
        if (!me || (d.users[me] || {}).anon) return err('season_vote_signin');
        if (at !== 'voting') return err('season_vote_closed');
        if (args.pon) {
          const g = (d.gallery || []).find((r) => r.mountain_id === args.mid && r.season === args.pid), m = d.rows.find((r) => r.id === args.mid);
          if (!g || !m || !m.public) return err('season_vote_entry');
          if (g.owner === me) return err('season_vote_own');
          if (!V.some((v) => v.season === args.pid && v.voter === me && v.mountain_id === args.mid)) {
            if (V.filter((v) => v.season === args.pid && v.voter === me).length >= 3) return err('season_vote_full');
            V.push({ season: args.pid, voter: me, mountain_id: args.mid });
          }
        } else d.votes = V.filter((v) => !(v.season === args.pid && v.voter === me && v.mountain_id === args.mid));
        put(d); return { data: 3 - (d.votes || []).filter((v) => v.season === args.pid && v.voter === me).length, error: null };
      }
      if (fn === 'season_gallery_list') { // no totals or creators until the close
        const over = seasonAt(d, args.pid) === 'over', V = d.votes || [];
        const e = (d.gallery || []).filter((g) => g.season === args.pid).map((g) => ({ g, m: d.rows.find((r) => r.id === g.mountain_id) })).filter((x) => x.m && x.m.public)
          .map(({ g, m }) => ({ g, m, n: V.filter((v) => v.season === args.pid && v.mountain_id === g.mountain_id).length }));
        const rank = (n) => e.filter((x) => x.n > n).length + 1;
        if (over) e.sort((a, b) => b.n - a.n || String(a.g.updated_at).localeCompare(String(b.g.updated_at))); else e.sort((a, b) => String(a.g.updated_at).localeCompare(String(b.g.updated_at)));
        return { data: e.map(({ g, m, n }) => { const { creator, ...rest } = m.summary || {};
          return { id: g.mountain_id, name: (m.summary || {}).name, note: g.note, look: g.look, mine: g.owner === me, voted: V.some((v) => v.season === args.pid && v.voter === me && v.mountain_id === g.mountain_id),
            votes: over ? n : null, place: over ? rank(n) : null, creator: over ? creator : null, summary: over ? m.summary : rest }; }), error: null };
      }
      if (fn === 'busy_peek') { // your standing on one board, as supabase/board.sql works it out
        const bo = (mt) => (String(mt || '').startsWith('c:') ? 'custom' : mt || 'juniper');
        const b = d.rows.filter((r) => r.public && r.id !== args.me && r.summary && r.summary.name && !r.summary.sandbox && r.summary.busy != null && bo(r.summary.mt) === args.mt)
          .map((r) => ({ id: r.id, name: r.summary.name, best: r.summary.busy }));
        const mineOk = d.rows.some((r) => r.id === args.me && (r.public || r.owner === me));
        d.peeks = (d.peeks || 0) + 1; put(d);
        return { data: { n: b.length, ahead: b.filter((r) => r.best > (args.best || 0)).length, top: b.sort((x, y) => y.best - x.best).slice(0, 3),
          likes: mineOk ? (d.likes || []).filter((l) => l.mountain_id === args.me).length : 0, visits: mineOk ? (d.visits || []).filter((v) => v.mountain_id === args.me).length : 0 }, error: null };
      }
      // supabase/events.sql: a day played again keeps its latest result; anything else counts once
      if (fn === 'record_event') {
        if (!me || !['book', 'cancel', 'day'].includes(args.pwhat)) return { data: false, error: null };
        const L = d.eventLog || (d.eventLog = []), old = L.find((r) => r.player === me && r.k === args.pk);
        const row = { player: me, k: args.pk, at: new Date().toISOString(), mountain: args.pmountain, what: args.pwhat, type: args.ptype, size: args.psize, info: args.pinfo || {} };
        if (!old) L.push(row); else if (old.what === 'day') Object.assign(old, { info: row.info, at: row.at });
        put(d); return { data: true, error: null };
      }
      if (fn === 'record_guide_open') {
        if (!me || !['title', 'menu', 'footer'].includes(args.src)) return { data: false, error: null };
        const o = d.guideOpens || (d.guideOpens = []), day = new Date().toISOString().slice(0, 10);
        if (!o.some((r) => r.player === me && r.day === day && r.src === args.src)) o.push({ player: me, day, src: args.src });
        put(d); return { data: true, error: null };
      }
      if (fn === 'admin_guide_opens') { // as supabase/guide.sql: players who opened the guide, per day and place (no played counts here)
        const o = d.guideOpens || [], ps = (f) => new Set(o.filter(f).map((r) => r.player)).size, today = new Date().toISOString().slice(0, 10);
        const days = o.length ? [today].map((day) => ({ day, opened: ps((r) => r.day === day), title: ps((r) => r.day === day && r.src === 'title'), menu: ps((r) => r.day === day && r.src === 'menu'), footer: ps((r) => r.day === day && r.src === 'footer'), played: 0 })) : [];
        return { data: { since: o.length ? o.map((r) => r.day).sort()[0] : null, days, opened: ps(() => true), title: ps((r) => r.src === 'title'), menu: ps((r) => r.src === 'menu'), footer: ps((r) => r.src === 'footer'), played: 0 }, error: null };
      }
      if (fn === 'record_beta_tap') { // as supabase/beta.sql
        if (!me || !['seen', 'card', 'group', 'optin', 'install', 'hide'].includes(args.step) || !['android', 'desktop'].includes(args.device)) return { data: false, error: null };
        const o = d.betaTaps || (d.betaTaps = []), day = new Date().toISOString().slice(0, 10);
        if (!o.some((r) => r.player === me && r.day === day && r.step === args.step)) o.push({ player: me, day, step: args.step, device: args.device });
        put(d); return { data: true, error: null };
      }
      if (fn === 'admin_beta_taps') { // today only, both devices
        const o = d.betaTaps || [], today = new Date().toISOString().slice(0, 10), steps = ['seen', 'card', 'group', 'optin', 'install', 'hide'];
        const count = (dev, f) => Object.fromEntries([['device', dev], ...steps.map((st) => [st, new Set(o.filter((r) => r.device === dev && r.step === st && f(r)).map((r) => r.player)).size])]);
        return { data: { since: o.length ? o.map((r) => r.day).sort()[0] : null, total: ['android', 'desktop'].map((dev) => count(dev, () => true)),
          days: o.length ? ['android', 'desktop'].map((dev) => ({ day: today, ...count(dev, (r) => r.day === today) })) : [] }, error: null };
      }
      if (fn === 'record_board_open') {
        if (!me) return { data: false, error: null };
        const o = d.boardOpens || (d.boardOpens = []), day = new Date().toISOString().slice(0, 10);
        if (!o.some((r) => r.player === me && r.day === day && r.what === args.what)) o.push({ player: me, day, what: args.what });
        put(d); return { data: true, error: null };
      }
      // Resort of the day, as supabase/rotd.sql picks it (the draw is the newest-played fit, staff picks first, not random)
      if (/rotd/.test(fn) && d.noRotd) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
      const rotdToday = () => {
        const day = new Date().toISOString().slice(0, 10), L = d.rotd || (d.rotd = []), ago = (x) => (Date.parse(day) - Date.parse(x)) / 864e5;
        const cur = L.find((r) => r.day === day && !r.skipped);
        if (cur && d.rows.some((r) => r.id === cur.mountain_id && r.public)) return cur;
        if (cur) cur.skipped = true;
        const staff = new Set((d.featured || []).filter((f) => f.picked).map((f) => f.mountain_id));
        const fits = d.rows.filter((r) => { const m = r.summary || {}; return r.public && r.photo && Date.now() - Date.parse(r.updated_at || 0) < 7 * 864e5 && !m.sandbox && !m.guest && String(m.creator || '').trim() && String(m.name || '').trim()
          && (m.lifts || 0) >= 5 && (m.trails || 0) >= 10 && !/\bshit\b/i.test(m.name) && !L.some((x) => x.mountain_id === r.id && ago(x.day) < 30) && !L.some((x) => x.owner === r.owner && !x.skipped && ago(x.day) < 14); })
          .sort((a, b) => staff.has(b.id) - staff.has(a.id) || Date.parse(b.updated_at || 0) - Date.parse(a.updated_at || 0));
        const p = fits[0] || d.rows.filter((r) => staff.has(r.id) && r.public && r.summary && r.summary.name).sort((a, b) => L.some((x) => x.mountain_id === a.id && ago(x.day) < 30) - L.some((x) => x.mountain_id === b.id && ago(x.day) < 30))[0];
        if (!p) return null;
        const row = { id: L.length + 1, day, mountain_id: p.id, owner: p.owner, name: p.summary.name, staff: staff.has(p.id), skipped: false };
        L.push(row); return row;
      };
      if (fn === 'rotd_today') { const r = rotdToday(); put(d); return { data: r ? [{ day: r.day, mountain_id: r.mountain_id }] : [], error: null }; }
      // comments (supabase/comments.sql; one word stands in for match_clean's list)
      if (/^comment/.test(fn) && d.noComments) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
      const ownerOfTarget = (k, t) => (k === 'resort' ? (d.rows.find((r) => r.id === t && r.public) || {}).owner : k === 'mountain' ? ((d.shared || []).find((r) => r.id === t) || {}).owner : null);
      if (fn === 'comment_counts') {
        const by = new Map();
        for (const c of d.comments || []) if (!c.hidden) { const k = c.kind + ' ' + c.target, o = by.get(k) || { kind: c.kind, target: c.target, comments: 0, last_at: c.created_at }; o.comments++; if (c.created_at > o.last_at) o.last_at = c.created_at; by.set(k, o); }
        return { data: [...by.values()], error: null };
      }
      if (fn === 'comment_post') {
        const list = d.comments || (d.comments = []), boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        const n = ((d.profiles || {})[me] || {}).name;
        if (!n) return { data: null, error: { code: '22023', message: 'name_needed' } };
        const own = ownerOfTarget(args.pkind, args.ptarget);
        if (!own) return { data: null, error: { code: '22023', message: 'not_found' } };
        if ((d.commentsOff || []).some((o) => o.kind === args.pkind && o.target === args.ptarget)) return { data: null, error: { code: '42501', message: 'comments_off' } };
        const b = String(args.pbody || '').replace(/\s+/g, ' ').trim().slice(0, 280);
        if (!b) return { data: null, error: { code: '22023', message: 'empty' } };
        if (!boss && list.some((c) => c.user_id === me && Date.now() - Date.parse(c.created_at) < 20000)) return { data: null, error: { code: 'P0001', message: 'slow_down' } };
        if (!boss && /\bshit\b/i.test(b)) return { data: null, error: { code: '22023', message: 'not_friendly' } };
        const row = { id: list.reduce((a, c) => Math.max(a, c.id), 0) + 1, kind: args.pkind, target: args.ptarget, owner: own, user_id: me, name: n, body: b, hidden: false, created_at: new Date().toISOString() };
        list.push(row); put(d); return { data: row.id, error: null };
      }
      if (fn === 'comment_delete') {
        const c = (d.comments || []).find((x) => x.id === args.pid && !x.hidden), boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
        if (!me) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        if (!c) return { data: false, error: null };
        if (!boss && c.user_id !== me && c.owner !== me) return { data: null, error: { code: '42501', message: 'not_yours' } };
        c.hidden = true; put(d); return { data: true, error: null };
      }
      if (fn === 'comments_set_off') {
        const own = args.pkind === 'resort' ? (d.rows.find((r) => r.id === args.ptarget) || {}).owner : ((d.shared || []).find((r) => r.id === args.ptarget) || {}).owner;
        if (!me || own !== me) return { data: null, error: { code: '42501', message: 'not_yours' } };
        d.commentsOff = (d.commentsOff || []).filter((o) => !(o.kind === args.pkind && o.target === args.ptarget));
        if (args.poff) d.commentsOff.push({ kind: args.pkind, target: args.ptarget, owner: me });
        put(d); return { data: !!args.poff, error: null };
      }
      if (/^blog_/.test(fn) && d.noBlog) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
      if (fn === 'blog_tally') {
        const out = {}, at = (p) => out[p] || (out[p] = { reactions: {}, comments: 0 });
        for (const r of d.blogReactions || []) { const t = at(r.post).reactions; t[r.emoji] = (t[r.emoji] || 0) + 1; }
        for (const c of d.blogComments || []) if (!c.hidden) at(c.post).comments++;
        return { data: out, error: null };
      }
      if (fn === 'blog_comment') { // as supabase/blog.sql (one word stands in for match_clean's list)
        const list = d.blogComments || (d.blogComments = []), boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        const n = ((d.profiles || {})[me] || {}).name;
        if (!n) return { data: null, error: { code: '22023', message: 'name_needed' } };
        if (!/^[a-z0-9-]{1,60}$/.test(args.ppost || '')) return { data: null, error: { code: '22023', message: 'no_such_post' } };
        const b = String(args.pbody || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000);
        if (!b) return { data: null, error: { code: '22023', message: 'empty' } };
        if (!boss && list.some((c) => c.user_id === me && Date.now() - Date.parse(c.created_at) < 20000)) return { data: null, error: { code: 'P0001', message: 'slow_down' } };
        if (!boss && /\bshit\b/i.test(b)) return { data: null, error: { code: '22023', message: 'not_friendly' } };
        const row = { id: list.reduce((a, c) => Math.max(a, c.id), 0) + 1, post: args.ppost, user_id: me, name: n, body: b, dev: boss, hidden: false, created_at: new Date().toISOString() };
        list.push(row); put(d); return { data: row.id, error: null };
      }
      if (fn === 'blog_delete') {
        const c = (d.blogComments || []).find((x) => x.id === args.pid && !x.hidden), boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
        if (!me) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        if (!c || (c.user_id !== me && !boss)) return { data: false, error: null };
        c.hidden = true; put(d); return { data: true, error: null };
      }
      // the forum, as supabase/forum.sql (one word stands in for match_clean's list; the pace is checked for threads only)
      if (/^(forum_|admin_forum)/.test(fn) && d.noForum) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
      if (/^forum_|^admin_forum/.test(fn)) {
        args = args || {};
        const F = d.forum || (d.forum = { threads: [], replies: [], votes: [], reports: [] }), boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
        const no = (code, message) => ({ data: null, error: { code, message } }), now = new Date().toISOString();
        const tidy = (t, n) => String(t || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
        const writer = () => { if (!me || (d.users[me] || {}).anon) return [null, no('42501', 'sign_in_needed')]; const n = ((d.profiles || {})[me] || {}).name; return n ? [n] : [null, no('22023', 'name_needed')]; };
        if (/^admin_forum/.test(fn) && !boss) return no('42501', 'not allowed');
        if (fn === 'forum_reaction_counts') {
          const out = {}; for (const r of F.reacts || []) if ((args.pids || []).includes(r.thread_id)) { const o = out[r.thread_id] || (out[r.thread_id] = {}); o[r.emoji] = (o[r.emoji] || 0) + 1; }
          return { data: out, error: null };
        }
        if (fn === 'forum_post') {
          const [who, bad] = writer(); if (bad) return bad;
          if (!['blog', 'general', 'ideas', 'tips', 'bugs'].includes(args.pcat) || (args.pcat === 'blog' && !boss)) return no('22023', 'no_such_category');
          const t = String(args.ptitle || '').replace(/\s+/g, ' ').trim().slice(0, 80), b = tidy(args.pbody, boss ? 8000 : 2000);
          if (t.length < 3) return no('22023', 'title_short');
          if (!b) return no('22023', 'empty');
          let rs = null;
          if (args.presort) { rs = d.rows.find((r) => r.id === args.presort && r.public); if (!rs) return no('22023', 'not_found'); }
          if (!boss && F.threads.some((x) => x.user_id === me && Date.now() - Date.parse(x.created_at) < 60000)) return no('P0001', 'slow_down');
          if (!boss && /\bshit\b/i.test(t + ' ' + b)) return no('22023', 'not_friendly');
          const row = { id: F.threads.reduce((a, x) => Math.max(a, x.id), 0) + 1, cat: args.pcat, user_id: me, name: who, dev: boss, title: t, body: b,
            resort: rs ? rs.id : null, resort_name: rs ? (rs.summary || {}).name || 'A resort' : null, resort_mt: rs ? (rs.summary || {}).mt || null : null,
            status: args.pcat === 'ideas' ? 'exploring' : null, status_note: null, idea: null, post: null, pinned: false, locked: false, hidden: false, votes: 0, replies: 0, last_at: now, created_at: now };
          F.threads.push(row); put(d); return { data: row.id, error: null };
        }
        const th = F.threads.find((x) => x.id === +args.pthread && !x.hidden);
        if (fn === 'forum_reply') {
          const [who, bad] = writer(); if (bad) return bad;
          if (!th) return no('22023', 'not_found');
          if (th.locked && !boss) return no('42501', 'locked');
          const b = tidy(args.pbody, 1000); if (!b) return no('22023', 'empty');
          if (!boss && /\bshit\b/i.test(b)) return no('22023', 'not_friendly');
          let rs = null; // a resort to show (supabase/forum-reply-resort.sql): public and your own; d.noReplyResort: before that file
          if ('presort' in args && d.noReplyResort) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.forum_reply(pbody, presort, pthread)' } };
          if (args.presort) { rs = d.rows.find((r) => r.id === args.presort && r.public && r.owner === me); if (!rs) return no('22023', 'not_found'); }
          const row = { id: F.replies.reduce((a, x) => Math.max(a, x.id), 0) + 1, thread_id: th.id, user_id: me, name: who, dev: boss, body: b, hidden: false, created_at: now,
            resort: rs ? rs.id : null, resort_name: rs ? (rs.summary || {}).name || 'A resort' : null, resort_mt: rs ? (rs.summary || {}).mt || null : null };
          F.replies.push(row); th.replies++; th.last_at = now; put(d); return { data: row.id, error: null };
        }
        if (fn === 'forum_vote') {
          if (!me) return no('42501', 'sign_in_needed');
          if (!th) return no('22023', 'not_found');
          if (th.user_id === me) return no('42501', 'own_post');
          const has = F.votes.some((v) => v.thread_id === th.id && v.user_id === me);
          if (args.pon && !has) { F.votes.push({ thread_id: th.id, user_id: me }); th.votes++; }
          if (!args.pon && has) { F.votes = F.votes.filter((v) => !(v.thread_id === th.id && v.user_id === me)); th.votes = Math.max(0, th.votes - 1); }
          put(d); return { data: th.votes, error: null };
        }
        if (fn === 'forum_delete') {
          if (!me) return no('42501', 'sign_in_needed');
          const list = args.pkind === 'thread' ? F.threads : F.replies, x = list.find((r) => r.id === args.pid && !r.hidden);
          if (!x) return { data: false, error: null };
          if (x.user_id !== me && !boss) return no('42501', 'not_yours');
          x.hidden = true;
          if (args.pkind === 'reply') { const t = F.threads.find((y) => y.id === x.thread_id); if (t) t.replies = Math.max(0, t.replies - 1); }
          put(d); return { data: true, error: null };
        }
        if (fn === 'forum_mod') {
          if (!boss) return no('42501', 'not_allowed');
          const t = F.threads.find((x) => x.id === args.pid); if (!t) return no('22023', 'not_found');
          const p = args.pset || {};
          for (const k of ['pinned', 'locked', 'hidden', 'cat']) if (k in p) t[k] = p[k];
          if ('status' in p) t.status = p.status || null;
          if ('note' in p) t.status_note = String(p.note || '').trim().slice(0, 80) || null;
          put(d); return { data: { ...t }, error: null };
        }
        if (fn === 'admin_forum_reports') {
          const by = new Map();
          for (const r of F.reports) {
            const list = r.kind === 'thread' ? F.threads : r.kind === 'reply' ? F.replies : (d.blogComments || []), x = list.find((y) => y.id === r.target && !y.hidden); if (!x) continue;
            const k = r.kind + ':' + r.target, t = r.kind === 'thread' ? x : r.kind === 'reply' ? F.threads.find((y) => y.id === x.thread_id) : null;
            const o = by.get(k) || { kind: r.kind, target: r.target, reports: 0, reasons: [], name: x.name, body: x.body, created_at: x.created_at, thread_id: t ? t.id : null, thread_title: t ? t.title : null, post: x.post || null };
            o.reports++; if (r.reason) o.reasons.push(r.reason); by.set(k, o);
          }
          return { data: [...by.values()].sort((a, b) => b.reports - a.reports), error: null };
        }
        if (fn === 'admin_forum_keep') { const n = F.reports.length; F.reports = F.reports.filter((r) => !(r.kind === args.pkind && r.target === args.ptarget)); put(d); return { data: n - F.reports.length, error: null }; }
      }
      if (fn === 'roadmap_tally') {
        const out = {}; for (const r of d.votes || []) { const t = out[r.idea] || (out[r.idea] = { up: 0, down: 0 }); if (r.vote === 1) t.up++; else t.down++; }
        return { data: out, error: null };
      }
      // the owner's tools (stats.html): only the owner's email, as in the SQL
      const owner = ((sess() || {}).user || {}).email === 'phildbs@gmail.com';
      if (/^admin_/.test(fn) && !owner) return { data: null, error: { code: '42501', message: 'not allowed' } };
      if (fn === 'admin_stats') return { data: { generated: new Date().toISOString(), per_day: [], visitors: 3, started: 2, built_lift: 1, opened: 1, goals3: 0, season2: 0, mountains: 1, mountains_built: 1, by_mountain: [], by_mountain_built: [], top: [], top_built: [], new_24h: 1, new_7d: 2, played_24h: 1, played_7d: 1, signed_in: 1, invited_joined: 0, feedback: [], feedback_count: 0 }, error: null };
      if (fn === 'admin_seasons') { // as supabase/seasons.sql builds it (d.users[id].fresh: the account was new when it joined)
        const V = (d.votes || []).filter((v) => v.season === args.pid);
        const E = d.rows.filter((r) => r.season === args.pid).map((r) => { const c = (r.summary && r.summary.cmp) || {}, s = r.summary || {}, w = Array.isArray(c.years) ? c.years.filter((v) => typeof v === 'number') : [];
          return { id: r.id, name: s.name, creator: s.creator, player: null, guest: !!(d.users[r.owner] || {}).anon, public: !!r.public, run: c.run || 1, y: c.y, d: c.d, sum: c.sum, done: c.done, years: c.years, when: s.when,
            score: w.reduce((a, v) => a + v, 0), live: c.live ?? null, winters: Array.isArray(c.years) ? c.years.length : 0, cash: s.cash, lifts: s.lifts, trails: s.trails, buildings: s.buildings, new: !!(d.users[r.owner] || {}).fresh,
            guests_total: s.totalVisitors, joined: r.season_joined || r.season_at, scored: r.season_at, updated: r.updated_at || r.season_at, gv: null, pc: (d.gallery || []).some((g) => g.mountain_id === r.id), votes: V.filter((v) => v.mountain_id === r.id).length }; });
        E.sort((a, b) => b.score - a.score || String(a.scored).localeCompare(String(b.scored)));
        const count = (f) => E.filter(f).length, by = (k) => E.reduce((o, e) => ((o[k(e)] = (o[k(e)] || 0) + 1), o), {}), S = seasonsOf(d)[args.pid];
        return { data: { season: S ? { id: args.pid, ...seasonRow(args.pid, S) } : null,
          totals: { entries: E.length, public: count((e) => e.public), guests: count((e) => e.guest), active_24h: E.length, joined_24h: E.length, restarted: count((e) => e.run > 1), winters: by((e) => e.winters), years: by((e) => e.y || 1),
            built: count((e) => e.lifts > 0), gallery: count((e) => e.pc), votes: V.length, voters: new Set(V.map((v) => v.voter)).size }, entries: E }, error: null };
      }
      if (fn === 'admin_map_vote') { // as supabase/map-vote-stats.sql (d.oldMapVote: before it's run; d.noMapVote: before season-stats.sql); at: when it was cast
        if (d.noMapVote) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_map_vote' } };
        const all = (d.votes || []).filter((v) => v.idea === args.pidea), late = (v) => v.at && Date.parse(v.at) >= Date.parse(args.pcloses), ok = all.filter((v) => !late(v)), anon = (v) => !!(d.users[v.user_id] || {}).anon;
        return { data: { votes: [...new Set(ok.map((v) => v.vote))].map((vote) => { const L = ok.filter((v) => v.vote === vote); return { vote, n: L.length, guests: L.filter(anon).length, empty: L.filter((v) => anon(v) && !d.rows.some((r) => r.owner === v.user_id)).length }; }), late: all.length - ok.length,
          ...(d.oldMapVote ? {} : { list: ok.map((v) => ({ t: v.at || new Date().toISOString(), v: v.vote, g: anon(v), f: d.rows.some((r) => r.owner === v.user_id && r.season) })).sort((x, y) => x.t.localeCompare(y.t)), players: d.votePlayers || 0, voted: ok.length }) }, error: null };
      }
      if (fn === 'admin_rotd') return { data: { eligible: 1, days: (d.rotd || []).slice().reverse().map((x) => ({ ...x, creator: ((d.rows.find((r) => r.id === x.mountain_id) || {}).summary || {}).creator || null, public: d.rows.some((r) => r.id === x.mountain_id && r.public) })) }, error: null };
      if (fn === 'admin_rotd_skip') { const day = new Date().toISOString().slice(0, 10); for (const x of d.rotd || []) if (x.day === day) x.skipped = true; const r = rotdToday(); put(d); return { data: r ? r.mountain_id : null, error: null }; }
      if (fn === 'admin_events' || fn === 'admin_events_log' || fn === 'admin_event_saves') {
        // noEvents: before events.sql; oldEvents: before the Dec 4 split, only the all-in-one admin_events
        if (d.noEvents || (d.oldEvents && fn !== 'admin_events')) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${fn}` } };
        const l = d.eventLog || [], dd = l.filter((r) => r.what === 'day'), by = (w) => l.filter((r) => r.what === w), uniq = (a) => new Set(a.map((r) => r.player)).size;
        const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null), gr = (k) => dd.filter((r) => r.info.grade === k).length;
        const types = [...new Set(l.map((r) => r.type))].map((type) => { const L = l.filter((r) => r.type === type), b = L.filter((r) => r.what === 'book'), D = L.filter((r) => r.what === 'day');
          return { type, bookings: b.length, cancels: L.filter((r) => r.what === 'cancel').length, local: b.filter((r) => r.size === 0).length, regional: b.filter((r) => r.size === 1).length, big: b.filter((r) => r.size === 2).length,
            days: D.length, score: avg(D.map((r) => r.info.score)), poor: D.filter((r) => r.info.grade === 'Poor').length, guests: avg(D.map((r) => r.info.guests)), notice: avg(b.map((r) => r.info.notice)), cover: D.filter((r) => r.info.cover).length }; });
        const keys = [...new Set(dd.flatMap((r) => Object.keys(r.info.pen || {})))];
        const checks = keys.map((key) => { const f = dd.filter((r) => (r.info.pen || {})[key] >= 3); return { key, failed: f.length, pts: avg(f.map((r) => r.info.pen[key])) }; }).sort((a, b) => b.failed - a.failed);
        const today = new Date().toISOString().slice(0, 10), nameOf = (id) => ((d.rows.find((r) => r.id === id) || {}).summary || {}).name;
        const clocks = d.rows.map((r) => (r.save || {}).clock).filter((c) => c && !c.sandbox), held = clocks.flatMap((c) => (c.eventsHeld || {}).types || []);
        const ahead = clocks.flatMap((c) => c.events || (c.event ? [c.event] : [])), aheadBy = {};
        for (const e of ahead) { const k = e.type + ':' + (e.size ?? 1); aheadBy[k] = (aheadBy[k] || 0) + 1; }
        const saves = { resorts: clocks.length, held: clocks.filter((c) => ((c.eventsHeld || {}).types || []).length).length, types: Object.fromEntries([...new Set(held)].map((t) => [t, held.filter((x) => x === t).length])),
            ahead: Object.entries(aheadBy).map(([k, n]) => ({ type: k.split(':')[0], size: +k.split(':')[1], n })),
            traditions: [] };
        if (fn === 'admin_event_saves') return { data: saves, error: null };
        const log = { days: args.days, since: l.length ? l[0].at : null, played: 3,
          totals: { bookings: by('book').length, bookers: uniq(by('book')), cancels: by('cancel').length, days: dd.length, hosts: uniq(dd) },
          grades: { great: gr('Great'), good: gr('Good'), poor: gr('Poor'), score: avg(dd.map((r) => r.info.score)) }, by_type: types, checks,
          per_day: [{ day: today, bookings: by('book').length, held: dd.length, players: uniq(l) }],
          recent: dd.slice().reverse().slice(0, 40).map((r) => ({ at: r.at, mountain: r.mountain, name: nameOf(r.mountain) || null, public: !!(d.rows.find((m) => m.id === r.mountain) || {}).public, type: r.type, size: r.size, grade: r.info.grade, score: r.info.score, guests: r.info.guests, miss: r.info.miss })),
        };
        return { data: fn === 'admin_events' ? { ...log, saves } : log, error: null };
      }
      if (fn === 'admin_comments') {
        if (d.noComments) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_comments' } };
        const up = (d.comments || []).filter((c) => !c.hidden), reps = d.commentReports || [];
        const nameOf = (c) => (c.kind === 'resort' ? ((d.rows.find((r) => r.id === c.target) || {}).summary || {}).name : ((d.shared || []).find((r) => r.id === c.target) || {}).name) || null;
        const list = up.map((c) => ({ id: c.id, kind: c.kind, target: c.target, name: c.name, user_id: c.user_id, body: c.body, created_at: c.created_at, target_name: nameOf(c),
          reports: reps.filter((r) => r.comment_id === c.id).length, reasons: reps.filter((r) => r.comment_id === c.id && r.reason).map((r) => r.reason) }))
          .sort((a, b) => b.reports - a.reports || b.id - a.id);
        return { data: { totals: { comments: up.length, comments_7d: up.length, writers: new Set(up.map((c) => c.user_id)).size, hidden: (d.comments || []).length - up.length,
          reports: reps.filter((r) => up.some((c) => c.id === r.comment_id)).length, off: (d.commentsOff || []).length, likes_7d: (d.likes || []).length }, comments: list }, error: null };
      }
      if (fn === 'admin_mountain_names') { // as supabase/mountain-names-admin.sql: custom mountains with a lift, by name
        const R = d.rows.filter((r) => String((r.summary || {}).mt || '').startsWith('c:') && (r.summary.lifts || 0) > 0), by = {};
        for (const r of R) by[r.summary.mt] = (by[r.summary.mt] || 0) + 1;
        const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 40).map(([mt, n]) => { const S = (d.shared || []).find((m) => m.id === mt);
          return { mt, n, shared: !!S, name: S ? S.name : ((R.find((r) => r.summary.mt === mt && r.save && r.save.map) || {}).save || {}).map?.name || null }; });
        return { data: { total: R.length, kinds: Object.keys(by).length, top }, error: null };
      }
      if (fn === 'admin_mountains') { // as supabase/mountain-stats.sql, once d.mtStats is set
        if (!d.mtStats) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const S = (r) => r.summary || {}, H = (t, a, b = 0) => { const h = (Date.now() - new Date(t || 0)) / 36e5; return h < a && h >= b; }, by = {}, sh = {};
        for (const r of d.rows) { const s = S(r); if (s.sandbox) continue; const mt = String(s.mt || ''), k = mt.startsWith('c:') ? 'c:' : mt, g = by[k] || (by[k] = { mt: k, n: 0, built: 0, second: 0, week: 0, new: 0, prev: 0 }), b = s.lifts > 0;
          g.n++; g.built += b; g.second += b && s.season >= 2; g.week += H(r.updated_at, 168); g.new += H(r.created_at, 168); g.prev += H(r.created_at, 336, 168);
          const pg = (d.shared || []).find((m) => m.id === mt || (m.vers || []).some((v) => v.id === mt)); if (pg) { const x = sh[pg.id] || (sh[pg.id] = { built: 0, week: 0 }); x.built += b; x.week += H(r.updated_at, 168); } }
        return { data: { list: Object.values(by).sort((a, b) => b.week - a.week || b.n - a.n), shared: sh }, error: null };
      }
      if (fn === 'admin_shared_mountains' || fn === 'admin_shared_remove') {
        if (d.noSharedAdmin) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        if (fn === 'admin_shared_remove') { const n = (d.shared || []).length; d.shared = (d.shared || []).filter((m) => m.id !== args.pid); for (const k of ['sLikes', 'sRatings', 'sReports']) d[k] = (d[k] || []).filter((r) => r.mountain_id !== args.pid); put(d); return { data: d.shared.length < n, error: null }; }
        const of = (k, id) => (d[k] || []).filter((r) => r.mountain_id === id), sh = d.shared || [], on = (m, r) => { const mt = (r.summary || {}).mt; return mt === m.id || (m.vers || []).some((v) => v.id === mt); }; // on any version of it
        const list = sh.map((m) => { const rs = of('sRatings', m.id); return { id: m.id, name: m.name, creator: m.creator, owner: m.owner, created_at: m.created_at, vertical: m.vertical, allow_copy: m.allow_copy, descr: m.descr || null, hidden: !!m.hidden, updated_at: m.updated_at || null, versions: 1 + (m.vers || []).length,
          likes: of('sLikes', m.id).length, ratings: rs.length, rating: rs.length ? Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10 : null,
          resorts: d.rows.filter((r) => on(m, r)).length, reports: of('sReports', m.id).length, reasons: of('sReports', m.id).map((r) => r.reason).filter(Boolean) }; })
          .sort((a, b) => b.reports - a.reports || String(b.created_at).localeCompare(String(a.created_at)));
        return { data: { totals: { shared: sh.length, makers: new Set(sh.map((m) => m.owner)).size, shared_7d: sh.length, likes: (d.sLikes || []).length, ratings: (d.sRatings || []).length, stars: null,
          hand_resorts: d.rows.filter((r) => String((r.summary || {}).mt || '').startsWith('c:m')).length, hand_resorts_built: 0, shared_resorts: d.rows.filter((r) => sh.some((m) => on(m, r))).length,
          reports: (d.sReports || []).length }, mountains: list }, error: null };
      }
      // supabase/stats-tabs.sql, only for a scenario that sets d.statsTabs (without it: before it's run). d.statsTabs holds
      // the answers of the parts that only read; marks, resorts and the week's saves are worked out as the SQL does.
      if (['admin_mark', 'admin_marks', 'admin_saves_part', 'admin_error_list', 'admin_forum', 'admin_resorts', 'admin_week', 'admin_speed'].includes(fn)) {
        const T = d.statsTabs; if (!T) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const M = T.marks || (T.marks = []), marked = (k, key) => M.find((m) => m.kind === k && m.key === String(key));
        const va = (v) => String(v || '0').split('.').map(Number), newer = (a, b) => { const x = va(a), y = va(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
        if (fn === 'admin_mark') { T.marks = M.filter((m) => !(m.kind === args.pkind && m.key === args.pkey)); if (args.pon) T.marks.push({ kind: args.pkind, key: args.pkey, ver: args.pver || null, at: new Date().toISOString() }); put(d); return { data: args.pon, error: null }; }
        if (fn === 'admin_marks') return { data: Object.fromEntries(M.filter((m) => m.kind === args.pkind).map((m) => [m.key, m.ver || ''])), error: null };
        if (fn === 'admin_week' || fn === 'admin_speed') return { data: fn === 'admin_week' ? T.week : T.speed, error: null };
        if (fn === 'admin_forum') return { data: { ...T.forum, waiting: T.forum.waiting.filter((t) => { const m = marked('thread', t.id); return !m || t.at > m.at; }) }, error: null };
        if (fn === 'admin_error_list') return { data: { ...T.errors, list: T.errors.list.map((g) => { const m = marked('error', g.message); return { ...g, marked_ver: m ? m.ver : null, marked_at: m ? m.at : null, fixed: !!m && !(g.last_seen > m.at && newer(g.newest, m.ver)) }; }) }, error: null };
        if (fn === 'admin_saves_part') {
          T.partCalls = (T.partCalls || 0) + 1; if (T.failPart === args.ppart) { T.failPart = null; put(d); return { data: null, error: { message: 'canceling statement due to statement timeout' } }; } put(d);
          const R = d.rows.filter((r, i) => i % args.pparts === args.ppart && r.save && r.save.clock && !r.save.clock.sandbox), W = (r, k) => [...new Set((((r.save.world || {})[k]) || []).map((x) => x.type))], tally = (l) => l.reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {});
          const held = R.map((r) => ((r.save.clock.eventsHeld || {}).types) || []), built = R.filter((r) => W(r, 'lifts').length);
          return { data: { resorts: R.length, built: built.length, held: held.filter((h) => h.length).length, types: tally(held.flat()), ahead: tally(R.flatMap((r) => r.save.clock.events || (r.save.clock.event ? [r.save.clock.event] : [])).map((e) => `${e.type}:${e.size ?? 1}`)),
            trad: {}, lifts: tally(built.flatMap((r) => W(r, 'lifts'))), buildings: tally(built.flatMap((r) => W(r, 'buildings'))) }, error: null };
        }
        const q = (args.pq || '').toLowerCase(), key = { name: (s) => (s.name || '').toLowerCase(), mt: (s) => s.mt || '', lifts: (s) => s.lifts, trails: (s) => s.trails, cash: (s) => s.cash }[args.psort] || (args.psort === 'updated_at' ? (s, r) => +new Date(r.updated_at) : (s) => s.bestGuests || 0);
        const L = d.rows.filter((r) => (r.summary || {}).lifts > 0 && (!args.phours || Date.now() - new Date(r.updated_at) < args.phours * 36e5) && (!q || (r.summary.name || '').toLowerCase().includes(q) || (r.summary.creator || '').toLowerCase().includes(q)))
          .sort((a, b) => { const x = key(a.summary, a), y = key(b.summary, b); return (x < y ? -1 : x > y ? 1 : 0) * (args.pdesc ? -1 : 1); });
        return { data: { total: L.length, rows: L.slice(0, args.plim).map((r) => ({ id: r.id, public: r.public, season: r.season || null, player: null, creator: r.summary.creator || null, name: r.summary.name, mt: r.summary.mt, when: r.summary.when, lifts: r.summary.lifts, trails: r.summary.trails, best_guests: r.summary.bestGuests || 0, cash: r.summary.cash || 0, updated_at: r.updated_at, featured: false })) }, error: null };
      }
      if (fn === 'admin_retention' && d.retention) return { data: d.retention, error: null };
      if (fn === 'admin_errors' && d.statsTabs) return { data: d.statsTabs.errorTotals, error: null };
      if (fn === 'admin_sources' && d.srcStats) return { data: { since: '2026-10-01T00:00:00Z', unrecorded: 0, groups: d.srcStats[args.days ?? 'all'] || [] }, error: null }; // a test's own numbers, by days
      if (['admin_errors', 'admin_reactions', 'admin_players', 'admin_feedback', 'admin_retention', 'admin_funnel', 'admin_sources', 'admin_board_opens'].includes(fn)) return { data: null, error: { message: 'no function ' + fn } };
      if (fn.startsWith('admin_match') || fn.startsWith('admin_chat')) {
        const m = d.match || (d.match = {}), L = m.lobbies || (m.lobbies = []);
        if (fn === 'admin_match_lobby') {
          const t = new Date(args.pstarts); const r = new Date(Math.ceil(t.getTime() / 1800000) * 1800000);
          const row = { id: 'L' + (L.length + 1), name: args.pname, map: args.pmap || 'match', slots: args.pslots, starts_at: r.toISOString(), days: args.pdays, day_minutes: 30, status: 'open', day: 0, prize: args.pprize || args.pname + ' champion', flag: false, computers: true, keep_profit: true, late_days: null, late_bonus: 15000, late_bonus_cap: 1000000 };
          L.push(row); put(d); return { data: row.id, error: null };
        }
        if (fn === 'admin_match_settings') { const l = L.find((x) => x.id === args.lid); if (l) { if (args.pcomputers != null) l.computers = args.pcomputers; if (args.pkeep != null) l.keep_profit = args.pkeep; if (args.plate_days != null) l.late_days = args.plate_days; } put(d); return { data: null, error: null }; }
        if (fn === 'admin_match_flag') { const l = L.find((x) => x.id === args.lid); if (!l) return { data: null, error: { message: 'no such lobby' } }; l.flag = !!args.pflag; put(d); return { data: null, error: null }; }
        if (fn === 'admin_match_late') { const l = L.find((x) => x.id === args.lid); if (!l) return { data: null, error: { message: 'no such lobby' } }; l.late = args.plate !== false; put(d); return { data: null, error: null }; }
        if (fn === 'admin_match_seasons') { if (d.noOfficialSeasons) return { data: null, error: { message: 'Could not find the function public.admin_match_seasons' } }; const l = L.find((x) => x.id === args.lid && x.status === 'open'); if (!l) return { data: null, error: { message: 'only a lobby that hasn\'t started' } }; l.seasons = args.pseasons; l.days = 168 + (args.pseasons - 1) * 195; put(d); return { data: null, error: null }; }
        if (fn === 'admin_match_turn') { const l = L.find((x) => x.id === args.lid && x.status === 'open'); if (!l) return { data: null, error: { message: 'only a lobby that hasn\'t started' } }; l.day_minutes = args.pminutes; put(d); return { data: null, error: null }; }
        if (fn === 'admin_match_stats') return m.stats ? { data: m.stats, error: null } : { data: null, error: { message: 'Could not find the function public.admin_match_stats(tz)' } };
        if (fn === 'admin_match_close') { const l = L.find((x) => x.id === args.lid); if (l) l.status = 'closed'; put(d); return { data: null, error: null }; }
        const msgs = m.messages || [], reps = m.reports || [];
        if (fn === 'admin_chat_reports') return { data: msgs.filter((x) => reps.some((r) => r.message_id === x.id)).map((x) => ({ message: x.id, lobby: (L.find((l) => l.id === x.lobby_id) || {}).name, name: x.name, author: x.user_id, body: x.body, hidden: !!x.hidden, reports: reps.filter((r) => r.message_id === x.id).length, reasons: [] })), error: null };
        if (fn === 'admin_chat_hide') { const x = msgs.find((y) => y.id === args.mid); if (x) x.hidden = args.hide !== false; put(d); return { data: null, error: null }; }
        if (fn === 'admin_chat_ban') { (m.bans || (m.bans = [])).push({ user_id: args.uid, days: args.days }); put(d); return { data: null, error: null }; }
      }
      if (fn === 'match_say') {
        const m = d.match || (d.match = {}), L = (m.lobbies || []).find((l) => l.id === args.lid), list = m.messages || (m.messages = []);
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign in to chat' } };
        if (!L || !['open', 'running'].includes(L.status)) return { data: null, error: { message: 'this chat is closed' } };
        const b = String(args.msg || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        if (!b) return { data: null, error: { message: 'write something first' } };
        if (list.some((x) => x.user_id === me && Date.now() - Date.parse(x.created_at) < 10000)) return { data: null, error: { message: 'slow down a little' } };
        if (/\bshit\b/i.test(b)) return { data: null, error: { message: 'please keep it friendly' } };
        const p = (m.players || []).find((x) => x.lobby_id === L.id && x.user_id === me), prof = (d.profiles || {})[me];
        const row = { id: (list.reduce((a, x) => Math.max(a, x.id), 0) || 0) + 1, lobby_id: L.id, user_id: me, slot: p ? p.slot : null, name: p ? p.resort_name : prof && prof.public ? prof.name : 'Spectator', body: b, kind: 'chat', day: L.day, hidden: false, created_at: new Date().toISOString() };
        list.push(row); put(d); return { data: row.id, error: null };
      }
      // Player matches and passwords (supabase/match-custom.sql). Passwords stay in m.keys, which no select reads.
      // match_create_on (supabase/match-maps.sql): the same, on a mountain, with its own number of resorts
      if (fn === 'match_create_on') {
        // (Willow Valley: supabase/match-valley.sql; d.noValley stands for a database it hasn't been run on yet)
        if (!['match', 'ridge', ...(d.noValley ? [] : ['valley'])].includes(args.pmap)) return { data: null, error: { message: 'pick one of the mountains' } };
        if (args.pmap === 'match' && ![2, 3].includes(args.pslots)) return { data: null, error: { message: 'a match on Crown Peak has 2 or 3 resorts' } };
        if (args.pmap === 'ridge' && ![2, 3, 4].includes(args.pslots)) return { data: null, error: { message: 'a match on Ridgeline has 2 to 4 resorts' } };
        if (args.pmap === 'valley' && ![2, 3, 4].includes(args.pslots)) return { data: null, error: { message: 'a match on Willow Valley has 2 to 4 resorts' } };
      }
      if (fn === 'match_create' || fn === 'match_create_on') {
        const m = d.match || (d.match = {}), L = m.lobbies || (m.lobbies = []), pw = String(args.ppassword || '').trim();
        if (fn === 'match_create' && ![2, 3].includes(args.pslots)) return { data: null, error: { message: 'a match has 2 or 3 resorts' } };
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign in to play multiplayer' } };
        if (/\bshit\b/i.test(args.pname || '')) return { data: null, error: { message: 'please pick a friendlier match name' } };
        // 1, 2 or 3 seasons (supabase/match-seasons.sql); d.oneSeason stands in for the database before that file is run
        if (d.oneSeason ? args.pdays !== 168 : ![168, 363, 558].includes(args.pdays)) return { data: null, error: { message: d.oneSeason ? 'a match lasts one whole season (168 days)' : 'a match lasts 1, 2 or 3 whole seasons (168, 363 or 558 days)' } };
        if (!(d.slowTurns ? [10, 15, 30] : [5, 10, 15, 30]).includes(args.pminutes)) return { data: null, error: { message: d.slowTurns ? 'a turn is 10, 15 or 30 minutes' : 'a turn is 5, 10, 15 or 30 minutes' } }; // d.slowTurns: before match-fast-turns.sql
        if (pw && (pw.length < 4 || pw.length > 30)) return { data: null, error: { message: 'a password is 4 to 30 characters' } };
        if (L.some((l) => l.created_by === me && l.kind === 'custom' && ['open', 'running'].includes(l.status))) return { data: null, error: { message: 'you already have a match of your own on: wait for it to finish, or cancel it before it starts' } };
        const row = { id: 'C' + (L.length + 1), name: String(args.pname).replace(/\s+/g, ' ').trim(), map: args.pmap || 'match', slots: args.pslots, starts_at: new Date(Math.ceil(Date.parse(args.pstarts) / 60000) * 60000).toISOString(), days: args.pdays, day_minutes: args.pminutes, status: 'open', day: 0, prize: null, flag: false, computers: args.pcomputers !== false, keep_profit: true, late_days: null, late_bonus: 15000, late_bonus_cap: 1000000, kind: 'custom', created_by: me, locked: !!pw, late: true, ...(d.oneSeason ? {} : { seasons: { 363: 2, 558: 3 }[args.pdays] || 1 }) };
        L.push(row); if (pw) (m.keys || (m.keys = {}))[row.id] = pw;
        (m.players || (m.players = [])).push({ lobby_id: row.id, slot: 0, user_id: me, resort_name: String(args.rname || 'My Resort').slice(0, 40) });
        put(d); return { data: row.id, error: null };
      }
      if (fn === 'match_options') {
        const m = d.match || (d.match = {}), l = (m.lobbies || []).find((x) => x.id === args.lid && x.created_by === me && x.status === 'open');
        if (!l) return { data: null, error: { message: 'only the player who made a match can change it, before it starts' } };
        if (args.pcomputers != null) l.computers = args.pcomputers; if (args.plate != null) l.late = args.plate; put(d); return { data: null, error: null };
      }
      if (fn === 'match_cancel') {
        const m = d.match || (d.match = {}), l = (m.lobbies || []).find((x) => x.id === args.lid && x.created_by === me && x.status === 'open');
        if (!l) return { data: null, error: { message: 'only the player who made a match can cancel it, before it starts' } };
        l.status = 'closed'; put(d); return { data: null, error: null };
      }
      if (fn === 'match_record_more') {
        const P = (d.match || {}).players || [];
        return { data: [{ rescued: P.filter((p) => (p.claimed_by || []).includes(args.uid)).length, abandoned: new Set(P.filter((p) => (p.left_by || []).includes(args.uid)).map((p) => p.lobby_id)).size }], error: null };
      }
      if (fn === 'match_record') {
        const m = d.match || {}, mine = (m.players || []).filter((p) => p.user_id === args.uid && ((m.lobbies || []).find((l) => l.id === p.lobby_id) || {}).status === 'finished');
        const real = (lid) => (m.players || []).filter((p) => p.lobby_id === lid && p.user_id).length;
        return { data: [{ played: mine.length, won: mine.filter((p) => p.place === 1 && real(p.lobby_id) >= 2).length }], error: null };
      }
      // Leaving a running match and claiming a left resort (supabase/match-abandon.sql)
      if (fn === 'match_abandon') {
        const m = d.match || (d.match = {}), L = (m.lobbies || []).find((l) => l.id === args.lid), p = (m.players || []).find((q) => q.lobby_id === args.lid && q.user_id === me);
        if (!L || L.status !== 'running') return { data: null, error: { message: 'this match isn\'t running' } };
        if (!me || !p) return { data: null, error: { message: 'you\'re not in this match' } };
        Object.assign(p, { user_id: null, abandoned: true, rescue_due: false, left_by: [...(p.left_by || []), me] }); put(d); return { data: p.slot, error: null };
      }
      if (fn === 'match_claim' || fn === 'match_claim_key') {
        const m = d.match || (d.match = {}), L = (m.lobbies || []).find((l) => l.id === args.lid), P = m.players || [], p = P.find((q) => q.lobby_id === args.lid && q.slot === args.pslot);
        const want = (m.keys || {})[args.lid];
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign in to play multiplayer' } };
        if (!L || L.status !== 'running') return { data: null, error: { message: 'this match isn\'t running' } };
        if (L.day > Math.floor(L.days * 3 / 4)) return { data: null, error: { message: 'it\'s too late to claim a resort in this match' } };
        if (P.some((q) => q.lobby_id === L.id && q.user_id === me)) return { data: null, error: { message: 'already in this match' } };
        if (want && String(args.pkey || '').trim() !== want) return { data: null, error: { message: 'that password isn\'t right' } };
        if (P.some((q) => q.lobby_id === L.id && (q.left_by || []).includes(me))) return { data: null, error: { message: 'you left this match, so you can\'t claim a resort in it' } };
        if (!p || p.user_id || !p.abandoned) return { data: null, error: { message: 'that resort isn\'t free to claim any more' } };
        Object.assign(p, { user_id: me, resort_name: String(args.rname).slice(0, 40), joined_day: L.day, abandoned: false, rescue_due: !p.rescued, rescued: true, claimed_by: [...(p.claimed_by || []), me] }); put(d);
        return { data: p.slot, error: null };
      }
      if (fn === 'match_join_key' || fn === 'match_join_late_key' || ((fn === 'match_join' || fn === 'match_join_late') && ((d.match || {}).keys || {})[args.lid])) {
        const want = ((d.match || {}).keys || {})[args.lid];
        if (want && String(args.pkey || '').trim() !== want) return { data: null, error: { message: 'that password isn\'t right' } };
        fn = fn.replace('_key', '');
      }
      if (fn === 'match_join_late') { // take over a computer resort, or an empty slice, before the cut-off
        const m = d.match || (d.match = {}), L = (m.lobbies || []).find((l) => l.id === args.lid), P = m.players || (m.players = []);
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign in to play multiplayer' } };
        if (!L || L.status !== 'running') return { data: null, error: { message: 'this match isn\'t running' } };
        if (L.late === false) return { data: null, error: { message: 'this match doesn\'t take late joiners' } };
        if (L.day > (L.late_days ?? Math.floor(L.days / 4))) return { data: null, error: { message: 'it\'s too late to join this match' } };
        if (P.some((p) => p.lobby_id === L.id && p.user_id === me)) return { data: null, error: { message: 'already in this match' } };
        const comp = P.find((p) => p.lobby_id === L.id && !p.user_id && !p.abandoned);
        if (comp) { Object.assign(comp, { user_id: me, resort_name: String(args.rname).slice(0, 40), joined_day: L.day }); put(d); return { data: comp.slot, error: null }; }
        const free = [...Array(L.slots).keys()].filter((s) => !P.some((p) => p.lobby_id === L.id && p.slot === s));
        if (!free.length) return { data: null, error: { message: 'this match is full' } };
        P.push({ lobby_id: L.id, slot: free[0], user_id: me, resort_name: String(args.rname).slice(0, 40), joined_day: L.day }); put(d);
        return { data: free[0], error: null };
      }
      if (fn === 'match_join' || fn === 'match_leave') {
        const m = d.match || (d.match = {}), L = (m.lobbies || []).find((l) => l.id === args.lid), P = m.players || (m.players = []);
        if (fn === 'match_leave') { m.players = P.filter((p) => !(p.lobby_id === args.lid && p.user_id === me && L && L.status === 'open')); put(d); return { data: null, error: null }; }
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign in to play multiplayer' } };
        if (/\bshit\b/i.test(args.rname || '')) return { data: null, error: { message: 'please pick a friendlier resort name' } };
        if (!L || L.status !== 'open' || Date.parse(L.starts_at) <= Date.now()) return { data: null, error: { message: 'this lobby is not open' } };
        if (P.some((p) => p.lobby_id === L.id && p.user_id === me)) return { data: null, error: { message: 'already in this lobby' } };
        if (P.filter((p) => p.user_id === me && ['open', 'running'].includes((m.lobbies.find((l) => l.id === p.lobby_id) || {}).status)).length >= 3) return { data: null, error: { message: 'you are already in three matches' } };
        const free = [...Array(L.slots).keys()].filter((s) => !P.some((p) => p.lobby_id === L.id && p.slot === s));
        if (!free.length) return { data: null, error: { message: 'this lobby is full' } };
        P.push({ lobby_id: L.id, slot: free[0], user_id: me, resort_name: String(args.rname).slice(0, 40) }); put(d);
        return { data: free[0], error: null };
      }
      // supabase/shared-mountain-versions.sql (d.noVersions: before it's run). A mountain's later versions are in m.vers.
      const smAt = (id) => (d.shared || []).find((m) => m.id === id || (m.vers || []).some((v) => v.id === id));
      const smCur = (m) => (m.vers || []).find((v) => v.id === m.cur) || { id: m.id, n: 1, doc: m.doc };
      const smOn = (m) => d.rows.filter((r) => r.summary && (r.summary.mt === m.id || (m.vers || []).some((v) => v.id === r.summary.mt)));
      const smMaker = (m) => { const p = (d.profiles || {})[m.owner]; return p && p.public && p.name ? p.name : m.creator; };
      const smTot = (m) => { const rs = (d.sRatings || []).filter((r) => r.mountain_id === m.id), on = smOn(m);
        return { likes: (d.sLikes || []).filter((l) => l.mountain_id === m.id).length, ratings: rs.length, rating: rs.length ? Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10 : null, resorts: on.length, players: new Set(on.filter((r) => r.owner !== m.owner).map((r) => r.owner)).size }; };
      if (['open_mountain', 'my_mountains', 'edit_mountain', 'update_mountain', 'mountain_news'].includes(fn)) {
        if (d.noShared || d.noVersions) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const no = (code, message) => ({ data: null, error: { code, message } }), base = (m) => ({ id: m.id, name: m.name, descr: m.descr || null, vertical: m.vertical, allow_copy: m.allow_copy, hidden: !!m.hidden, created_at: m.created_at, renamed_at: m.renamed_at || null, updated_at: m.updated_at || null, cur: smCur(m).id, n: smCur(m).n });
        if (fn === 'open_mountain') { const m = smAt(args.pid); if (!m) return { data: null, error: null }; const { players, ...t } = smTot(m);
          return { data: { ...base(m), ...t, owner: m.owner, creator: smMaker(m), doc: smCur(m).doc, versions: [{ id: m.id, n: 1, note: null, created_at: m.created_at }, ...(m.vers || []).map(({ doc, vertical, ...v }) => v)].sort((a, b) => b.n - a.n) }, error: null }; }
        if (fn === 'mountain_news') return { data: [...new Set(args.pids || [])].map((id) => { const m = smAt(id); return m && { id, root: m.id, name: m.name, n: ((m.vers || []).find((v) => v.id === id) || { n: 1 }).n, cur_n: smCur(m).n }; }).filter(Boolean), error: null };
        if (!me || (d.users[me] || {}).anon) return no('42501', 'permission denied for function ' + fn);
        if (fn === 'my_mountains') return { data: (d.shared || []).filter((m) => m.owner === me).map((m) => ({ ...base(m), ...smTot(m), cur_name: smCur(m).doc.name, size: m.doc.size || 0, versions: 1 + (m.vers || []).length })).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), error: null };
        const m = (d.shared || []).find((x) => x.id === (args.proot || args.pid) && x.owner === me), bad = (t) => /\bshit\b/i.test(t || ''), soon = (t, days) => t && Date.parse(t) > Date.now() - days * 864e5;
        if (!m) return no('42501', 'not_yours');
        if (fn === 'edit_mountain') {
          const n = String(args.pname || '').replace(/[<>&"']/g, '').replace(/\s+/g, ' ').trim(), w = String(args.pdescr || '').replace(/\s+/g, ' ').trim(), set = {};
          if (n && n !== m.name) { if (n.length > 28) return no('22023', 'bad_name'); if (soon(m.renamed_at, 7)) return no('P0001', 'rename_wait'); if (bad(n)) return no('22023', 'name_not_allowed'); set.name = n; set.renamed_at = new Date().toISOString(); }
          if (args.pdescr != null) { if (w.length > 200) return no('22023', 'bad_descr'); if (bad(w)) return no('22023', 'descr_not_allowed'); set.descr = w || null; }
          if (args.phidden != null) set.hidden = args.phidden; if (args.pallow != null) set.allow_copy = args.pallow;
          Object.assign(m, set); put(d); return { data: { id: m.id, name: m.name, descr: m.descr || null, renamed_at: m.renamed_at || null, hidden: !!m.hidden, allow_copy: m.allow_copy }, error: null };
        }
        if ((args.pdoc.size || 0) !== (m.doc.size || 0)) return no('22023', 'other_size');
        if (bad(args.pdoc.name) || bad(args.pnote)) return no('22023', 'note_not_allowed');
        if (args.pid === smCur(m).id) return no('22023', 'no_change');
        if (soon(m.updated_at, 1)) return no('P0001', 'update_wait');
        const has = smAt(args.pid); if (has && has !== m) return no('22023', 'shared_already');
        if (!has) (m.vers || (m.vers = [])).push({ id: args.pid, n: m.vers.length + 2, note: args.pnote || null, created_at: new Date().toISOString(), doc: args.pdoc, vertical: args.pvertical });
        Object.assign(m, { cur: args.pid === m.id ? null : args.pid, updated_at: new Date().toISOString(), vertical: args.pvertical, creator: ((d.profiles || {})[me] || {}).name || m.creator });
        put(d); return { data: { id: m.id, cur: args.pid, n: smCur(m).n }, error: null };
      }
      if (fn === 'shared_mountain_list') { // as supabase/shared-mountains.sql: totals, sorts and search
        if (d.noShared) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const q = String(args.psearch || '').toLowerCase();
        const rows = (d.shared || []).filter((m) => !m.hidden && (!q || m.name.toLowerCase().includes(q) || smMaker(m).toLowerCase().includes(q))).map((m) => {
          const rs = (d.sRatings || []).filter((r) => r.mountain_id === m.id), tot = rs.reduce((a, r) => a + r.stars, 0);
          return { id: m.id, owner: m.owner, creator: smMaker(m), name: m.name, vertical: m.vertical, allow_copy: m.allow_copy, created_at: m.created_at,
            likes: (d.sLikes || []).filter((l) => l.mountain_id === m.id).length, rating: rs.length ? Math.round(tot / rs.length * 10) / 10 : null, ratings: rs.length,
            resorts: smOn(m).length, _r: (tot + 6) / (rs.length + 2) };
        });
        const k = args.psort;
        rows.sort((a, b) => (k === 'likes' ? b.likes - a.likes : k === 'resorts' ? b.resorts - a.resorts : k === 'rating' ? b._r - a._r : 0) || String(b.created_at).localeCompare(String(a.created_at)));
        return { data: rows.slice(0, 60).map(({ _r, ...r }) => r), error: null };
      }
      if (fn === 'shared_mountain_picks') { // as supabase/shared-mountain-picks.sql (d.noPicks: before it's run)
        if (d.noShared || d.noPicks) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const rows = (d.shared || []).filter((m) => !m.hidden).map((m) => {
          const on = smOn(m), rs = (d.sRatings || []).filter((r) => r.mountain_id === m.id);
          return { id: m.id, owner: m.owner, creator: m.creator, name: m.name, vertical: m.vertical, created_at: m.created_at,
            players: new Set(on.filter((r) => r.owner !== m.owner).map((r) => r.owner)).size, resorts: on.length, likes: (d.sLikes || []).filter((l) => l.mountain_id === m.id).length,
            rating: rs.length ? Math.round(rs.reduce((a, r) => a + r.stars, 0) / rs.length * 10) / 10 : null, ratings: rs.length, scenario: !!(smCur(m).doc && smCur(m).doc.scn),
            _rep: (d.sReports || []).filter((r) => r.mountain_id === m.id).length };
        }).filter((r) => r.players >= Math.max(1, args.pmin ?? 10) && r._rep < 3);
        rows.sort((a, b) => b.players - a.players || String(b.created_at).localeCompare(String(a.created_at)));
        return { data: rows.slice(0, Math.min(30, args.plimit || 12)).map(({ _rep, ...r }) => r), error: null };
      }
      if (fn === 'set_shared_photo') { // as supabase/shared-mountain-photos.sql (d.noPhotos: before it's run)
        const ex = (d.shared || []).find((r) => r.id === args.pid);
        if (d.noShared || d.noPhotos) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(args.pphoto || '') || args.pphoto.length >= 120000) return { data: null, error: { code: '22023', message: 'bad_photo' } };
        const boss = ((sess() || {}).user || {}).email === 'phildbs@gmail.com' && ex && !ex.photo; // the game's owner fills a missing one
        if (!ex || (ex.owner !== me && !boss)) return { data: null, error: { code: '42501', message: 'not_yours' } };
        ex.photo = args.pphoto; put(d); return { data: true, error: null };
      }
      if (fn === 'share_mountain' || fn === 'set_shared_copy') { // as supabase/shared-mountains.sql
        if (d.noShared) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        const list = d.shared || (d.shared = []), ex = list.find((r) => r.id === args.pid), allow = args.pallow !== false;
        if (fn === 'set_shared_copy') { if (!ex || ex.owner !== me) return { data: null, error: { code: '42501', message: 'not_yours' } }; ex.allow_copy = allow; put(d); return { data: allow, error: null }; }
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        const n = ((d.profiles || {})[me] || {}).name;
        if (!n) return { data: null, error: { code: '22023', message: 'name_needed' } };
        const doc = args.pdoc || {};
        if (!/^c:m[0-9a-z]{14}$/.test(args.pid) || doc.v !== 1 || !doc.h || !String(doc.name || '').trim()) return { data: null, error: { code: '22023', message: 'bad_mountain' } };
        if (!d.noSharedAdmin && /\bshit\b/i.test(doc.name)) return { data: null, error: { code: '22023', message: 'name_not_allowed' } }; // shared-mountains-admin.sql (match_clean; one word stands in for its list)
        if (ex) { if (ex.owner !== me) return { data: null, error: { code: '42501', message: 'shared_by_another' } }; ex.allow_copy = allow; }
        else {
          if (list.filter((r) => r.owner === me).length >= 30) return { data: null, error: { code: 'P0001', message: 'share_limit' } };
          list.push({ id: args.pid, owner: me, creator: n, name: String(doc.name).trim(), doc, vertical: args.pvertical || 0, allow_copy: allow, created_at: new Date().toISOString() });
        }
        put(d); return { data: { id: args.pid, creator: n, allow_copy: allow }, error: null };
      }
      if (fn === 'set_profile_bio' || fn === 'clear_profile_bio') { // supabase/profile-bio.sql; d.noBio: before it
        if (d.noBio) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn } };
        if (fn === 'clear_profile_bio') { if (!(d.users[me] || {}).boss) return { data: null, error: { code: '42501', message: 'not_allowed' } }; if ((d.profiles || {})[args.pid]) d.profiles[args.pid].bio = ''; put(d); return { data: null, error: null }; }
        if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
        const p = (d.profiles || {})[me]; if (!p) return { data: null, error: { code: '22023', message: 'name_needed' } };
        const b = tidy(args.pbio);
        if (/\bshit\b/i.test(b)) return { data: null, error: { code: '22023', message: 'not_friendly' } };
        p.bio = b; put(d); return { data: b, error: null };
      }
      if (fn === 'save_profile' && d.noLooks) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.save_profile' } };
      if (fn !== 'set_profile' && fn !== 'save_profile') return { data: null, error: { message: 'no function ' + fn } };
      if (!me || (d.users[me] || {}).anon) return { data: null, error: { code: '42501', message: 'sign_in_needed' } };
      const n = String(args.pname || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!n) return { data: null, error: { code: '22023', message: 'name_needed' } };
      if (Object.entries(d.profiles || {}).some(([id, p]) => id !== me && p.name.trim().toLowerCase() === n.toLowerCase())) return { data: null, error: { code: '23505', message: 'name_taken' } }; // supabase/profile-names.sql
      const bio = tidy(args.pbio); // save_profile (supabase/profile-looks.sql): refused whole, or saved whole
      if (fn === 'save_profile') {
        if (/\bshit\b/i.test(bio)) return { data: null, error: { code: '22023', message: 'not_friendly' } };
        if (!['photo', 'day', 'dusk', 'night'].includes(args.pbanner) || !['initial', 'pines', 'peaks', 'lift'].includes(args.ppatch)) return { data: null, error: { code: '22023', message: 'bad_look' } };
        if (args.pfeatured && !d.rows.some((r) => r.id === args.pfeatured && r.owner === me && r.public && !r.season)) return { data: null, error: { code: '22023', message: 'feature_gone' } };
        for (const r of d.rows) if (r.owner === me && !r.season) r.featured = r.id === args.pfeatured;
      }
      const look = fn === 'save_profile' ? { bio, banner: args.pbanner, patch: args.ppatch } : {};
      (d.profiles || (d.profiles = {}))[me] = { ...d.profiles[me], name: n, public: !!args.ppublic, ...look };
      for (const r of d.rows) if (r.owner === me) r.summary = { ...r.summary, creator: args.ppublic ? n : '' };
      put(d); return { data: { name: n, public: !!args.ppublic, ...look, ...(fn === 'save_profile' ? { featured: args.pfeatured || null } : {}) }, error: null };
  }
})();
