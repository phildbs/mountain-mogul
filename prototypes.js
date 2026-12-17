/* Prototype buildings and decor: models only, held back for a later release.
   The game never loads this file. building-preview.html runs it inside the same scope as the game's models
   (Kit, bx, BM, accentMat and THREE are all there), so a prototype looks exactly as it would in the game.
   To ship one: copy its model into index.html, give it a BTYPES entry, a BICON, a place in BGROUPS and a
   CHANGES line, then take it out of here.

   Each prototype: name, status ('idea', 'looks right' or 'ready to ship'), pack (the release it's held for, if any), note (what it is and what's still open),
   w and d (its footprint, as in BTYPES), tiers (shapes, one row each in the viewer), hues (colour choices, saved
   as B.hue like string lights and fences) and model(tier, b), where b = { hue, summer, name }.

   Status, Dec 17, 2026 (Phil picked these six from the brainstorm):
   gate       Entrance arch     idea   the resort's own name on it, from the "More decorations" thread
   flags      Flags and banners idea   flag row or banner poles; any colour per flag (b.cols), spotlit after dusk
   snowman    Snowman           idea   melts to a puddle in summer
   icesculpt  Ice sculpture     idea   snowflake or bear, lit from below after dark; melts in summer
   fountain   Fountain          idea   frozen with icicles in winter, running in summer
   dome       Warming hut       looks right, Decor pack   clear geodesic dome, igloo-style tunnel door (Phil, Dec 17: "great… add to the decor pack")
   statue     Skier statue      idea   bronze, copper, gold or any colour (b.cols), spotlit after dusk */

// Materials only prototypes use. Flags and banners are thin, so both sides draw.
const PROTO_ICE = new THREE.MeshLambertMaterial({ color: 0xcfeeff, emissive: 0x1d3a52, transparent: true, opacity: 0.78 });
const PROTO_WATER = new THREE.MeshLambertMaterial({ color: 0x6fb6e0, emissive: 0x16344a, transparent: true, opacity: 0.62 });
PROTO_WATER.userData.noShadow = true;
const PROTO_UPLIGHT = new THREE.MeshBasicMaterial({ color: 0x9fd8ff });
const PROTO_PUDDLE = new THREE.MeshLambertMaterial({ color: 0x9cc4dc, transparent: true, opacity: 0.7 });
PROTO_PUDDLE.userData.noShadow = true;
const PROTO_SNOW = BM.snow, PROTO_COAL = accentMat(0x1f2226), PROTO_CARROT = accentMat(0xf07c1e);
// Spotlit pieces (flags, the statue) have their own materials, which brighten after dusk as if the spotlights were
// on them. The game's bulbGlow(k), 0 by day and 1 at night, turns them up along with the string lights; when one ships,
// fold these lines into bulbGlow itself.
const PROTO_LIT = new Map();
function protoLitMat(c, both) {
  const key = c + (both ? 'd' : '');
  if (!PROTO_LIT.has(key)) PROTO_LIT.set(key, new THREE.MeshLambertMaterial({ color: c, side: both ? THREE.DoubleSide : THREE.FrontSide }));
  return PROTO_LIT.get(key);
}
const protoClothMat = (c) => protoLitMat(c, true);
const PROTO_BEAM = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
PROTO_BEAM.userData.noShadow = true; PROTO_BEAM.visible = false;
bulbGlow = ((day) => (k) => {
  day(k);
  for (const m of PROTO_LIT.values()) m.emissive.copy(m.color).multiplyScalar(0.45 * k);
  PROTO_BEAM.opacity = 0.06 * k; PROTO_BEAM.visible = k > 0.05;
})(bulbGlow);
// A little spotlight on a stake, aimed from 'from' (on the ground) at 'to', with a soft beam that shows after dusk.
function protoSpot(k, from, to, r) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), dir = b.clone().sub(a), L = dir.length(); dir.normalize();
  _pe.setFromQuaternion(_pq.setFromUnitVectors(_up, dir));
  k.add(bx(0.02, 0.06, 0.02), BM.dark, a.x, 0.03, a.z);
  const lamp = a.clone().addScaledVector(dir, 0.03).setY(a.y + 0.07);
  k.add(new THREE.CylinderGeometry(0.04, 0.03, 0.08, 10), BM.dark, lamp.x, lamp.y, lamp.z, _pe.x, _pe.y, _pe.z);
  const lens = lamp.clone().addScaledVector(dir, 0.041);
  k.add(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 10), bulbMat(0xfff0c8), lens.x, lens.y, lens.z, _pe.x, _pe.y, _pe.z);
  const beamL = b.distanceTo(lens) * 1.05, mid = lens.clone().addScaledVector(dir, beamL / 2);
  k.add(new THREE.ConeGeometry(r, beamL, 16, 1, true).rotateX(Math.PI), PROTO_BEAM, mid.x, mid.y, mid.z, _pe.x, _pe.y, _pe.z);
}

