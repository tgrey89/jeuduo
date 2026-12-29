/* Ordre donné avant de recevoir : gardé, remplacé, annulé, ou perdu si l'adversaire touche. node vue.mjs ordre.mjs <sortie> */
function essais() {
  const G = window.__g;
  window.__hold = 1;
  G.R.render = () => {};
  const lignes = [];
  /* gestes : [image, bouton pressé, image du relâcher] ; la passe part à l'image 30 */
  const CAS = {
    'ordre pendant le vol': { gestes: [[36, 'pass', 40]] },
    'ordre juste avant la passe': { gestes: [[16, 'pass', 20]] },
    'ordre bien trop tôt (appel)': { gestes: [[1, 'pass', 4]] },
    'passe remplacée par tir': {
      gestes: [
        [36, 'pass', 40],
        [62, 'shoot', 74],
      ],
    },
    'passe annulée': { gestes: [[36, 'pass', 40]], annule: 60 },
    'adversaire touche': { gestes: [[36, 'pass', 40]], coupe: 60 },
  };
  for (const [nom, c] of Object.entries(CAS)) {
    G.start(null);
    const w = G.w;
    for (let i = 0; i < 200; i++) G.tick(1 / 60);
    const h = w.human;
    const b = w.ball;
    const mate = w.players.find((p) => p.team === 0 && p.line !== 'G' && p !== h);
    const contre = w.players.find((p) => p.team === 1 && p.line !== 'G');
    const pose = () =>
      w.players.forEach(
        (p, i) => p !== h && p !== mate && Object.assign(p, { x: i % 2 ? -21 : 21, z: (i - 8) * 1.2, vx: 0, vz: 0 }),
      );
    pose();
    const z = w.dir * 12;
    Object.assign(h, { x: 8, z, vx: 0, vz: 0, fx: -1, fz: 0, wind: null, kickCd: 0 });
    Object.assign(mate, { x: -9, z, vx: 0, vz: 0, fx: 1, fz: 0, wind: null });
    Object.assign(w, { mode: 'play', restart: null, cmd: null, prevu: null, passTarget: null, shotLive: false });
    Object.assign(w, { owner: mate, lastKicker: mate, lastTouchTeam: 0, possTeam: 0 });
    Object.assign(b, { x: -8.5, y: 0.11, z, vx: 0, vy: 0, vz: 0 });
    const avant = { tirs: w.hs.shots, passes: w.hs.passes };
    const vus = new Set();
    let recu = 0;
    let parti = 0;
    for (let i = 0; i < 260 && !parti; i++) {
      if (i < 30)
        (Object.assign(mate, { x: -9, z, thinkT: 9, intent: null }),
          Object.assign(b, { x: -8.5, z, vx: 0, vz: 0 }),
          (w.owner = mate));
      if (i === 30) {
        Object.assign(w, { owner: null, passTarget: h, passFrom: mate, lastKicker: mate, kickId: w.kickId + 1 });
        Object.assign(b, { vx: 11.5, vz: 0, vy: 0 });
        mate.kickCd = 0.5;
      }
      if (i === c.coupe) Object.assign(w, { lastTouchTeam: 1, possTeam: 1, lastKicker: contre, passTarget: null });
      for (const [a, k, r] of c.gestes) {
        if (i === a) G.press(k);
        if (i === r) G.release(k);
      }
      if (i === c.annule)
        document
          .getElementById('bSkill')
          .dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, bubbles: true }));
      pose();
      G.tick(1 / 60);
      if (!recu && w.owner === h) recu = i;
      const t = document.querySelector('#tag span').textContent;
      if (/PRÊT|ANNULÉ/.test(t)) vus.add(t);
      if (w.hs.shots > avant.tirs) parti = `TIR à ${i}`;
      else if (w.hs.passes > avant.passes) parti = `PASSE à ${i}`;
    }
    lignes.push(
      `${nom} : affiché ${[...vus].join(' puis ') || 'rien'} | reçu à ${recu || '-'} | ${parti || 'rien ne part'}`,
    );
  }
  return lignes.join('\n');
}
export default async ({ page }) => {
  const p = await page(844, 390, { len: '120' });
  console.log(await p.ev(`(${essais})()`), '\nerreurs', JSON.stringify(p.err));
};
