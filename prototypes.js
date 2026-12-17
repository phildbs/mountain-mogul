/* Prototype buildings and decor: models only, held back for a later release.
   The game never loads this file. building-preview.html runs it inside the same scope as the game's models
   (Kit, bx, BM, accentMat, bulbMat, limb, spotLamp and THREE are all there), so a prototype looks exactly as it
   would in the game. Names here must not repeat the game's own (the viewer would fail to load): start them with proto.
   To ship one: copy its model into index.html, give it a BTYPES entry, a BICON, a place in BGROUPS and a
   CHANGES line, then take it out of here.

   Each prototype: name, status ('idea', 'looks right' or 'ready to ship'), pack (the release it's held for, if any),
   note (what it is and what's still open), w and d (its footprint, as in BTYPES), tiers (shapes, one row each in the
   viewer), hues (colour choices, saved as B.hue), paint (hue => colours, for your own colours as B.cols) with
   paintLabels, and model(tier, b), where b = { hue, summer, name, cols }.

   Status:
   (none yet) The first seven (entrance arch, flags, banners, snowman, ice sculpture, fountain, warming hut, statue)
   shipped in 4.76.0, the Decor pack, on Dec 17, 2026. */

const PROTOS = {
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