// A box from one point to another (limbs, poles, branches), so a pose is written as joints.
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
function protoLimb(k, mat, a, b, t) {
  _pa.set(...a); _pb.set(...b);
  const L = _pa.distanceTo(_pb), dir = _pb.clone().sub(_pa).normalize();
  _pe.setFromQuaternion(_pq.setFromUnitVectors(_up, dir));
  k.add(bx(t, L, t), mat, (_pa.x + _pb.x) / 2, (_pa.y + _pb.y) / 2, (_pa.z + _pb.z) / 2, _pe.x, _pe.y, _pe.z);
}
// Meltwater for winter-only pieces in summer: a flat puddle, with what was left behind.
function protoPuddle(k, r) {
  k.add(new THREE.CylinderGeometry(r, r * 1.05, 0.01, 20), PROTO_PUDDLE, 0, 0.006, 0);
}

// The resort's name, painted on a long board. Redrawn once the display font has loaded, as the game's signs are.
const PROTO_SIGNS = new Map();
const GATE_STYLES = [
  { label: 'Timber', bg: '#4a2f1d', ink: '#f4e6c8', edge: 'rgba(244,230,200,0.55)' },
  { label: 'Resort red', bg: '#b8362a', ink: '#ffffff', edge: 'rgba(255,255,255,0.8)' },
  { label: 'Pine green', bg: '#24563c', ink: '#ffffff', edge: 'rgba(255,255,255,0.8)' },
];
function drawGateSign(c, text, st) {
  const g = c.getContext('2d');
  g.fillStyle = st.bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = st.edge; g.lineWidth = 8; g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.fillStyle = st.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 110;
  do { g.font = `800 ${size}px "Big Shoulders Display", "Arial Narrow", Arial, sans-serif`; size -= 3; } while (g.measureText(text).width > c.width - 90 && size > 30);
  g.fillText(text, c.width / 2, c.height / 2 + 5);
}
function gateSignMat(text, hue) {
  const st = GATE_STYLES[hue] || GATE_STYLES[0], key = text + '|' + st.label;
  if (!PROTO_SIGNS.has(key)) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 150;
    drawGateSign(c, text, st);
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    PROTO_SIGNS.set(key, { c, tex, text, st, mat: new THREE.MeshBasicMaterial({ map: tex }) });
  }
  return PROTO_SIGNS.get(key).mat;
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
  for (const s of PROTO_SIGNS.values()) { drawGateSign(s.c, s.text, s.st); s.tex.needsUpdate = true; }
});

// 1. Entrance arch: stone pillars, a log beam with a little snowy roof, and the resort's name hung beneath.
function protoGate(tier, b) {
  const k = new Kit(), name = ((b && b.name) || 'Mountain Mogul').toUpperCase(), hue = (b && b.hue) || 0;
  for (const s of [-1, 1]) {
    k.add(bx(0.38, 1.5, 0.38), BM.stone, s * 1.85, 0.75, 0);
    k.add(bx(0.46, 0.08, 0.46), BM.dark, s * 1.85, 1.54, 0);
    k.add(bx(0.4, 0.05, 0.4), PROTO_SNOW, s * 1.85, 1.6, 0);
    k.add(bx(0.12, 0.16, 0.12), BM.glow, s * 1.85, 1.28, 0.22); // lanterns on the front of each pillar
    k.add(bx(0.16, 0.03, 0.16), BM.dark, s * 1.85, 1.37, 0.22);
  }
  k.add(new THREE.CylinderGeometry(0.1, 0.1, 4.3, 8), BM.log, 0, 1.68, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) { // the little roof over the beam
    k.add(bx(4.5, 0.05, 0.42), BM.roof, 0, 1.86, s * 0.17, s * 0.55);
    k.add(bx(4.4, 0.05, 0.34), PROTO_SNOW, 0, 1.9, s * 0.16, s * 0.55);
  }
  for (const x of [-1.1, 1.1]) k.add(bx(0.03, 0.22, 0.03), BM.dark, x, 1.5, 0); // chains for the sign
  k.add(bx(2.9, 0.42, 0.07), BM.wood, 0, 1.2, 0);
  for (const r of [0, Math.PI]) k.add(new THREE.PlaneGeometry(2.8, 0.36).rotateY(r), gateSignMat(name, hue), 0, 1.2, r ? -0.037 : 0.037);
  return k;
}

// 2. Flags and banners. Flags ripple a little so they don't read as boards.
const FLAG_SETS = [
  { label: 'Resort colours', cols: [0xd94f2a, 0xf2f2f2, 0x2a6fd9] },
  { label: 'Alpine', cols: [0xd42a2a, 0xf2f2f2, 0xd42a2a] },
  { label: 'Bright', cols: [0xf2c230, 0x2f9e6a, 0x8a4fd1] },
];
function flagGeo(w, h, ripple) {
  const g = new THREE.PlaneGeometry(w, h, 10, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + w / 2) / w; p.setZ(i, Math.sin(u * Math.PI * 1.6) * ripple * u); }
  g.translate(w / 2, 0, 0); g.computeVertexNormals();
  return g;
}
// A colour of your own for each flag (b.cols, saved with the flags), or one of the sets to start from.
const flagCols = (b) => [0, 1, 2].map((i) => (b && b.cols && b.cols[i] != null ? b.cols[i] : (FLAG_SETS[(b && b.hue) || 0] || FLAG_SETS[0]).cols[i]));
function protoFlags(tier, b) {
  const k = new Kit(), cols = flagCols(b);
  if (tier === 1) { // banner poles: two posts with tall banners on arms, like a village street
    for (let i = 0; i < 2; i++) {
      const x = i ? 0.7 : -0.7, c = cols[i ? 2 : 0];
      k.add(new THREE.CylinderGeometry(0.035, 0.05, 1.9, 6), BM.dark, x, 0.95, 0);
      k.add(new THREE.SphereGeometry(0.05, 8, 6), BM.dark, x, 1.92, 0);
      for (const y of [1.78, 1.02]) k.add(bx(0.38, 0.025, 0.025), BM.dark, x + 0.19, y, 0);
      k.add(flagGeo(0.32, 0.76, 0.02), protoClothMat(c), x + 0.04, 1.4, 0, 0, 0, 0);
      k.add(bx(0.32, 0.12, 0.012), protoClothMat(cols[1]), x + 0.2, 1.68, 0.005); // a white band at the top
      protoSpot(k, [x + 0.2, 0, 0.4], [x + 0.2, 1.4, 0], 0.28);
    }
    return k;
  }
  // a row of three flagpoles on a low stone base
  k.add(bx(1.7, 0.1, 0.34), BM.stone, 0, 0.05, 0);
  cols.forEach((c, i) => {
    const x = (i - 1) * 0.6, h = i === 1 ? 2.2 : 1.95;
    k.add(new THREE.CylinderGeometry(0.022, 0.03, h, 6), BM.steel, x, 0.1 + h / 2, 0);
    k.add(new THREE.SphereGeometry(0.04, 8, 6), accentMat(0xd8b24a), x, 0.12 + h, 0);
    k.add(flagGeo(0.56, 0.36, 0.05), protoClothMat(c), x + 0.02, h - 0.12, 0);
    protoSpot(k, [x + 0.12, 0, 0.42], [x + 0.3, h - 0.12, 0], 0.26);
  });
  return k;
}

// 3. Snowman: three balls, a hat, a scarf in the picked colour. In summer, a puddle with the hat and carrot in it.
const SCARVES = [{ label: 'Red scarf', c: 0xd94f2a }, { label: 'Blue scarf', c: 0x2a6fd9 }, { label: 'Green scarf', c: 0x2f9e6a }];
function protoSnowman(tier, b) {
  const k = new Kit(), scarf = accentMat((SCARVES[(b && b.hue) || 0] || SCARVES[0]).c);
  if (b && b.summer) {
    protoPuddle(k, 0.42);
    k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12), PROTO_COAL, 0.12, 0.05, 0.05, 1.3, 0, 0.3); // the hat, tipped over
    k.add(new THREE.ConeGeometry(0.025, 0.12, 8), PROTO_CARROT, -0.15, 0.02, 0.08, 0, 0, Math.PI / 2);
    k.add(bx(0.38, 0.015, 0.06), scarf, -0.05, 0.015, -0.15, 0, 0.4, 0);
    for (const [x, z] of [[0.02, 0.2], [-0.1, -0.02], [0.2, -0.12]]) k.add(new THREE.SphereGeometry(0.018, 6, 4), PROTO_COAL, x, 0.015, z);
    return k;
  }
  const balls = [[0.26, 0.24], [0.19, 0.62], [0.14, 0.9]]; // radius, centre height
  for (const [r, y] of balls) k.add(new THREE.SphereGeometry(r, 16, 12), PROTO_SNOW, 0, y, 0);
  k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16), PROTO_COAL, 0, 1.02, 0); // the hat
  k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 16), PROTO_COAL, 0, 1.11, 0);
  k.add(new THREE.CylinderGeometry(0.102, 0.102, 0.035, 16), scarf, 0, 1.05, 0);
  k.add(new THREE.ConeGeometry(0.028, 0.16, 8), PROTO_CARROT, 0, 0.9, 0.2, Math.PI / 2, 0, 0);
  for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.018, 6, 4), PROTO_COAL, s * 0.05, 0.95, 0.125);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.28; k.add(new THREE.SphereGeometry(0.014, 6, 4), PROTO_COAL, Math.sin(a) * 0.11, 0.84 - Math.cos(a) * 0.02 + Math.abs(i - 2) * 0.012, 0.09 + Math.cos(a) * 0.03); } // a smile
  for (const y of [0.55, 0.66, 0.36]) k.add(new THREE.SphereGeometry(0.022, 6, 4), PROTO_COAL, 0, y, (y > 0.5 ? 0.19 : 0.25) - (y === 0.66 ? 0.01 : 0));
  k.add(new THREE.TorusGeometry(0.13, 0.035, 6, 16), scarf, 0, 0.77, 0, Math.PI / 2, 0, 0); // the scarf, with a tail
  k.add(bx(0.07, 0.22, 0.025), scarf, 0.07, 0.66, 0.15, 0.2, 0, 0.15);
  for (const s of [-1, 1]) { // stick arms with a twig each
    protoLimb(k, BM.dark, [s * 0.17, 0.66, 0], [s * 0.46, 0.84, 0.02], 0.022);
    protoLimb(k, BM.dark, [s * 0.38, 0.79, 0.01], [s * 0.42, 0.9, 0.04], 0.016);
  }
  return k;
}

// 4. Ice sculpture on a plinth of ice blocks, lit from below. Blue light all day reads as glass; it shows best at dusk.
function protoIce(tier, b) {
  const k = new Kit();
  if (b && b.summer) { protoPuddle(k, 0.6); k.add(bx(0.3, 0.06, 0.24), PROTO_ICE, 0.1, 0.03, -0.05, 0, 0.3, 0); return k; }
  for (let i = 0; i < 4; i++) k.add(bx(0.38, 0.26, 0.38), PROTO_ICE, (i % 2 - 0.5) * 0.4, 0.13, (Math.floor(i / 2) - 0.5) * 0.4);
  for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) k.add(bx(0.07, 0.03, 0.07), PROTO_UPLIGHT, x, 0.015, z);
  const y = 0.26;
  if (tier === 1) { // a bear sitting up
    k.add(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.15, 0.9), PROTO_ICE, 0, y + 0.32, 0);
    k.add(new THREE.SphereGeometry(0.19, 14, 10), PROTO_ICE, 0, y + 0.78, 0.04);
    k.add(new THREE.SphereGeometry(0.09, 10, 8).scale(1, 0.8, 1.2), PROTO_ICE, 0, y + 0.74, 0.21);
    for (const s of [-1, 1]) {
      k.add(new THREE.SphereGeometry(0.065, 8, 6), PROTO_ICE, s * 0.13, y + 0.94, 0.02);
      k.add(new THREE.SphereGeometry(0.1, 10, 8).scale(0.9, 1.4, 0.9), PROTO_ICE, s * 0.22, y + 0.38, 0.18); // front paws
      k.add(new THREE.SphereGeometry(0.12, 10, 8).scale(1, 0.7, 1.3), PROTO_ICE, s * 0.17, y + 0.08, 0.2); // feet
    }
    return k;
  }
  // a big six-pointed snowflake standing up, facing the front
  k.push(0, y + 0.72, 0);
  k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 6).rotateX(Math.PI / 2), PROTO_ICE);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    protoLimb(k, PROTO_ICE, [0, 0, 0], [s * 0.62, c * 0.62, 0], 0.07);
    for (const [r, l] of [[0.3, 0.17], [0.47, 0.12]]) for (const t of [-1, 1]) {
      const b2 = a + t * 0.8;
      protoLimb(k, PROTO_ICE, [s * r, c * r, 0], [s * r + Math.sin(b2) * l, c * r + Math.cos(b2) * l, 0], 0.05);
    }
  }
  k.pop();
  k.add(bx(0.12, 0.12, 0.1), PROTO_ICE, 0, y + 0.06, 0); // its stand
  return k;
}

// 5. Fountain: a round stone basin with a bowl on a column. Winter: frozen over, icicles, snow on the rims.
// Summer: water in the basin and a sheet falling from the bowl, with a jet on top.
function protoFountain(tier, b) {
  const k = new Kit(), summer = b && b.summer;
  k.add(new THREE.CylinderGeometry(0.95, 1.0, 0.3, 24, 1, true), BM.stone, 0, 0.15, 0);
  k.add(new THREE.CylinderGeometry(0.85, 0.85, 0.3, 24, 1, true), BM.stone, 0, 0.15, 0);
  k.add(new THREE.RingGeometry(0.85, 0.97, 24).rotateX(-Math.PI / 2), BM.stone, 0, 0.3, 0);
  k.add(new THREE.CylinderGeometry(0.86, 0.86, 0.02, 24), summer ? PROTO_WATER : PROTO_ICE, 0, summer ? 0.24 : 0.22, 0);
  k.add(new THREE.CylinderGeometry(0.12, 0.16, 0.75, 10), BM.stone, 0, 0.5, 0);
  k.add(new THREE.CylinderGeometry(0.42, 0.14, 0.16, 18), BM.stone, 0, 0.92, 0); // the bowl
  k.add(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 8), BM.stone, 0, 1.08, 0);
  k.add(new THREE.SphereGeometry(0.08, 10, 8), BM.stone, 0, 1.22, 0);
  if (summer) { // a jet that falls back into the bowl, and streams spilling from the bowl into the basin
    k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 18), PROTO_WATER, 0, 0.99, 0);
    k.add(new THREE.CylinderGeometry(0.018, 0.025, 0.3, 6), PROTO_WATER, 0, 1.42, 0);
    const arc = (a, r0, y0, r1, y1, up, t) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.sin(a) * r0, y0, Math.cos(a) * r0), new THREE.Vector3(Math.sin(a) * (r0 + r1) * 0.55, Math.max(y0, y1) + up, Math.cos(a) * (r0 + r1) * 0.55),
      new THREE.Vector3(Math.sin(a) * r1, y1, Math.cos(a) * r1)), 8, t, 5);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      k.add(arc(a, 0.02, 1.56, 0.3, 1.0, 0.1, 0.014), PROTO_WATER); // the jet's crown
      k.add(arc(a + 0.39, 0.42, 0.98, 0.66, 0.25, 0.04, 0.03), PROTO_WATER); // spilling over the bowl
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39; k.add(new THREE.TorusGeometry(0.05, 0.012, 4, 10), PROTO_WATER, Math.sin(a) * 0.66, 0.25, Math.cos(a) * 0.66, Math.PI / 2, 0, 0); } // ripples
    return k;
  }
  k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 18), PROTO_SNOW, 0, 1.02, 0);
  k.add(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), PROTO_SNOW, 0, 1.28, 0);
  k.add(new THREE.RingGeometry(0.86, 0.96, 24).rotateX(-Math.PI / 2), PROTO_SNOW, 0, 0.31, 0);
  for (let i = 0; i < 18; i++) { // icicles hanging from the bowl's rim, longer and shorter; their tops sit in the bowl's
    // sloping underside (0.84 high at r 0.14, 1.0 at r 0.42), so they hang from it rather than float
    const a = i / 18 * Math.PI * 2, l = 0.12 + ((i * 7) % 5) * 0.045, r = 0.39, top = 0.84 + (r - 0.14) / 0.28 * 0.16 + 0.01;
    k.add(new THREE.ConeGeometry(0.026, l, 5).rotateX(Math.PI), PROTO_ICE, Math.sin(a) * r, top - l / 2, Math.cos(a) * r);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; k.add(new THREE.SphereGeometry(0.14, 8, 6).scale(1.4, 0.4, 1), PROTO_SNOW, Math.sin(a) * 0.55, 0.24, Math.cos(a) * 0.55, 0, a, 0); }
  return k;
}

// 6. Warming hut: a clear geodesic dome (white frame, clear plastic, a white skirt) with a picnic table inside and
// fairy lights along the frame, after Phil's photo (Dec 17). Lit warm after dusk. Stays up all year.
const DOME_COVER = new THREE.MeshLambertMaterial({ color: 0xf4f8fb, emissive: 0x20262c, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
DOME_COVER.userData.noShadow = true;
const DOOR_FLAP = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x30363c, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
function protoDome(tier, b) {
  const k = new Kit(), R = 0.72, frame = BM.white, skirt = 0.07;
  // rings of joints, each offset half a step from the one below, so the struts make triangles
  const rings = [[0, 10, 0], [0.5, 10, 0.5], [0.98, 5, 0], [Math.PI / 2, 1, 0]].map(([e, n, off]) =>
    Array.from({ length: n }, (_, j) => { const a = (j + off) / n * Math.PI * 2; return [Math.sin(a) * Math.cos(e) * R, skirt + Math.sin(e) * R, Math.cos(a) * Math.cos(e) * R]; }));
  const strut = (p, q) => protoLimb(k, frame, p, q, 0.022), [r0, r1, r2, [top]] = rings;
  for (const ring of [r0, r1, r2]) ring.forEach((p, j) => strut(p, ring[(j + 1) % ring.length]));
  r1.forEach((p, j) => { strut(p, r0[j]); strut(p, r0[(j + 1) % 10]); });
  r2.forEach((p, j) => { strut(p, r1[(2 * j + 9) % 10]); strut(p, r1[2 * j]); strut(p, top); });
  k.add(new THREE.SphereGeometry(R * 1.005, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), DOME_COVER, 0, skirt, 0);
  k.add(new THREE.CylinderGeometry(R, R, skirt, 24, 1, true), frame, 0, skirt / 2, 0); // the white skirt round the bottom
  // the way in, igloo style: a short clear tunnel on white hoops, with a frosted zip-up door at its end
  const tw = 0.22, th = 0.44, z0 = R * 0.8, z1 = R + 0.2, sy = th / tw;
  const hoop = (z, t) => k.add(new THREE.TorusGeometry(tw, t, 4, 18, Math.PI).scale(1, sy, 1), frame, 0, skirt * 0.5, z);
  hoop(z1, 0.022); hoop((z0 + z1) / 2 + 0.06, 0.016);
  k.add(new THREE.CylinderGeometry(tw, tw, z1 - z0, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, sy, 1), DOME_COVER, 0, skirt * 0.5, (z0 + z1) / 2);
  for (const sx of [-1, 1]) k.add(bx(0.03, skirt, z1 - z0), frame, sx * tw, skirt / 2, (z0 + z1) / 2); // the skirt carries on along the tunnel
  k.add(new THREE.CircleGeometry(tw - 0.01, 18, 0, Math.PI).scale(1, sy, 1), DOOR_FLAP, 0, skirt * 0.5, z1);
  k.add(new THREE.TorusGeometry(tw * 0.62, 0.005, 3, 16, Math.PI).scale(1, sy, 1), BM.dark, 0, skirt * 0.5, z1 + 0.01); // the zip, round the door
  k.add(bx(0.022, 0.045, 0.01), accentMat(0xd94f2a), tw * 0.62, skirt * 0.5 + 0.1, z1 + 0.015); // its pull tab
  k.add(bx(0.5, 0.012, 0.18), accentMat(0x4a5566), 0, 0.006, z1 + 0.12); // a mat at the door
  // a picnic table inside, with its seats, and a lantern on it
  const t = modelPicnic();
  for (const [g, m] of t.parts) k.parts.push([g, m]);
  for (const st of t.seats) k.seat(st.x, st.y, st.z, st.yaw);
  k.add(bx(0.06, 0.08, 0.06), BM.glow, 0.1, 0.26, 0);
  // fairy lights along the lower rings
  for (const ring of [r1, r2]) ring.forEach((p, j) => {
    const q = ring[(j + 1) % ring.length];
    for (let f = 0.2; f < 1; f += 0.3) k.add(bx(0.022, 0.022, 0.022), bulbMat(0xffd08a), p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f - 0.03, p[2] + (q[2] - p[2]) * f);
  });
  return k;
}

// 7. Skier statue: a racer in a tuck on a stone plinth with a plaque.
const STATUE_FINISH = [{ label: 'Bronze', c: 0x8a6a3e }, { label: 'Weathered copper', c: 0x5f8f7c }, { label: 'Gold', c: 0xd8b24a }];
function protoStatue(tier, b) {
  const k = new Kit(), m = protoLitMat(b && b.cols && b.cols[0] != null ? b.cols[0] : (STATUE_FINISH[(b && b.hue) || 0] || STATUE_FINISH[0]).c);
  for (const s of [-1, 1]) protoSpot(k, [s * 0.5, 0, 0.62], [0, 0.95, 0], 0.32); // lit from the two front corners
  k.add(bx(0.8, 0.1, 0.8), BM.stone, 0, 0.05, 0);
  k.add(bx(0.62, 0.36, 0.62), BM.stone, 0, 0.28, 0);
  k.add(bx(0.7, 0.06, 0.7), BM.stone, 0, 0.49, 0);
  k.add(bx(0.32, 0.12, 0.01), accentMat(0xc7a24a), 0, 0.29, 0.315); // plaque
  k.push(0, 0.52, -0.05);
  const S = 2.0, P = (x, y, z) => [x * S, y * S, z * S]; // joints, written at a guest's size and scaled up
  for (const s of [-1, 1]) {
    k.add(bx(0.035 * S, 0.012 * S, 0.5 * S), m, s * 0.05 * S, 0.006 * S, 0.02 * S); // skis, tips turned up
    k.add(bx(0.035 * S, 0.012 * S, 0.05 * S), m, s * 0.05 * S, 0.02 * S, 0.28 * S, -0.6);
    k.add(bx(0.045 * S, 0.05 * S, 0.07 * S), m, s * 0.05 * S, 0.035 * S, 0.01 * S); // boots
    protoLimb(k, m, P(s * 0.05, 0.05, 0.01), P(s * 0.055, 0.16, 0.09), 0.04 * S); // shins
    protoLimb(k, m, P(s * 0.055, 0.16, 0.09), P(s * 0.045, 0.24, -0.02), 0.048 * S); // thighs
    protoLimb(k, m, P(s * 0.08, 0.38, 0.08), P(s * 0.1, 0.29, 0.15), 0.032 * S); // upper arms
    protoLimb(k, m, P(s * 0.1, 0.29, 0.15), P(s * 0.08, 0.27, 0.22), 0.03 * S); // forearms
    protoLimb(k, m, P(s * 0.08, 0.27, 0.22), P(s * 0.14, 0.32, -0.14), 0.01 * S); // poles, tucked under the arms
  }
  protoLimb(k, m, P(0, 0.24, -0.03), P(0, 0.4, 0.09), 0.1 * S); // body, leaning into the tuck
  k.add(new THREE.SphereGeometry(0.045 * S, 12, 10), m, ...P(0, 0.45, 0.13)); // helmet
  k.pop();
  return k;
}

const PROTOS = {
  gate: { name: 'Entrance arch', status: 'idea', w: 4.4, d: 0.6, hues: GATE_STYLES.map((s) => s.label), model: protoGate,
    note: 'Your resort’s name over the way in, from the “More decorations” thread. Type a name below to see it on the sign.' },
  flags: { name: 'Flags and banners', status: 'idea', w: 1.8, d: 0.4, hues: FLAG_SETS.map((s) => s.label), paint: (h) => FLAG_SETS[h].cols, paintLabels: ['Left flag', 'Middle flag', 'Right flag'], model: protoFlags,
    tiers: [{ label: 'Flag row', w: 1.8, d: 0.4 }, { label: 'Banner poles', w: 1.8, d: 0.4 }],
    note: 'Three flagpoles for the base, or banner poles to line a street. Start from a set, then pick any colour for each flag. Small spotlights light them after dusk.' },
  snowman: { name: 'Snowman', status: 'idea', w: 0.6, d: 0.6, hues: SCARVES.map((s) => s.label), model: protoSnowman,
    note: 'Melts to a puddle (hat, carrot and scarf left behind) when summer comes.' },
  icesculpt: { name: 'Ice sculpture', status: 'idea', w: 1.0, d: 1.0, model: protoIce,
    tiers: [{ label: 'Snowflake', w: 1.0, d: 1.0 }, { label: 'Bear', w: 1.0, d: 1.0 }],
    note: 'Clear ice on a plinth of blocks, lit blue from below. Best seen in the evening. Melts in summer.' },
  fountain: { name: 'Fountain', status: 'idea', w: 2.0, d: 2.0, model: protoFountain,
    note: 'Frozen over with icicles in winter, running in summer. Try the Summer button.' },
  dome: { name: 'Warming hut', status: 'looks right', pack: 'Decor pack', w: 1.6, d: 1.6, model: protoDome,
    note: 'A clear dome with an igloo-style tunnel and zip-up door, a picnic table and fairy lights inside, from Phil’s photo. Seats six. Later it could warm guests up like a fire pit, and stay up in summer.' },
  statue: { name: 'Skier statue', status: 'idea', w: 0.8, d: 0.8, hues: STATUE_FINISH.map((s) => s.label), paint: (h) => [STATUE_FINISH[h].c], paintLabels: ['Statue'], model: protoStatue,
    note: 'A racer in a tuck on a stone plinth, for the village square. Bronze, copper, gold or any colour you like, spotlit after dusk.' },
};

// A guest beside each prototype, for scale (the game's guests are about this tall).
function protoGuest() {
  const k = new Kit(), coat = accentMat(0x2a6fd9);
  for (const s of [-1, 1]) k.add(bx(0.05, 0.2, 0.06), BM.dark, s * 0.035, 0.1, 0);
  k.add(bx(0.13, 0.16, 0.08), coat, 0, 0.28, 0);
  k.add(new THREE.SphereGeometry(0.045, 10, 8), accentMat(0xe8c4a0), 0, 0.4, 0);
  k.add(new THREE.SphereGeometry(0.047, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), accentMat(0xd94f2a), 0, 0.41, 0);
  return k;
}
