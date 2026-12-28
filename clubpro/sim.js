/* ============================================================
   SIMULATION DU MATCH — aucune dépendance au rendu ni au DOM.
   Entrées : SIM.create(seed,{humanSlot,half}) ; SIM.step(w,{mx,mz,sprint},dt) ; w.cmd = {type:'pass'|'shoot',power,ax,az,ttl}
   Sorties : w.ball, w.players, w.score, w.clock, w.mode, w.events (à vider par l'appelant), w.hs (stats du joueur humain)
   Unités  : mètres, secondes. x = largeur (±22,5), z = longueur (±35). L'équipe 0 attaque vers z négatif.
   ============================================================ */
(function (root) {
  'use strict';
  const P = { HW: 22.5, HL: 35, GW: 6, GH: 2.1, R: 0.11, G: 9.81, PAW: 13, PAD: 13 };
  const BOTERR = 2.1; // écart-type angulaire des tirs des bots (degrés)
  const KS = 5.0,
    KR = 0.53; // gardien : vitesse de plongeon (m/s), envergure utile (m)
  const HOLD = [1.5, 2.0]; // temps de conduite visé par les bots (s) : minimum, part aléatoire
  const D2R = Math.PI / 180,
    ATT = [-1, 1];
  // 2-3-2 : [poste, ligne, u latéral, v profondeur depuis son but]
  const FORM = [
    ['G', 'G', 0, 1.5],
    ['DG', 'D', -8, 15],
    ['DD', 'D', 8, 15],
    ['MG', 'M', -15, 30],
    ['MC', 'M', 0, 27],
    ['MD', 'M', 15, 30],
    ['AG', 'A', -6, 44],
    ['AD', 'A', 6, 44],
  ];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const zOf = (T, v) => ATT[T] * (v - P.HL),
    vOf = (T, z) => z * ATT[T] + P.HL,
    xOf = (T, u) => (ATT[T] < 0 ? u : -u);
  function setDir(w) {
    ATT[0] = w.dir;
    ATT[1] = -w.dir;
  } // l'équipe 0 attaque vers dir ; inversé à la mi-temps
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(w) {
    return (w.rnd() + w.rnd() + w.rnd() + w.rnd() - 2) * 1.732;
  }
  function ev(w, type, extra) {
    const e = extra || {};
    e.type = type;
    w.events.push(e);
  }
  function rot(dx, dz, a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [dx * c - dz * s, dx * s + dz * c];
  }
  function segDist(px, pz, x0, z0, x1, z1) {
    const dx = x1 - x0,
      dz = z1 - z0,
      l = dx * dx + dz * dz;
    let t = l > 0 ? ((px - x0) * dx + (pz - z0) * dz) / l : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
  }

  /* Systèmes de jeu : sept rôles de champ [poste, ligne, largeur, hauteur]. Le bloc, les appels et le marquage en découlent. */
  const SYS = {
    '2-3-2': FORM.slice(1),
    '3-3-1': [
      ['DG', 'D', -12, 15],
      ['DC', 'D', 0, 13],
      ['DD', 'D', 12, 15],
      ['MG', 'M', -14, 30],
      ['MC', 'M', 0, 27],
      ['MD', 'M', 14, 30],
      ['BU', 'A', 0, 46],
    ],
    '3-2-2': [
      ['DG', 'D', -12, 16],
      ['DC', 'D', 0, 13],
      ['DD', 'D', 12, 16],
      ['MG', 'M', -7, 29],
      ['MD', 'M', 7, 29],
      ['AG', 'A', -7, 45],
      ['AD', 'A', 7, 45],
    ],
    '2-4-1': [
      ['DG', 'D', -8, 15],
      ['DD', 'D', 8, 15],
      ['MG', 'M', -16, 32],
      ['MDF', 'M', 0, 23],
      ['MD', 'M', 16, 32],
      ['MO', 'M', 0, 38],
      ['BU', 'A', 0, 47],
    ],
    '2-2-3': [
      ['DG', 'D', -8, 16],
      ['DD', 'D', 8, 16],
      ['MG', 'M', -7, 28],
      ['MD', 'M', 7, 28],
      ['AIG', 'A', -16, 42],
      ['BU', 'A', 0, 47],
      ['AID', 'A', 16, 42],
    ],
  };
  /* Chacun reçoit le rôle le plus proche de son poste ; votre joueur est servi en premier et garde sa ligne. */
  function systeme(w, T, nom) {
    const R = (SYS[nom] || SYS['2-3-2']).slice(),
      L = w.teams[T].filter((p) => p.slot > 0).sort(
        (a, b) => (b.isHuman ? 1 : 0) - (a.isHuman ? 1 : 0) || a.slot - b.slot,
      );
    w.sys[T] = SYS[nom] ? nom : '2-3-2';
    for (const p of L) {
      const f = FORM[p.slot];
      let k = 0,
        bc = 1e9;
      R.forEach((r, i) => {
        const c = Math.abs(r[2] - f[2]) + Math.abs(r[3] - f[3]) * 1.2 + (r[1] === f[1] ? 0 : p.isHuman ? 60 : 16);
        if (c < bc) {
          bc = c;
          k = i;
        }
      });
      const r = R.splice(k, 1)[0];
      p.post = r[0];
      p.line = r[1];
      p.bu = r[2];
      p.bv = r[3];
      p.mk = null;
      p.sx = null;
    }
  }
  /* Consigne d'équipe : façon de jouer et système, modifiables pendant le match. */
  function tactique(w, T, o) {
    if (o.sys) systeme(w, T, o.sys);
    if ('sty' in o) {
      w.tw[T] = Object.create(TW);
      Object.assign(w.tw[T], STYLE[o.sty] || {});
      w.sty[T] = o.sty || '';
    }
  }
  function mkPlayer(team, slot, w) {
    const f = FORM[slot];
    return {
      team,
      slot,
      post: f[0],
      line: f[1],
      bu: f[2],
      bv: f[3],
      isHuman: false,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      fx: 0,
      fz: ATT[team],
      sprinting: false,
      touchCd: 0,
      kickCd: 0,
      stamina: 1,
      beat: 0,
      burst: 0,
      stag: 0,
      sgx: 0,
      sgz: 0,
      sk: null,
      skT: 0,
      chT: 0,
      chg: 0,
      shield: false,
      seenK: '',
      seenT: -99,
      run: null,
      gg: 0,
      sx: null,
      sz: 0,
      supT: 0,
      phase: 0,
      kickAnim: 0,
      lean: 0,
      saving: false,
      hands: false,
      holdT: 0,
      holdMax: 2,
      thinkT: 0,
      intent: null,
      passScore: 0,
      runT: w.rnd() * 3,
      runDeep: false,
      fedBy: null,
      chestT: 0,
      jumpT: 0,
      down: 0,
      ix: 0,
      iz: 0,
      lk: false,
      still: 0,
      pokeT: 0,
      diveT: 0,
      diveS: 0,
      fallT: 0,
      ctlT: 0,
      yellow: 0,
      offK: -1,
      v0: 7.4,
      commitT: 0,
      recoverT: 0,
      cx: 0,
      cz: 0,
      reactT: 0,
      shotId: -1,
      ddx: 0,
      ddz: 0,
      vmax: 7.2 + w.rnd() * 0.5,
      num: slot + 1,
    };
  }
  function place(p, x, z) {
    p.x = x;
    p.z = z;
    p.vx = p.vz = 0;
    p.ix = p.iz = 0;
    p.still = 0;
    p.fx = 0;
    p.fz = ATT[p.team];
    p.touchCd = 0;
    p.kickCd = 0;
    p.kickAnim = 0;
    p.lean = 0;
    p.dv = null;
    p.sa = null;
    p.saving = false;
    p.hands = false;
    p.holdT = 0;
    p.commitT = 0;
    p.recoverT = 0;
    p.shotId = -1;
    p.ddx = p.ddz = 0;
    p.sprinting = false;
    p.intent = null;
    p.fedBy = null;
    p.wind = null;
    p.fallT = 0;
    p.pokeT = 0;
    p.diveT = 0;
    p.jumpT = 0;
    p.throwing = false;
    p.run = null;
    p.gg = 0;
    p.sx = null;
    p.beat = p.stag = p.chg = p.skT = 0;
    p.tap = p.tapT = p.ap = p.apT = 0;
    p.choc = null;
    p.sk = null;
    p.shield = false;
    p.acro = null;
  }

  function create(seed, opts) {
    opts = opts || {};
    const w = {
      t: 0,
      rnd: rng(seed || 1),
      ball: { x: 0, y: P.R, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 },
      players: [],
      teams: [[], []],
      keepers: [],
      owner: null,
      lastKicker: null,
      lastTouchTeam: 0,
      possTeam: 0,
      kickId: 0,
      passTarget: null,
      passFrom: null,
      cmd: null,
      callT: 0,
      mode: 'restart',
      modeT: 0,
      restart: null,
      inGoal: 0,
      shotLive: false,
      shotTeam: 0,
      shotBy: null,
      shotAssist: null,
      presser: [null, null],
      cover: [null, null],
      chaser: [null, null],
      score: [0, 0],
      clock: 0,
      half: 1,
      halfLen: opts.half || 180,
      poss: [0, 0],
      shots: [0, 0],
      onTarget: [0, 0],
      hs: {
        goals: 0,
        assists: 0,
        shots: 0,
        onTarget: 0,
        passes: 0,
        passOk: 0,
        tackles: 0,
        losses: 0,
        skills: 0,
        beat: 0,
        duels: 0,
        inter: 0,
        aimed: 0,
        hit: 0,
        fouls: 0,
        sprintM: 0,
        distM: 0,
        ballM: 0,
        saves: 0,
        catches: 0,
        dives: 0,
        conceded: 0,
      },
      callKind: 'pass',
      rush: false,
      train: !!opts.train,
      ko: !!opts.ko,
      so: null,
      win: -1,
      trainT: 0,
      dir: -1,
      offside: !!opts.offside,
      cards: [0, 0],
      fouls: [0, 0],
      foulT: 0,
      cmdStat: { given: 0, done: 0, lost: 0, cut: 0, wait: 0, waitMax: 0 },
      aimedAt: null,
      events: [],
      ia: opts.ia || [1, 1],
      menace: [null, null],
      duoT: [0, 0],
      lec: {
        c: [
          [0, 0, 0],
          [0, 0, 0],
        ],
        h: { pas: 1, dri: 1, tir: 1 },
      },
      retro: -1,
      pbx: 0,
      pby: 0,
      pbz: 0,
    };
    w.tw = [Object.create(TW), Object.create(TW)];
    w.q = [0, 0];
    if (opts.foe) {
      w.q[1] = clamp((opts.foe.r - 72) / 10, -1.5, 1.5);
    }
    if (opts.nous && opts.nous.r) w.q[0] = clamp((opts.nous.r - 72) / 10, -1.5, 1.5);
    w.sys = ['2-3-2', '2-3-2'];
    w.sty = ['', ''];
    w.elan = [0, 0];
    w.perte = [-9, -9];
    w.mom = [0, 0];
    w.feu = [0, 0];
    w.chaine = [0, 0];
    w.q0 = [...w.q];
    w.ent = opts.ent || {};
    setDir(w);
    for (let T = 0; T < 2; T++)
      for (let s = 0; s < 8; s++) {
        const p = mkPlayer(T, s, w);
        p.prof = BOTMV[s];
        p.mv = BMV[p.prof];
        w.players.push(p);
        w.teams[T].push(p);
        if (s === 0) w.keepers[T] = p;
      }
    const hs = opts.humanSlot == null ? 7 : opts.humanSlot;
    w.attr = Object.assign(
      { speed: 3, pass: 3, shot: 3, def: 3, stam: 3, drib: 3, ref: 3, dive: 3, hand: 3 },
      opts.attr || {},
    );
    w.human = hs < 0 ? null : w.teams[0][hs];
    if (w.human) {
      w.human.isHuman = true;
      w.human.prof = MV[opts.prof] ? opts.prof : BOTMV[hs];
      w.human.mv = MV[w.human.prof];
      w.human.vmax = 7.55 + 0.09 * w.attr.speed + w.human.mv.top;
    }
    tactique(w, 0, { sys: (opts.nous || {}).sys || '2-3-2', sty: (opts.nous || {}).sty });
    tactique(w, 1, { sys: (opts.foe || {}).sys || '2-3-2', sty: (opts.foe || {}).sty });
    const lv = opts.level == null ? 1 : opts.level;
    w.lv = lv;
    for (const p of w.teams[1]) p.vmax += [-0.8, 0, 0.4][lv];
    for (const p of w.players) {
      if (!p.isHuman) p.vmax += p.mv.top * 0.7 + 0.4 * w.q[p.team];
      p.v0 = p.vmax;
    }
    if (w.train) trainReset(w);
    else kickoff(w, 0);
    return w;
  }

  /* ---------- Ballon ---------- */
  function stepBall(b, dt) {
    const sp = Math.hypot(b.vx, b.vy, b.vz);
    if (sp > 0.01) {
      const k = 0.0125 * sp * dt;
      b.vx -= k * b.vx;
      b.vy -= k * b.vy;
      b.vz -= k * b.vz;
    } // traînée
    if (b.y > P.R + 0.02) {
      const K = 0.0042,
        ax = K * b.spin * b.vz,
        az = -K * b.spin * b.vx; // effet Magnus
      b.vx += ax * dt;
      b.vz += az * dt;
      b.vy -= (P.G + (b.top > 0 ? K * b.top * Math.hypot(b.vx, b.vz) : 0)) * dt;
    } // top : rotation avant, le ballon plonge
    b.spin *= Math.exp(-0.5 * dt);
    if (b.top) b.top *= Math.exp(-0.5 * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y <= P.R) {
      b.y = P.R;
      if (b.vy < -0.55) {
        const n = -b.vy,
          h = Math.hypot(b.vx, b.vz),
          e = clamp(0.66 - 0.011 * n, 0.5, 0.64),
          k =
            h > 0.1
              ? Math.max(0, 1 - Math.min(0.55 * (1 + e) * n, h * 0.27 * (1 - 0.6 * Math.min(1, (b.top || 0) / 60))) / h)
              : 1; // rebond : l'herbe freine selon la force d'appui, un ballon rasant file
        b.vy = e * n;
        b.vx *= k;
        b.vz *= k;
        if (b.top) b.top *= 0.5;
        b.spin *= 0.75;
      } else {
        b.vy = 0;
        const h = Math.hypot(b.vx, b.vz);
        if (h > 0) {
          const n = Math.max(0, h - (1.9 + 0.02 * h) * dt) / h;
          b.vx *= n;
          b.vz *= n;
        }
      }
    } // roulement
  }
  function predict(b, t, o) {
    const s = Math.hypot(b.vx, b.vz);
    if (s < 0.2) {
      o.x = b.x;
      o.z = b.z;
      return o;
    }
    const a = 2.8,
      tt = Math.min(t, s / a),
      d = s * tt - 0.5 * a * tt * tt;
    o.x = b.x + (b.vx / s) * d;
    o.z = b.z + (b.vz / s) * d;
    return o;
  }
  const _o = { x: 0, z: 0 },
    _h = { x: 0, z: 0 };
  const _air = [];
  let _airK = -1,
    _airT = -1;
  function airPath(w) {
    // trajectoire aérienne commune à tous, recalculée 20 fois par seconde
    if (_airK === w.kickId && w.t >= _airT && w.t - _airT < 0.05) return _air;
    _airK = w.kickId;
    _airT = w.t;
    _air.length = 0;
    Object.assign(_b, w.ball);
    for (let t = 0; t < 3.2; t += 0.05) {
      _air.push(_b.x, _b.y, _b.z);
      stepBall(_b, 0.025);
      stepBall(_b, 0.025);
    }
    return _air;
  }
  const brake = (p, t) => 0.6 + Math.sqrt(9 * Math.hypot(t.x - p.x, t.z - p.z)); // vitesse qui permet encore de s'arrêter au point de chute
  function intercept(w, p, vmax) {
    if (w.ball.y > 1 || w.ball.vy > 2.5) {
      const A = airPath(w);
      let i = 0;
      for (; i < A.length - 3; i += 3) {
        const t = i / 60;
        if (
          A[i + 1] < (w.leve && p === w.passTarget ? 0.75 : 1.9) &&
          t > 0.15 &&
          Math.hypot(A[i] - p.x, A[i + 2] - p.z) <= vmax * 0.85 * t + 0.4
        )
          break;
      }
      _o.x = clamp(A[i], -P.HW, P.HW);
      _o.z = clamp(A[i + 2], -P.HL, P.HL);
      return _o;
    }
    for (let t = 0; t <= 3; t += 0.1) {
      predict(w.ball, t, _o);
      if (Math.hypot(_o.x - p.x, _o.z - p.z) <= vmax * 0.8 * t + 0.6) break;
    }
    _o.x = clamp(_o.x, -P.HW, P.HW);
    _o.z = clamp(_o.z, -P.HL, P.HL);
    return _o;
  }

  /* ---------- Arrêts de jeu ---------- */
  /* Élan : gagné par le jeu (passes enchaînées, récupérations, gestes, tirs cadrés, arrêts), affiché, et valable pour les deux équipes.
   Plein, il donne dix secondes « en feu » : meilleurs duels, passes plus justes, moins de fatigue. */
  function elan(w, T, x) {
    if (w.train || w.so || w.feu[T] > 0) return;
    w.mom[T] = clamp(w.mom[T] + x * 2.1 * (1 - 0.25 * (w.feu[1 - T] > 0 ? 1 : 0)), 0, 1);
    w.mom[1 - T] = Math.max(0, w.mom[1 - T] - x * 0.6);
    if (w.mom[T] >= 1) {
      w.mom[T] = 0;
      w.feu[T] = 10;
      ev(w, 'feu', { team: T });
    }
  }
  function stepElan(w, dt) {
    for (let T = 0; T < 2; T++) {
      w.mom[T] = Math.max(0, w.mom[T] - 0.007 * dt);
      if (w.feu[T] > 0 && (w.feu[T] -= dt) <= 0) ev(w, 'feufin', { team: T });
      w.q[T] = w.q0[T] + (w.feu[T] > 0 ? 0.45 : 0);
    }
  }
  function setMode(w, m, T) {
    w.mode = m;
    w.modeT = T || 0;
  }
  function clearPlay(w) {
    for (const p of w.players) {
      p.run = null;
      p.gg = 0;
      p.sx = null;
    }
    w.owner = null;
    w.passTarget = null;
    w.passFrom = null;
    w.cmd = null;
    w.callT = 0;
    w.shotLive = false;
    for (const p of w.players) {
      p.commitT = 0;
      p.recoverT = 0;
      p.intent = null;
      p.hands = false;
      p.saving = false;
      p.lean = 0;
      p.wind = null;
    }
  }
  function setRestart(w, type, team, x, z) {
    w.retro = -1;
    clearPlay(w);
    const b = w.ball;
    b.x = x;
    b.z = z;
    b.y = P.R;
    b.vx = b.vy = b.vz = 0;
    b.spin = 0;
    w.inGoal = 0;
    let taker = null;
    if (type === '6m') taker = w.keepers[team];
    else if (type === 'penalty')
      taker = w.human && w.human.team === team && w.human.line !== 'G' ? w.human : w.teams[team][6];
    else if (
      type === 'cf' &&
      w.human &&
      w.human.line !== 'G' &&
      w.human.team === team &&
      Math.hypot(w.human.x - x, w.human.z - z) < 14
    )
      taker = w.human;
    else if (type === 'kickoff') taker = w.teams[team][4].isHuman ? w.teams[team][6] : w.teams[team][4];
    else {
      let bd = 1e9;
      for (const p of w.teams[team]) {
        if (p.line === 'G') continue;
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bd) {
          bd = d;
          taker = p;
        }
      }
    }
    w.restart = { type, team, x, z, t: 0, taker, kickId: w.kickId };
    w.possTeam = team;
    w.lastTouchTeam = team;
    if (type === 'cf' && Math.hypot(x, z - ATT[team] * P.HL) < 27) {
      const g = ATT[team] * P.HL - z,
        l = Math.hypot(x, g) || 1,
        wx = x - (x / l) * 6.4,
        wz = z + (g / l) * 6.4;
      w.restart.wall = w.teams[1 - team]
        .filter((p) => p.line !== 'G' && !p.isHuman)
        .sort((a, b) => Math.hypot(a.x - wx, a.z - wz) - Math.hypot(b.x - wx, b.z - wz))
        .slice(0, 3);
    }
    setMode(w, 'restart');
    ev(w, 'restart', { rtype: type, team, human: taker === w.human });
  }
  /* Coup de sifflet : le jeu s'arrête mais on voit la suite (chute, ballon qui file) pendant T secondes, puis la remise en jeu se met en place. */
  function siffle(w, T, ...a) {
    if (w.train || w.so) {
      setRestart(w, ...a);
      return;
    }
    w.owner = null;
    w.cmd = null;
    w.passTarget = null;
    w.passFrom = null;
    w.shotLive = false;
    for (const p of w.players) {
      p.wind = null;
      p.commitT = 0;
      p.hands = false;
      p.saving = false;
      p.intent = null;
      p.chg = 0;
    }
    w.arret = a;
    setMode(w, 'arret', T);
  }
  function stepArret(w, dt) {
    const b = w.ball;
    w.modeT -= dt;
    for (const p of w.players) {
      const v = Math.hypot(p.vx, p.vz),
        k = p.fallT > 0 ? 0 : Math.min(1, v / 6) * 0.55;
      move(p, v > 0.3 ? (p.vx / v) * k : 0, v > 0.3 ? (p.vz / v) * k : 0, 4, dt);
    }
    separate(w);
    stepBall(b, dt);
    if (!montants(w)) filetDehors(w);
    corpsBallon(w, dt);
    const X = P.HW + 2.4,
      Z = P.HL + 2.4;
    if (Math.abs(b.x) > X) {
      b.x = Math.sign(b.x) * X;
      b.vx *= -0.35;
    }
    if (Math.abs(b.z) > Z) {
      b.z = Math.sign(b.z) * Z;
      b.vz *= -0.35;
    }
    if (w.modeT <= 0) {
      const a = w.arret;
      w.arret = null;
      setRestart(w, ...a);
    }
  }
  function kickoff(w, team) {
    for (const p of w.players) {
      const T = p.team;
      let v = Math.min(p.bv, T === team ? 33 : 28),
        u = p.bu;
      place(p, xOf(T, u), zOf(T, v));
    }
    setRestart(w, 'kickoff', team, 0, 0);
    const tk = w.restart.taker;
    place(tk, 0.2, -ATT[team] * 0.7);
    const mate = w.teams[team][tk.slot === 6 ? 7 : 6];
    if (mate !== tk) place(mate, xOf(team, 4), -ATT[team] * 0.8);
    w.pbx = 0;
    w.pby = P.R;
    w.pbz = 0;
  }
  /* Poteaux et barre : de vrais cylindres. Le ballon repart selon l'endroit exact où il touche, de face comme de l'intérieur. */
  function montants(w) {
    const b = w.ball,
      x0 = w.pbx,
      y0 = w.pby,
      z0 = w.pbz;
    if (Math.abs(b.z) < P.HL - 1 || Math.abs(b.x) > P.GW / 2 + 1 || b.y > P.GH + 1) return false;
    const zl = Math.sign(b.z) * P.HL,
      R = 0.06 + P.R,
      X = P.GW / 2 + 0.06,
      Y = P.GH + 0.06;
    let bt = 2,
      nx = 0,
      ny = 0,
      nz = 0,
      q = '';
    const cyl = (u0, v0, u1, v1, f) => {
      const du = u1 - u0,
        dv = v1 - v0,
        A = du * du + dv * dv,
        B = u0 * du + v0 * dv,
        C = u0 * u0 + v0 * v0 - R * R;
      if (A < 1e-9 || B >= 0) return;
      const D = B * B - A * C;
      if (D < 0) return;
      const t = Math.max(0, (-B - Math.sqrt(D)) / A);
      if (t <= 1 && t < bt && f(t, (u0 + du * t) / R, (v0 + dv * t) / R)) bt = t;
    };
    for (const e of [-1, 1])
      cyl(x0 - e * X, z0 - zl, b.x - e * X, b.z - zl, (t, a, c) => {
        if (y0 + (b.y - y0) * t > Y) return false;
        nx = a;
        nz = c;
        ny = 0;
        q = 'poteau';
        return true;
      });
    cyl(y0 - Y, z0 - zl, b.y - Y, b.z - zl, (t, a, c) => {
      if (Math.abs(x0 + (b.x - x0) * t) > X) return false;
      ny = a;
      nz = c;
      nx = 0;
      q = 'barre';
      return true;
    });
    if (!q) return false;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    b.x = x0 + (b.x - x0) * bt + nx * 0.004;
    b.y = Math.max(P.R, y0 + (b.y - y0) * bt + ny * 0.004);
    b.z = z0 + (b.z - z0) * bt + nz * 0.004;
    if (vn >= 0) return false;
    const e = 1.66;
    b.vx = (b.vx - e * vn * nx) * 0.96;
    b.vy = (b.vy - e * vn * ny) * 0.96;
    b.vz = (b.vz - e * vn * nz) * 0.96;
    b.spin *= 0.3;
    b.top = 0;
    ev(w, q);
    w.lastKicker = null;
    return true;
  }
  /* But vu de l'extérieur, une fois le jeu arrêté : le ballon ne traverse ni le filet de côté, ni le toit. */
  function filetDehors(w) {
    const b = w.ball,
      d = Math.abs(b.z) - P.HL,
      q = Math.sign(b.x) || 1,
      X = P.GW / 2 + 0.05;
    if (d <= 0 || d > 1.75 || Math.abs(b.x) > X + 0.3 || b.y > P.GH + 0.25) return;
    if (Math.abs(w.pbx) >= X && Math.abs(b.x) < X + P.R && b.y < P.GH) {
      b.x = q * (X + P.R);
      if (b.vx * q < 0) b.vx *= -0.12;
      b.vz *= 0.94;
      b.vy *= 0.97;
    } else if (w.pby >= P.GH && b.y < P.GH + P.R && Math.abs(b.x) < X) {
      b.y = P.GH + P.R;
      if (b.vy < 0) b.vy *= -0.2;
      b.vx *= 0.97;
      b.vz *= 0.97;
    }
  }
  function checkBall(w) {
    const b = w.ball;
    if (w.inGoal) {
      const s = w.inGoal,
        zl = s * P.HL; // filet
      /* filet souple : il se tend, retient le ballon, puis le laisse retomber */
      const F = 1 / 120,
        pz = (b.z - zl) * s - 1.35,
        px = Math.abs(b.x) - (P.GW / 2 - 0.16),
        py = b.y - (P.GH - 0.2);
      if (pz > 0) {
        b.vz -= (s * pz * 260 + b.vz * 16) * F;
        b.vx *= 1 - 7 * F;
        b.vy *= 1 - 5 * F;
        if (pz > 0.5) {
          b.z = zl + s * 1.85;
          if (b.vz * s > 0) b.vz = 0;
        }
      }
      if (px > 0) {
        const q = Math.sign(b.x);
        b.vx -= (q * px * 300 + b.vx * 18) * F;
        b.vz *= 1 - 5 * F;
        if (px > 0.22) {
          b.x = q * (P.GW / 2 + 0.06);
          if (b.vx * q > 0) b.vx = 0;
        }
      }
      if (py > 0) {
        b.vy -= (py * 300 + b.vy * 16) * F;
        if (py > 0.15) {
          b.y = P.GH - 0.05;
          if (b.vy > 0) b.vy = 0;
        }
      }
      if ((b.z - zl) * s < 0.2 && b.vz * s < 0) b.vz = 0;
      return;
    }
    if (montants(w)) return;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        zl = s * P.HL;
      const deja = (w.pbz - zl) * s > 0; // déjà derrière la ligne (ricochet sur l'arrière du poteau) : compté dès que le ballon l'a franchie en entier
      if ((b.z - zl) * s > (deja ? P.R + 0.07 : 0)) {
        const t = deja ? 1 : (zl - w.pbz) / (b.z - w.pbz),
          cx = w.pbx + (b.x - w.pbx) * t,
          cy = w.pby + (b.y - w.pby) * t;
        if (Math.abs(cx) < P.GW / 2 && cy < P.GH) {
          const T = ATT[0] === s ? 0 : 1;
          w.inGoal = s;
          w.score[T]++;
          const sc = w.shotLive && w.shotTeam === T ? w.shotBy : null,
            as = sc ? w.shotAssist : null;
          if (w.shotLive && w.shotTeam === T) {
            w.onTarget[T]++;
            if (sc === w.human) w.hs.onTarget++;
          }
          if (w.human && T !== w.human.team && w.human.line === 'G') w.hs.conceded++;
          if (sc === w.human) w.hs.goals++;
          if (as === w.human) w.hs.assists++;
          w.scoredBy = T;
          w.owner = null;
          w.cmd = null;
          w.shotBy = sc;
          setMode(w, 'goal', 5.2);
          ev(w, 'but', { team: T, human: sc === w.human, assist: as === w.human, num: sc ? sc.num : 0 });
        } else {
          const D = ATT[0] === s ? 1 : 0,
            sx = b.x >= 0 ? 1 : -1; // D défend ce but
          if (w.lastTouchTeam === D) siffle(w, 0.9, 'corner', 1 - D, sx * (P.HW - 0.4), zl - s * 0.4);
          else {
            ev(w, 'sortie', { haut: cy >= P.GH && Math.abs(cx) < P.GW / 2, team: 1 - D });
            siffle(w, 0.9, '6m', D, sx * 3, zl - s * 4.5);
          }
        }
        return;
      }
    }
    if (Math.abs(b.x) > P.HW + 0.1) {
      const sx = b.x > 0 ? 1 : -1;
      siffle(w, 0.6, 'touche', 1 - w.lastTouchTeam, sx * (P.HW - 0.15), clamp(b.z, -P.HL + 1, P.HL - 1));
    }
  }

  /* ---------- Fautes et hors-jeu ---------- */
  function foul(w, p, q, behind) {
    const T = q.team,
      D = p.team;
    w.fouls[D]++;
    let card = false;
    if (w.rnd() < (behind ? 0.45 : 0.12)) {
      card = true;
      p.yellow++;
      w.cards[D]++;
    }
    if (p === w.human) w.hs.fouls = (w.hs.fouls || 0) + 1;
    const pen = inArea(D, q.x, q.z);
    ev(w, 'faute', { by: p, on: q, card, pen, team: D });
    if (pen) siffle(w, 2, 'penalty', T, 0, ATT[T] * (P.HL - 9));
    else siffle(w, 1.7, 'cf', T, clamp(q.x, -P.HW + 1, P.HW - 1), clamp(q.z, -P.HL + 1.5, P.HL - 1.5));
    p.recoverT = 1;
    q.fallT = 2.3;
    q.recoverT = 1.1;
  }
  /* Un joueur qui se jette et prend l'homme sans toucher le ballon : faute, surtout par derrière. */
  function checkFouls(w, dt) {
    const o = w.owner;
    if (o) ((w.lastOwn = o), (w.lastOwnT = w.t));
    const v = o || (w.t - w.lastOwnT < 0.35 ? w.lastOwn : null);
    if (!v || v.hands) return;
    for (const p of w.players) {
      if (p.commitT <= 0) {
        p.hitChk = false;
        continue;
      }
      if (p.team === v.team || p.hitChk) continue;
      const dx = p.x - v.x,
        dz = p.z - v.z,
        d = Math.hypot(dx, dz);
      if (d > 0.72) continue;
      p.hitChk = true;
      const behind = (dx * v.fx + dz * v.fz) / (d || 1) < -0.25;
      if (w.rnd() < (behind ? 0.8 : 0.3)) {
        foul(w, p, v, behind);
        return;
      }
    }
  }
  function offsideLine(w, T) {
    // en profondeur vue de l'équipe T : avant-dernier adversaire, ballon et milieu de terrain
    let a = -1,
      c = -1;
    for (const q of w.teams[1 - T]) {
      const v = vOf(T, q.z);
      if (v > a) {
        c = a;
        a = v;
      } else if (v > c) c = v;
    }
    return Math.max(c, vOf(T, w.ball.z), P.HL);
  }
  /* ---------- Déplacement ---------- */
  /* Style de déplacement et gabarit par profil. acc/turn : adhérence au démarrage et en virage ; top : écart de vitesse de pointe (m/s) ;
   touch : longueur des touches de balle ; duel : impact au tacle. build, cad, arm, lean ne servent qu'à l'affichage.
   Compensation voulue : qui est vif est plus léger au duel, qui est lourd gagne ses duels. */
  const MV = {
    finisseur: { acc: 1.12, turn: 1.02, top: 0.15, touch: 1.0, duel: 1.0, build: 's', cad: 1.0, arm: 1.05, lean: 0.04 },
    ailier: { acc: 1.18, turn: 1.14, top: 0.35, touch: 1.18, duel: 0.86, build: 'v', cad: 0.89, arm: 1.2, lean: 0.05 },
    meneur: {
      acc: 1.0,
      turn: 1.2,
      top: -0.1,
      touch: 0.8,
      ct: 0.68,
      duel: 0.92,
      build: 'v',
      cad: 0.96,
      arm: 0.85,
      lean: -0.03,
    },
    recuperateur: {
      acc: 1.03,
      turn: 1.02,
      top: 0,
      touch: 0.95,
      duel: 1.12,
      build: 's',
      cad: 1.0,
      arm: 1.1,
      lean: 0.08,
    },
    central: {
      acc: 0.88,
      turn: 0.82,
      top: -0.1,
      touch: 1.08,
      duel: 1.2,
      build: 'p',
      cad: 1.08,
      arm: 0.95,
      lean: -0.01,
    },
    lateral: { acc: 1.09, turn: 1.04, top: 0.25, touch: 1.1, duel: 0.98, build: 's', cad: 0.95, arm: 1.12, lean: 0.04 },
    gardien: { acc: 0.96, turn: 0.95, top: -0.2, touch: 1.0, duel: 1.05, build: 'p', cad: 1.04, arm: 0.95, lean: 0.02 },
  };
  const BOTMV = ['gardien', 'central', 'central', 'ailier', 'recuperateur', 'ailier', 'finisseur', 'meneur'];
  /* Bots : mêmes styles, écarts réduits, sinon les attaquants vifs débordent sans cesse les centraux. */
  const BMV = {};
  for (const k in MV) {
    const m = MV[k],
      d = /ailier|finisseur/.test(k) ? 0.15 : 0.4,
      o = (BMV[k] = { ...m });
    for (const q of ['acc', 'turn', 'touch', 'duel']) o[q] = 1 + (m[q] - 1) * d;
    o.top = m.top * d;
    if (k === 'central') {
      o.acc = 1;
      o.turn = 0.97;
      o.top = 0;
    }
  }
  let _B = null; // ballon du match en cours, pour l'orientation des joueurs
  /* Course avec inertie : on démarre fort puis l'accélération s'éteint, on freine et on tourne avec une adhérence limitée. */
  function move(p, dx, dz, vmax, dt) {
    if (p.acro) return; // en l'air ou au sol : le geste se termine d'abord
    const f = 1 - Math.exp(-(p.isHuman ? 24 : 10) * dt);
    p.ix += (dx * vmax - p.ix) * f;
    p.iz += (dz * vmax - p.iz) * f;
    const sp = Math.hypot(p.vx, p.vz),
      g0 = (p.isHuman ? 1.08 : 1) * (p.beat > 0 ? 0.3 : 1) * (p.stag > 0 ? 0.4 : 1) * (p.burst > 0 ? 1.3 : 1),
      g = g0 * p.mv.acc * (p.sk && p.sk.kind !== 'feinte' ? 1.7 : 1),
      gt = g0 * p.mv.turn * (p.sk && VIF.test(p.sk.kind) ? 2.6 : 1);
    let ax = p.ix - p.vx,
      az = p.iz - p.vz;
    if (sp > 0.6) {
      const ux = p.vx / sp,
        uz = p.vz / sp;
      let al = ax * ux + az * uz,
        lt = ax * -uz + az * ux;
      if (sp > 3 && !p.sk && !(p.burst > 0) && !(p.skT > 0)) {
        const dem = Math.abs(lt) / (9.2 * gt * dt),
          d0 = p.isHuman ? 1.5 : TW.turn;
        if (dem > d0) al = Math.min(al, -Math.min(1, (dem - d0) / 3) * 5.5 * g * dt);
      } // virage serré : on freine pour tourner court, au lieu de glisser sur un grand arc
      al = clamp(al, -8.8 * g * dt, Math.max(1.2, 8.6 * (1 - 0.085 * sp)) * g * dt);
      lt = clamp(lt, -9.2 * gt * dt, 9.2 * gt * dt);
      ax = ux * al - uz * lt;
      az = uz * al + ux * lt;
    } else {
      const d = Math.hypot(ax, az),
        l = 8.6 * g * dt;
      if (d > l) {
        ax *= l / d;
        az *= l / d;
      }
    }
    p.vx += ax;
    p.vz += az;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.x = clamp(p.x, -P.HW - 2.5, P.HW + 2.5);
    p.z = clamp(p.z, -P.HL - 1.2, P.HL + 1.2);
    const s2 = Math.hypot(p.vx, p.vz),
      m = Math.hypot(dx, dz);
    let tx = p.fx,
      tz = p.fz,
      k = 9;
    if (p.lk && _B && s2 < (p.line === 'G' ? 9 : 3.4)) {
      tx = _B.x - p.x;
      tz = _B.z - p.z;
      const l = Math.hypot(tx, tz);
      if (l > 0.4) {
        tx /= l;
        tz /= l;
      } else {
        tx = p.fx;
        tz = p.fz;
      }
      k = 6;
    } // allure modérée : on garde le ballon à l'oeil
    else if (s2 > 0.6) {
      tx = p.vx / s2;
      tz = p.vz / s2;
    } else if (m > 0.2) {
      tx = dx / m;
      tz = dz / m;
    }
    k = Math.min(1, k * dt);
    let fx = p.fx + (tx - p.fx) * k,
      fz = p.fz + (tz - p.fz) * k;
    const fl = Math.hypot(fx, fz);
    if (fl < 1e-3) {
      fx = -p.fz;
      fz = p.fx;
    } else {
      fx /= fl;
      fz /= fl;
    }
    p.fx = fx;
    p.fz = fz;
    p.phase += s2 * dt * 2.6;
  }
  function goTo(p, tx, tz, vmax, dt, arrive) {
    let dx = tx - p.x,
      dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (arrive && !p.isHuman) {
      const out = p.line === 'G' ? p.tol || 0.4 : 0.95;
      if (d < 0.25) p.still = 1;
      else if (d > out) p.still = 0;
      if (p.still) {
        move(p, 0, 0, vmax, dt);
        p.ddx = p.ddz = 0;
        return;
      }
    } // en place : on s'arrête vraiment, sans micro-corrections
    if (d < 0.05) {
      move(p, 0, 0, vmax, dt);
      p.ddx = p.ddz = 0;
      return;
    }
    const s = arrive ? Math.min(1, d / 1.5) : 1;
    dx = (dx / d) * s;
    dz = (dz / d) * s;
    p.ddx = dx;
    p.ddz = dz;
    move(p, dx, dz, vmax, dt);
  }
  function face(p, tx, tz, dt) {
    if (p.acro) return;
    let dx = tx - p.x,
      dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) return;
    dx /= d;
    dz /= d;
    const k = Math.min(1, 8 * dt);
    let fx = p.fx + (dx - p.fx) * k,
      fz = p.fz + (dz - p.fz) * k;
    const fl = Math.hypot(fx, fz) || 1;
    p.fx = fx / fl;
    p.fz = fz / fl;
  }
  function home(w, p, o) {
    const T = p.team,
      b = w.ball,
      vb = clamp(vOf(T, b.z), 0, 70),
      poss = w.possTeam === T ? 1 : -1;
    let v;
    if (p.line === 'D')
      v = poss > 0 ? clamp(p.bv + 6 + (vb - 35) * 0.6, 7, 45) : clamp(p.bv + w.tw[T].line + (vb - 35) * 0.72, 5.5, 42);
    else if (p.line === 'M') v = clamp(p.bv + (vb - 35) * 0.65 + poss * 5, 13, 58);
    else v = clamp(p.bv + (vb - 35) * 0.6 + poss * 5, 22, 64);
    v += w.elan[T] * (p.line === 'D' ? 3.2 : 4.2) * (vb > 14 ? 1 : 0.3); // fin de match : mené, on monte ; devant, on recule
    if (p.line === 'M' && Math.abs(p.bu) < 9 && poss > 0) {
      for (const m of w.teams[T])
        if (m.line === 'D' && m !== p && vOf(T, m.z) > vb + 3 && vOf(T, m.z) > 30) {
          v = Math.min(v, m.bv + 8);
          break;
        }
    } // un défenseur est monté : le milieu axial couvre
    const u = clamp(
      p.bu * (poss > 0 ? 1 : 0.8) + xOf(T, b.x) * 0.35 - (poss < 0 && w.ia[T] ? biais(w, 1 - T) * w.tw[T].lec : 0),
      -20,
      20,
    ); // le bloc glisse vers le côté que l'adversaire préfère
    o.x = xOf(T, u);
    o.z = zOf(T, v);
    return o;
  }
  function nearestOpp(w, p) {
    let d = 1e9,
      r = null;
    for (const q of w.teams[1 - p.team]) {
      const dd = Math.hypot(q.x - p.x, q.z - p.z);
      if (dd < d) {
        d = dd;
        r = q;
      }
    }
    p._nd = d;
    return r;
  }
  function nearestOppDist(w, p) {
    nearestOpp(w, p);
    return p._nd;
  }
  function inArea(T, x, z) {
    return Math.abs(x) < P.PAW && vOf(T, z) < P.PAD && vOf(T, z) > -0.5;
  }

  /* ---------- Frappes ---------- */
  function doKick(w, p, dx, dz, speed, elev, spin, kind) {
    const b = w.ball,
      thr = w.restart && w.restart.type === 'touche';
    if (thr) {
      speed = clamp(speed * 0.68, 6.5, 10.5);
      elev = 12 * D2R;
      kind = 'throw';
      b.y = 2;
      b.x = w.restart.x * 0.985;
      b.z = w.restart.z;
      w.pbx = b.x;
      w.pbz = b.z;
    }
    const c = Math.cos(elev),
      s = Math.sin(elev);
    b.vx = dx * speed * c;
    b.vz = dz * speed * c;
    b.vy = speed * s;
    b.spin = spin || 0;
    b.top = _tp;
    if (b.y < P.R) b.y = P.R;
    p.throwing = false;
    w.owner = null;
    w.lastKicker = p;
    w.lastTouchTeam = p.team;
    w.possTeam = p.team;
    w.kickId++;
    w.leve = false;
    p.kickCd = 0.45;
    p.kickAnim = 1;
    p.touchCd = 0.3;
    p.hands = false;
    w.wallK = w.restart && w.restart.wall && kind === 'shot' ? w.kickId : -1;
    w.penK = w.restart && w.restart.type === 'penalty' ? w.kickId : -1;
    if (w.penK > 0) w.keepers[1 - p.team].pen = w.rnd() < 0.1 ? 0 : w.rnd() < 0.56 ? 1 : -1; // 1 : bon côté
    if (kind === 'shot') {
      w.shots[p.team]++;
      w.shotLive = true;
      w.shotTeam = p.team;
      w.shotBy = p;
      w.shotAssist = p.fedBy;
      w.passTarget = null;
      w.passFrom = null;
      if (p === w.human) w.hs.shots++;
    } else w.shotLive = false;
    if (w.offside && kind !== 'shot') {
      const L = offsideLine(w, p.team),
        free = w.restart && (w.restart.type === 'touche' || w.restart.type === '6m' || w.restart.type === 'corner');
      for (const m of w.teams[p.team]) m.offK = !free && m !== p && vOf(p.team, m.z) > L + 0.25 ? w.kickId : -1;
    }
    w.retro = kind === 'shot' || kind === 'clear' ? -1 : p.team;
    if (p === w.human && !w.restart && kind !== 'throw') {
      const h = w.lec.h;
      for (const q in h) h[q] = 0.3 + (h[q] - 0.3) * 0.93;
      h[kind === 'shot' ? 'tir' : 'pas'] += kind === 'shot' ? 1.6 : 0.8;
    }
    const wound = !!p.wind;
    p.wind = null;
    ev(w, 'kick', { kind, speed, p, wound });
  }
  function passSpeed(d) {
    return clamp(Math.sqrt(90 + 5.6 * d), 9, 26);
  }
  function passTo(w, p, m, through, sigmaDeg) {
    const b = w.ball,
      att = ATT[p.team],
      lead = through === true ? 6 : +through || 0;
    through = lead > 0;
    let tx = m.x,
      tz = m.z,
      d = Math.hypot(tx - b.x, tz - b.z);
    for (let i = 0; i < 2; i++) {
      const tt = d / (passSpeed(d) * 0.8);
      tx = m.x + m.vx * tt * (through ? 1.1 : 0.9);
      tz = m.z + m.vz * tt * (through ? 1.1 : 0.9);
      if (through) tz += att * lead;
      tx = clamp(tx, -P.HW + 1.5, P.HW - 1.5);
      tz = clamp(tz, -P.HL + 3, P.HL - 3);
      d = Math.hypot(tx - b.x, tz - b.z);
    }
    if (d < 0.5) d = 0.5;
    const r = rot((tx - b.x) / d, (tz - b.z) / d, gauss(w) * sigmaDeg * D2R);
    if (d > 24) {
      const th = 24 * D2R,
        v = Math.min(27, Math.sqrt((d * P.G) / Math.sin(2 * th)) * 1.13);
      doKick(w, p, r[0], r[1], v, th, 0, 'pass');
    } // passe longue lobée
    else doKick(w, p, r[0], r[1], passSpeed(d) * (through ? TW.thr : 1), 1.5 * D2R, 0, 'pass');
    w.passTarget = m;
    w.passFrom = p;
  }
  function bestPass(w, p, restart) {
    let best = null,
      bs = -1e9;
    const T = p.team,
      att = ATT[T],
      press = nearestOppDist(w, p),
      OL = w.offside && !(w.restart && w.restart.type !== 'cf' && w.restart.type !== 'kickoff') ? offsideLine(w, T) : 0;
    for (const m of w.teams[T]) {
      if (m === p) continue;
      const dx = m.x - p.x,
        dz = m.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 5 || d > 38) continue;
      if (OL && vOf(T, m.z) > OL - 0.1) continue;
      if (m.line === 'G' && (restart || press > 3.5 || p.line !== 'D')) continue;
      const lane = segDist2(w, T, p.x, p.z, m.x, m.z);
      const thrw = w.restart && w.restart.type === 'touche';
      if (lane < (thrw ? 0.8 : 1.3 + d * 0.07) && d <= 24) continue;
      if (thrw && d > 14) continue;
      const open = Math.min(nearestOppDist(w, m), 7);
      if (restart && open < 2.5) continue;
      let s = clamp((dz * att) / 14, -1, 1.2) * 0.9 + open * 0.13 + Math.min(lane, 5) * 0.16 - Math.abs(d - 12) * 0.03;
      if (d > 24) s -= 1.6;
      if (Math.abs(m.x) > 17 && d > 14) s -= 0.3;
      if (Math.hypot(m.x, m.z - att * P.HL) < 18) s += 0.3;
      if (m.isHuman) {
        s += 0.15;
        if (w.callT > 0) s += 1.6;
      }
      s += (w.rnd() - 0.5) * 0.2;
      if (s > bs) {
        bs = s;
        best = m;
      }
    }
    p.passScore = bs;
    return best;
  }
  function segDist2(w, T, x0, z0, x1, z1) {
    let m = 99;
    for (const q of w.teams[1 - T]) {
      const d = segDist(q.x, q.z, x0, z0, x1, z1);
      if (d < m) m = d;
    }
    return m;
  }
  /* ---------- Trajectoires calculées ---------- */
  let _tp = 0;
  const _b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
  function flyTo(y0, v, el, D) {
    // hauteur du ballon à la distance D (gravité + traînée)
    _b.x = 0;
    _b.z = 0;
    _b.y = Math.max(P.R + 0.021, y0);
    _b.vx = v * Math.cos(el);
    _b.vy = v * Math.sin(el);
    _b.vz = 0;
    _b.spin = 0;
    _b.top = _tp;
    for (let i = 0; i < 300 && _b.x < D; i++) {
      const vy = _b.vy;
      stepBall(_b, 1 / 90);
      if (vy < 0 && _b.vy >= 0 && _b.x < D) return -1;
    }
    return _b.x < D ? -1 : _b.y;
  }
  function endAt(y0, v, el, a, D, spin) {
    // point d'arrivée à la distance D : écart latéral et hauteur
    const r = rot(1, 0, a);
    _b.x = 0;
    _b.z = 0;
    _b.y = Math.max(P.R + 0.001, y0);
    _b.vx = r[0] * v * Math.cos(el);
    _b.vz = r[1] * v * Math.cos(el);
    _b.vy = v * Math.sin(el);
    _b.spin = spin || 0;
    _b.top = _tp;
    for (let i = 0; i < 360 && _b.x < D; i++) stepBall(_b, 1 / 120);
    return _b.x < D ? null : { lat: _b.z, y: _b.y };
  }
  function elevFor(y0, v, D, ty) {
    let a = 0.2 * D2R,
      c = 40 * D2R;
    for (let i = 0; i < 9; i++) {
      const m = (a + c) / 2;
      if (flyTo(y0, v, m, D) < ty) a = m;
      else c = m;
    }
    return (a + c) / 2;
  }
  function speedFor(y0, el, D, ty) {
    let a = 6,
      c = 36;
    for (let i = 0; i < 9; i++) {
      const m = (a + c) / 2;
      if (flyTo(y0, m, el, D) < ty) a = m;
      else c = m;
    }
    return (a + c) / 2;
  }
  /* Tir vers un point du but (tx,ty). err : écart-type angulaire en degrés. */
  function shotAt(w, p, tx, ty, speed, err, spin, chip) {
    const b = w.ball,
      gz = ATT[p.team] * P.HL;
    let dx = tx - b.x,
      dz = gz - b.z;
    const D = Math.hypot(dx, dz) || 1;
    dx /= D;
    dz /= D;
    let el;
    if (chip) {
      el = 36 * D2R;
      speed = speedFor(b.y, el, D, ty);
    } else el = ty < 0.3 ? 0.8 * D2R : elevFor(b.y, speed, D, ty);
    /* correction par simulation : l'effet et la traînée sont ceux du vrai ballon, le tir sans erreur arrive sur le point visé */
    if (ty >= 0.3 || spin) {
      let a = 0;
      for (let k = 0; k < 4; k++) {
        const e = endAt(b.y, speed, el, a, D, spin);
        if (!e) break;
        a -= e.lat / D;
        if (!chip) el = Math.max(0.2 * D2R, el - (e.y - ty) / D);
        else speed -= (e.y - ty) * 0.45;
      }
      const r0 = rot(dx, dz, a);
      dx = r0[0];
      dz = r0[1];
    }
    const r = rot(dx, dz, gauss(w) * err * D2R);
    doKick(w, p, r[0], r[1], speed, Math.max(0.2 * D2R, el + gauss(w) * err * 0.6 * D2R), spin || 0, 'shot');
  }
  /* Ballon levé qui redescend à hauteur de tête sur (tx,tz). */
  function lobTo(w, p, tx, tz, sigma, el) {
    const b = w.ball;
    let dx = tx - b.x,
      dz = tz - b.z;
    const D = Math.max(5, Math.hypot(dx, dz));
    const l = Math.hypot(dx, dz) || 1;
    el = (el || (D > 16 ? 31 : 38)) * D2R;
    const v = speedFor(b.y, el, D, 1.5),
      r = rot(dx / l, dz / l, gauss(w) * sigma * D2R);
    doKick(w, p, r[0], r[1], v * (1 + gauss(w) * 0.012 * sigma), el, 0, 'pass');
  }
  function lobMate(w, p, m, sigma, lead, box) {
    const b = w.ball,
      att = ATT[p.team];
    let tx = m.x,
      tz = m.z;
    for (let i = 0; i < 2; i++) {
      const t = Math.hypot(tx - b.x, tz - b.z) / 14 + 0.25;
      tx = clamp(m.x + m.vx * t * 0.8, -P.HW + 1, P.HW - 1);
      tz = clamp(m.z + m.vz * t * 0.8 + att * (lead || 0), -P.HL + 4, P.HL - 4);
    }
    if (box) tz = att * (P.HL - clamp(P.HL - tz * att, 6.5, 11));
    lobTo(w, p, tx, tz, sigma);
    w.passTarget = m;
    w.passFrom = p;
  }
  /* Centre : choix du receveur dans la surface selon la puissance (premier poteau -> second poteau). */
  function crossBall(w, p, pow, sigma) {
    const T = p.team,
      g = ATT[T] * P.HL,
      b = w.ball,
      side = b.x >= 0 ? 1 : -1,
      want = side * (3 - 7 * clamp(pow, 0, 1));
    let m = null,
      bs = 7;
    for (const q of w.teams[T]) {
      if (q === p || q.line === 'G' || Math.hypot(q.x, q.z - g) > 17) continue;
      const s = Math.abs(q.x - want);
      if (s < bs) {
        bs = s;
        m = q;
      }
    }
    if (m) lobMate(w, p, m, sigma, 0, true);
    else {
      lobTo(w, p, want, g - ATT[T] * 7.5, sigma);
      w.passTarget = null;
      w.passFrom = p;
    }
  }
  function pickMate(w, ax, az, pow) {
    const h = w.human;
    let best = null,
      bs = 9;
    for (const m of w.teams[h.team]) {
      if (m === h) continue;
      const dx = m.x - h.x,
        dz = m.z - h.z,
        d = Math.hypot(dx, dz);
      if (d < 2.5 || d > 45) continue;
      const an = Math.acos(clamp((dx * ax + dz * az) / d, -1, 1));
      if (an > 38 * D2R) continue;
      const a = an + (pow > 0.2 ? Math.abs(d - (5 + 30 * pow)) * 0.012 : d * 0.004);
      if (a < bs) {
        bs = a;
        best = m;
      }
    }
    return best;
  }
  function lunge(p, tx, tz, sp, T) {
    const lx = tx - p.x,
      lz = tz - p.z,
      ll = Math.hypot(lx, lz) || 1;
    p.ix = (lx / ll) * sp;
    p.iz = (lz / ll) * sp;
    p.commitT = T;
    p.cx = p.x + (lx / ll) * 4;
    p.cz = p.z + (lz / ll) * 4;
    p.vx = (lx / ll) * sp;
    p.vz = (lz / ll) * sp;
  }
  /* Élan : le geste part tout de suite, le ballon quitte le pied à l'instant du contact. */
  const WIND = { pass: 0.075, through: 0.08, cross: 0.12, shot: 0.16, clear: 0.1 };
  const KICK = { pass: 1, through: 1, cross: 1, shoot: 1 };
  function startWind(w, p, kind, ax, az, data) {
    const b = w.ball,
      d = Math.hypot(b.x - p.x, b.z - p.z),
      T = WIND[kind] + Math.max(0, d - 0.6) * 0.1 + (data && data.court > 0 ? (data.court < 1 ? data.court : 0.09) : 0);
    const lat = (b.x - p.x) * p.fz - (b.z - p.z) * p.fx;
    p.wind = { t: T, T, kind, ax, az, side: lat > 0 ? 1 : -1, data };
    ev(w, 'windup', { p, kind, T, mirror: lat > 0 });
  }
  function tickWind(w, dt) {
    const b = w.ball;
    for (const p of w.players) {
      const k = p.wind;
      if (!k) continue;
      const taking = w.restart && w.restart.taker === p;
      if (!taking && w.owner !== p) {
        p.wind = null;
        if (p.isHuman) {
          w.cmdStat.done--;
          w.cmdStat.cut++;
        }
        continue;
      } // ballon perdu pendant l'élan
      k.t -= dt;
      const f = 1 - Math.exp(-16 * dt);
      let fx = p.fx + (k.ax - p.fx) * f,
        fz = p.fz + (k.az - p.fz) * f;
      const l = Math.hypot(fx, fz);
      if (l > 1e-3) {
        p.fx = fx / l;
        p.fz = fz / l;
      }
      if (!taking) {
        // le ballon reste devant le pied d'appel
        const tx = p.x + p.fx * 0.42 + p.fz * 0.3 * k.side,
          tz = p.z + p.fz * 0.42 - p.fx * 0.3 * k.side,
          g = 12;
        b.vx = p.vx + (tx - b.x) * g;
        b.vz = p.vz + (tz - b.z) * g;
        b.spin = 0;
      }
      if (k.t <= 0) {
        if (p.isHuman) humanKick(w, p, k.data);
        else botKick(w, p, k.data);
        p.wind = null;
      }
    }
  }
  /* Un ordre donné trop tôt est gardé : tant qu'on a le ballon ou qu'il arrive sur nous, il attend le bon appui. */
  function processCmd(w, dt) {
    const c = w.cmd;
    if (!c || !w.human) {
      w.cmd = null;
      return;
    }
    const h = w.human,
      b = w.ball,
      o = w.owner,
      r = w.restart,
      S = w.cmdStat;
    if (!c.seen) {
      c.seen = 1;
      c.age = 0;
      S.given++;
    }
    c.age += dt;
    const mine = o === h || (!o && (w.passTarget === h || Math.hypot(b.x - h.x, b.z - h.z) < 4));
    if (c.age > (mine ? 3 : Math.max(0.6, c.ttl))) {
      w.cmd = null;
      if (mine) S.lost++;
      else S.cut++;
      return;
    }
    if (r && r.taker !== h) {
      w.cmd = null;
      S.given--;
      return;
    }
    if (h.wind || h.commitT > 0 || h.recoverT > 0 || h.acro) return;
    if (c.type === 'dive') {
      w.cmd = null;
      S.done++;
      startDive(w, h, c);
      return;
    }
    if (c.type === 'skill' && h.wind && c.coupe) {
      h.wind = null;
      h.skT = 0;
    }
    if (c.type === 'skill') {
      w.cmd = null;
      if (o === h && !r && skill(w, h, c.power ? c.ax : 0, c.power ? c.az : 0, c.kind)) S.done++;
      else S.cut++;
      return;
    }
    if (c.type === 'charge') {
      w.cmd = null;
      S.done++;
      if (o !== h) tryCharge(w, h);
      return;
    }
    if (c.type === 'slide' || c.type === 'poke') {
      // défense
      w.cmd = null;
      S.done++;
      if (o === h || h.diveT > 0 || (o && (o.hands || o.team === h.team))) return;
      const dx = b.x + b.vx * 0.12 - h.x,
        dz = b.z + b.vz * 0.12 - h.z,
        d = Math.hypot(dx, dz) || 1;
      if (c.type === 'slide') {
        if (d < 5) lunge(h, b.x + b.vx * 0.2, b.z + b.vz * 0.2, 6.8, 0.5);
        else lunge(h, h.x + c.ax, h.z + c.az, 6.8, 0.5);
        h.slid = 1;
      } else {
        h.pokeT = 0.13;
        const k = d < 2.4 ? 1 : 0;
        const ux = k ? dx / d : c.ax,
          uz = k ? dz / d : c.az;
        h.vx += ux * 1.6;
        h.vz += uz * 1.6;
        h.fx = ux;
        h.fz = uz;
        ev(w, 'windup', { p: h, kind: 'pass', T: 0.11, mirror: false });
      }
      ev(w, 'lunge');
      return;
    }
    if (o && o.team !== h.team) {
      w.cmd = null;
      S.cut++;
      return;
    }
    if (o && o !== h && o.team === h.team) {
      w.callT = 1.8;
      w.callKind = c.type;
      w.cmd = null;
      S.done++;
      ev(w, 'call', { kind: c.type });
      return;
    }
    if (o && o !== h) {
      return;
    }
    if (h.kickCd > 0 || Math.hypot(b.x - h.x, b.z - h.z) > 1.35 || (b.y > 1.3 && !h.throwing)) return;
    if (!o && !r && isOffside(w, h)) return;
    w.cmd = null;
    S.done++;
    S.wait += c.age;
    S.waitMax = Math.max(S.waitMax, c.age);
    if (h.hands) {
      b.y = c.type === 'pass' ? 0.6 : 0.9;
      h.fx = c.ax;
      h.fz = c.az;
    }
    if (h.throwing || h.hands || (!o && !r))
      humanKick(w, h, c); // touche, ou reprise en une touche
    else startWind(w, h, c.type === 'shoot' ? 'shot' : c.type, c.ax, c.az, c);
  }
  /* Double appui : PASSE part légèrement levée au-dessus d'une jambe, PROF. part lobée par-dessus la défense. */
  function leve(w, h, m, prof, pw, sig, ax, az) {
    const b = w.ball,
      att = ATT[h.team],
      el = prof ? 33 : 25;
    let tx,
      tz,
      D = 0;
    if (m) {
      tx = m.x;
      tz = m.z;
      for (let i = 0; i < 3; i++) {
        D = Math.hypot(tx - b.x, tz - b.z);
        const t = prof ? 0.35 + D / 15 : D / 13;
        tx = clamp(m.x + m.vx * t * 0.85, -P.HW + 1.2, P.HW - 1.2);
        tz = clamp(m.z + m.vz * t * 0.85 + (prof ? att * (3.5 + 8 * pw) : 0), -P.HL + 3.5, P.HL - 3.5);
      }
    } else {
      const d = prof ? 14 + 22 * pw : 7 + 12 * pw;
      tx = b.x + ax * d;
      tz = b.z + az * d;
    }
    D = Math.max(4, Math.hypot(tx - b.x, tz - b.z));
    const l = Math.hypot(tx - b.x, tz - b.z) || 1,
      r = rot((tx - b.x) / l, (tz - b.z) / l, gauss(w) * sig * 0.85 * D2R),
      land = Math.max(3.5, D * (prof ? 0.96 : 0.84));
    doKick(
      w,
      h,
      r[0],
      r[1],
      speedFor(b.y, el * D2R, land, 0.25) * (1 + gauss(w) * 0.01 * sig),
      el * D2R,
      prof ? 0 : 0,
      'pass',
    );
    w.passTarget = m || null;
    w.passFrom = h;
    w.leve = true;
  }
  function humanKick(w, h, c) {
    const b = w.ball;
    let ax = c.ax,
      az = c.az;
    const ps = Math.hypot(h.vx, h.vz),
      fp = Math.acos(clamp(ax * h.fx + az * h.fz, -1, 1)),
      A = w.attr;
    const thr = h.throwing,
      first = !w.owner && !w.restart;
    if (c.type !== 'shoot' || thr) {
      w.hs.passes++;
      const pw = clamp(c.power, 0, 1),
        sig = (0.8 + 0.3 * ps + fp * 2) * (1.15 - 0.05 * A.pass) + (first ? 1 : 0),
        m = pickMate(w, ax, az, pw),
        T = h.team;
      if (c.type === 'cross' && !thr) {
        if ((w.restart && w.restart.type === 'corner') || (vOf(T, b.z) > 46 && Math.abs(b.x) > 7)) {
          crossBall(w, h, pw, sig * 0.8);
          w.aimedAt = null;
        } else if (m) {
          lobMate(w, h, m, sig * 0.8, pw * 4);
          w.hs.aimed++;
          w.aimedAt = m;
        } else {
          const d = 12 + 26 * pw;
          lobTo(w, h, b.x + ax * d, b.z + az * d, sig);
          w.passTarget = null;
          w.passFrom = h;
          w.aimedAt = null;
        }
      } else if (c.lob && !thr) {
        leve(w, h, m, c.type === 'through', pw, sig, ax, az);
        if (m) w.hs.aimed++;
        w.aimedAt = m;
      } else if (m) {
        passTo(w, h, m, c.type === 'through' && !thr ? 4 + 7 * pw : 0, sig);
        w.hs.aimed++;
        w.aimedAt = m;
      } else {
        const rr = rot(ax, az, gauss(w) * sig * D2R);
        doKick(w, h, rr[0], rr[1], 9 + 16 * pw, 1.5 * D2R, 0, 'pass');
        w.passTarget = null;
        w.passFrom = h;
        w.aimedAt = null;
      }
    } else humanShot(w, h, c);
  }
  /* Tir : la jauge règle vitesse ET hauteur à l'arrivée. Autour de la moitié, le ballon est cadré ; dans le rouge, il passe au-dessus. */
  const HT = [
    [0, 0.12],
    [0.2, 0.2],
    [0.45, 1.0],
    [0.62, 1.55],
    [0.76, 2.0],
    [1, 4.6],
  ];
  function heightFor(p) {
    for (let i = 1; i < HT.length; i++)
      if (p <= HT[i][0]) {
        const a = HT[i - 1],
          c = HT[i];
        return a[1] + ((c[1] - a[1]) * (p - a[0])) / (c[0] - a[0]);
      }
    return 4.6;
  }
  /* Coup franc direct : vitesse la plus forte qui passe le mur (2,05 m à 6,4 m) et retombe à la hauteur demandée. */
  function wallPower(w, h, tx, p, far, th) {
    const b = w.ball,
      D = Math.hypot(tx - b.x, ATT[h.team] * P.HL - b.z),
      ty = th !== undefined ? Math.max(0.3, th) : Math.max(0.3, heightFor(p) * far);
    let v = 27;
    if (p < 0.8)
      for (; v > 14; v -= 0.75) {
        const el = elevFor(b.y, v, D, ty);
        if (flyTo(b.y, v, el, 6.4) > 2.05) break;
      }
    return { v: v + p, ty, spin: 0 };
  }
  /* Plan de tir : même calcul pour l'aperçu à l'écran et pour la frappe, donc le cercle affiché dit la vérité.
   c.u, c.h : point visé au doigt (-1 à 1 d'un poteau à l'autre vu du tireur, hauteur en m) ; sans eux, visée classique au joystick. */
  /* Angle qui restera à la frappe : le corps se tourne pendant l'élan (même calcul que tickWind). */
  function turnLeft(a) {
    let x = Math.cos(a),
      y = Math.sin(a);
    const f = 1 - Math.exp(-16 / 120);
    for (let i = 0; i < 19; i++) {
      x += (1 - x) * f;
      y -= y * f;
      const l = Math.hypot(x, y) || 1;
      x /= l;
      y /= l;
    }
    return Math.abs(Math.atan2(y, x));
  }
  const HDX = 1.5; // le cercle couvre 1,5 écart-type : environ deux tirs sur trois
  function shotPlan(w, h, c) {
    const b = w.ball,
      A = w.attr,
      ras = c.style === 'ras',
      p = clamp(c.power, 0.03, 1),
      ax = c.ax,
      az = c.az,
      gz = ATT[h.team] * P.HL,
      gx = -b.x,
      gd = gz - b.z,
      D = Math.hypot(gx, gd) || 1,
      near = nearestOppDist(w, h),
      sd = gd < 0 ? 1 : -1;
    const ps = Math.hypot(h.vx, h.vz),
      set = !!w.restart,
      first = !w.owner && !set,
      aimed = c.u !== undefined;
    let fp = Math.acos(clamp(ax * h.fx + az * h.fz, -1, 1));
    if (c.pre && w.owner === h) fp = turnLeft(fp);
    const off = Math.atan2(ax * gd - az * gx, ax * gx + az * gd) * (gd < 0 ? -1 : 1);
    if (D > 45 || (!aimed && Math.abs(off) > 60 * D2R)) return { out: true, p, D };
    const over = clamp((p - 0.74) / 0.26, 0, 1); // zone rouge de la jauge
    const E = [
      ['En pleine course', set ? 0 : 0.15 * ps],
      ['Corps mal orienté', set ? 0 : fp * 1.6],
      ['Sous pression', !set && near < 1.6 ? 0.9 : 0],
      ['Trop fort', 0.7 * p + over * 2.4],
      ['Reprise directe', first ? 1.3 : 0],
    ];
    let err = 0.75;
    for (const e of E) err += e[1];
    err *= 1.2 - 0.06 * A.shot;
    let style = c.style || (aimed && p < 0.45 && D > 9 ? 'fin' : null);
    if (style === 'fin') err *= 0.8;
    if (aimed) err *= c.man ? 0.95 : 1.15;
    err *= clamp(0.55 + D / 22, 0.7, 1); // de près, le geste est plus sûr
    let u, ty;
    const far = 0.6 + 0.4 * Math.min(D / 16, 1.7);
    if (aimed) {
      const m = c.man ? 1.35 : 1 - 0.4 / (P.GW / 2);
      u = clamp(c.u, -m, m);
      ty = clamp(c.h, 0.12, c.man ? P.GH + 0.9 : P.GH - 0.28) + over * 0.5;
    } else {
      u = clamp(off / (22 * D2R), -1, 1) * (1 - 0.4 / (P.GW / 2));
      ty = Math.max(0.12, heightFor(p) * far);
    }
    const tx = (aimed ? sd * u : (gd < 0 ? -1 : 1) * -u) * (P.GW / 2);
    let v = 10.5 + 21 * Math.pow(p, 0.8) + 0.25 * A.shot;
    if (style === 'fin') v *= 0.86;
    if (ras) {
      ty = 0.13;
      v = v * 1.02 + 0.4;
      err *= 1.45;
    }
    if (c.eff) {
      v *= 0.95 - 0.03 * Math.abs(c.eff);
      err *= 1.12 + 0.14 * Math.abs(c.eff);
    }
    if (style === 'chip') ty = aimed ? Math.max(0.8, ty) : 0.6 + 2.2 * p;
    /* risque de dévisser : appui trop long surtout, aggravé par la course, la pression, un corps mal placé, une reprise */
    if (w.feu && w.feu[h.team] > 0) err *= 0.78;
    const dev =
      clamp(
        (over * over * 0.34 + over * 0.12) * (1 + (set ? 0 : 0.05 * ps) + (near < 1.6 && !set ? 0.35 : 0)) +
          (set ? 0 : Math.max(0, fp - 0.9) * 0.07) +
          (first ? 0.05 : 0),
        0,
        0.7,
      ) *
      (1.25 - 0.07 * A.shot);
    const why = E.filter((e) => e[1] > 0.55).sort((a, b) => b[1] - a[1])[0];
    return {
      p,
      D,
      tx,
      ty,
      over,
      dev,
      eff: c.eff || 0,
      u: (tx * sd) / (P.GW / 2),
      err,
      v,
      style,
      rx: HDX * D * err * D2R,
      ry: HDX * 0.6 * D * err * D2R,
      why: why ? why[0] : '',
    };
  }
  function humanShot(w, h, c) {
    const b = w.ball,
      s = shotPlan(w, h, c),
      p = s.p;
    w.aimedAt = null;
    if (s.out) {
      const r = rot(c.ax, c.az, gauss(w) * 2 * D2R);
      doKick(w, h, r[0], r[1], 16 + 15.5 * p + 0.25 * w.attr.shot, (2 + 22 * p * p) * D2R, 0, 'shot');
      return;
    } // frappe hors du but
    if (s.dev > 0 && w.rnd() < s.dev) {
      // dévissé : le ballon part de travers, mou, avec un effet parasite
      const sg = w.rnd() < 0.5 ? -1 : 1,
        l = Math.hypot(s.tx - b.x, ATT[h.team] * P.HL - b.z) || 1,
        r = rot((s.tx - b.x) / l, (ATT[h.team] * P.HL - b.z) / l, sg * (8 + w.rnd() * 13) * D2R);
      doKick(
        w,
        h,
        r[0],
        r[1],
        s.v * (0.55 + w.rnd() * 0.25),
        (s.style === 'ras' ? 1 + w.rnd() * 5 : 4 + w.rnd() * 22) * D2R,
        sg * (40 + w.rnd() * 60),
        'shot',
      );
      ev(w, 'devisse', { p: h, human: true, fort: s.over > 0.15 });
      return;
    }
    if (s.style === 'chip') {
      shotAt(w, h, s.tx, s.ty, 14, s.err, 0, true);
      return;
    }
    if (w.restart && w.restart.type === 'cf' && w.restart.wall) {
      const g = wallPower(w, h, s.tx, p, 1, s.ty);
      shotAt(w, h, s.tx, g.ty, g.v, s.err * 0.75, s.eff * 70 * ATT[h.team], false);
      return;
    }
    if (c.plonge && s.style !== 'ras') {
      _tp = 95 * c.plonge;
      shotAt(w, h, s.tx, Math.max(0.7, s.ty), s.v, s.err * 1.15, 0, false);
      _tp = 0;
      return;
    } // plongeante : elle monte, puis tombe
    shotAt(
      w,
      h,
      s.tx,
      s.ty,
      s.v,
      s.err,
      s.eff
        ? s.eff * 165 * ATT[h.team]
        : s.style === 'fin'
          ? (s.tx > b.x ? 1 : -1) * (ATT[h.team] < 0 ? 1 : -1) * 55
          : 0,
      false,
    );
  }

  /* ---------- Possession et conduite ---------- */
  function isOffside(w, q) {
    // sifflé seulement si le joueur en position joue le ballon
    if (!w.offside || q.offK !== w.kickId || !w.passFrom || w.passFrom.team !== q.team) return false;
    ev(w, 'horsjeu', { team: q.team, human: q === w.human });
    siffle(w, 1, 'cf', 1 - q.team, clamp(q.x, -P.HW + 1, P.HW - 1), clamp(q.z, -P.HL + 3, P.HL - 3));
    return true;
  }
  /* Passe en retrait : un ballon donné du pied (ou à la touche) par un partenaire se joue au pied, jamais à la main, tant que personne d'autre ne l'a touché. */
  const retrait = (w, k) => w.retro === k.team;
  function setOwner(w, q, steal) {
    if (isOffside(w, q)) return;
    const from = w.passFrom,
      prev = w.owner;
    if (from && from.team === q.team && from !== q) {
      const n = ++w.chaine[q.team];
      w.chaine[1 - q.team] = 0;
      elan(w, q.team, n < 2 ? 0.02 : Math.min(0.09, 0.02 + 0.012 * n));
      if (n >= 3) ev(w, 'chaine', { team: q.team, n });
      q.fedBy = from;
      if (from === w.human) {
        w.hs.passOk++;
        ev(w, 'passOk');
      }
    } else {
      q.fedBy = null;
      if (from && from.team !== q.team && q === w.human) w.hs.inter++;
    }
    if (steal && prev) {
      elan(w, q.team, q.isHuman ? 0.15 : 0.1);
      if (!prev.isHuman) prev.recoverT = Math.max(prev.recoverT, TW.vol);
      if (q === w.human) {
        w.hs.tackles++;
      }
      if (prev === w.human) w.hs.losses++;
      ev(w, 'tacle', { human: q === w.human, lost: prev === w.human });
    } else if (from && from === w.human && from.team !== q.team) w.hs.losses++;
    if (w.aimedAt) {
      if (q === w.aimedAt) w.hs.hit++;
      w.aimedAt = null;
    }
    if (prev) prev.wind = null;
    if (!steal) q.ctlT = 0.26;
    if (from && from.team !== q.team) w.chaine[from.team] = 0;
    if (steal && prev) w.chaine[prev.team] = 0;
    if (w.possTeam !== q.team || w.lastTeam !== q.team) {
      if (w.lastTeam === 1 - q.team) w.perte[1 - q.team] = w.t;
      w.lastTeam = q.team;
    }
    if (w.retro >= 0 && !(q.line === 'G' && retrait(w, q))) w.retro = -1;
    else if (w.retro === q.team && q.isHuman === false && w.human && w.human.team === q.team) ev(w, 'retrait', { q });
    w.owner = q;
    q.holdT = 0;
    q.holdMax = HOLD[0] + w.rnd() * HOLD[1];
    q.thinkT = 0.12;
    q.intent = null;
    w.passTarget = null;
    w.passFrom = null;
    w.shotLive = false;
    w.lastTouchTeam = q.team;
    w.possTeam = q.team;
    if (q.line === 'G' && inArea(q.team, q.x, q.z) && !retrait(w, q)) q.hands = true;
  }
  function header(w, q) {
    if (isOffside(w, q)) return true;
    const b = w.ball,
      T = q.team,
      att = ATT[T],
      dg = Math.hypot(b.x, b.z - att * P.HL),
      own = vOf(T, b.z);
    let kind = null;
    if (q.isHuman) {
      if (!w.cmd || !KICK[w.cmd.type]) return false;
      kind = w.cmd.type;
      w.cmd = null;
      w.cmdStat.done++;
    } else if (dg < 13) kind = 'shoot';
    else if (own < 22 && w.lastTouchTeam !== T) kind = 'clear';
    else if (w.passTarget === q && (b.y < 1.7 || w.leve)) return false;
    else kind = own < 30 ? 'clear' : 'pass';
    if (kind === 'shoot' && dg < 22) {
      const k = w.keepers[1 - T],
        lv = T === 1 ? [1.3, 1, 0.8][w.lv] : 1;
      shotAt(
        w,
        q,
        (k.x > 0 ? -1 : 1) * (P.GW / 2 - 0.7),
        0.3 + w.rnd() * 1.3,
        12.5 + w.rnd() * 3,
        5 * (q.isHuman ? 0.8 : lv),
        0,
        false,
      );
      ev(w, 'tete', { human: q.isHuman });
      return true;
    }
    if (kind !== 'clear') {
      const m = q.isHuman ? pickMate(w, q.fx, q.fz, 0) : bestPass(w, q, false);
      if (m && Math.hypot(m.x - q.x, m.z - q.z) < 16) {
        const l = Math.hypot(m.x - b.x, m.z - b.z) || 1,
          r = rot((m.x - b.x) / l, (m.z - b.z) / l, gauss(w) * 4 * D2R);
        doKick(w, q, r[0], r[1], clamp(6 + l * 0.45, 7, 13), 2 * D2R, 0, 'pass');
        w.retro = -1;
        w.passTarget = m;
        w.passFrom = q;
        return true;
      }
    }
    const r = rot(q.x > 0 ? 0.4 : -0.4, att, gauss(w) * 12 * D2R),
      l = Math.hypot(r[0], r[1]);
    doKick(w, q, r[0] / l, r[1] / l, 12 + w.rnd() * 3, 28 * D2R, 0, 'clear');
    w.passFrom = null;
    w.passTarget = null;
    return true;
  }
  /* Tacle debout du joueur humain : court, sans se jeter. Réussi si l'on est bien placé, peu coûteux si l'on rate. */
  function tickPoke(w, dt) {
    const h = w.human;
    if (!h || h.pokeT <= 0) return;
    h.pokeT -= dt;
    if (h.pokeT > 0) return;
    const o = w.owner,
      b = w.ball,
      d = Math.hypot(b.x - h.x, b.z - h.z);
    if (o && o.team !== h.team && !o.hands && d < 1.45 + 0.03 * w.attr.def) {
      const od = Math.hypot(b.x - o.x, b.z - o.z) || 1,
        sh = ((h.x - o.x) * (b.x - o.x) + (h.z - o.z) * (b.z - o.z)) / (od * (Math.hypot(h.x - o.x, h.z - o.z) || 1)); // 1 : face au ballon, -1 : dans le dos
      if (
        w.rnd() <
        clamp(0.68 + 0.32 * sh + (h.mv.duel - 1) * 0.7 + 0.03 * (w.attr.def - 3) - (d > 1 ? 0.15 : 0), 0.08, 0.95)
      ) {
        b.vx = h.vx * 0.5;
        b.vz = h.vz * 0.5;
        h.kickCd = 0;
        setOwner(w, h, true);
        return;
      }
    }
    h.recoverT = 0.32;
  }
  function anticipateJump(w) {
    // saut déclenché juste avant l'arrivée du ballon
    const b = w.ball,
      t = 0.2;
    if (w.owner || b.y < 1.3 || Math.hypot(b.vx, b.vz) > 17) return;
    const y = b.y + b.vy * t - 0.5 * P.G * t * t;
    if (y < 1.75 || y > 2.55) return;
    const x = b.x + b.vx * t,
      z = b.z + b.vz * t;
    for (const p of w.players)
      if (
        p.line !== 'G' &&
        !p.acro &&
        p.jumpT <= 0 &&
        p !== w.lastKicker &&
        !(w.leve && p === w.passTarget && !p.isHuman && vOf(p.team, p.z) < 57) &&
        !p.throwing &&
        Math.hypot(x - p.x - p.vx * t, z - p.z - p.vz * t) < 0.75 &&
        (!p.isHuman || w.cmd)
      )
        p.jumpT = 0.5;
  }
  /* ---------- Gestes acrobatiques ----------
   Retourné et tête plongeante. Ils partent seuls quand on tire (TIR gardé pour un ballon en l'air, ou choix du bot), si le ballon doit
   passer au bon endroit au moment du contact. Le corps est engagé : si le ballon n'est pas au rendez-vous, le geste est manqué et le joueur est au sol.
   T : instant du contact, D : durée relevé compris (mêmes durées que les clips), h : hauteur du contact, av : distance du ballon devant le bassin. */
  const ACRO = {
      retourne: { T: 0.33, D: 1.6, h: 1.88, bas: 1.45, haut: 2.05, av: 0.25, but: 15, rate: 0.3, err: 6.5, v: 16.5 },
      plongeante: { T: 0.32, D: 1.7, h: 1.08, bas: 0.55, haut: 1.32, av: 0.8, but: 17, rate: 0.14, err: 4.6, v: 15 },
    },
    _ac = { x: 0, y: 0, z: 0 };
  function acrobatie(w) {
    const b = w.ball;
    if (w.owner || w.mode !== 'play' || w.so || (b.y < 0.45 && b.vy < 3) || b.y > 6 || Math.abs(b.z) < P.HL - 20)
      return;
    const hv = Math.hypot(b.vx, b.vz);
    if (hv < 2.5 || hv > 21) return;
    const T = b.z * ATT[0] > 0 ? 0 : 1,
      gz = ATT[T] * P.HL;
    let vu = false;
    for (const p of w.teams[T]) {
      if (
        p.line === 'G' ||
        p.acro ||
        p.wind ||
        p.throwing ||
        p === w.lastKicker ||
        p.fallT > 0 ||
        p.recoverT > 0 ||
        p.commitT > 0 ||
        p.stag > 0 ||
        p.beat > 0 ||
        p.jumpT > 0 ||
        p.kickCd > 0
      )
        continue;
      if (p.isHuman ? !(w.cmd && w.cmd.type === 'shoot') : p.acK === w.kickId) continue;
      if (Math.hypot(b.x - p.x, b.z - p.z) > 9) continue;
      if (!vu) {
        vu = true;
        Object.assign(_ac, b);
        for (let i = 0; i < 30; i++) stepBall(_ac, 0.011);
      }
      const a = _ac,
        D = Math.hypot(a.x, gz - a.z) || 1,
        ux = -a.x / D,
        uz = (gz - a.z) / D;
      if (D > 17 || (gz - a.z) * ATT[T] < 1.5) continue;
      let k = null,
        cx = 0,
        cz = 0,
        fx = 0,
        fz = 0;
      const qx = p.x + p.vx * 0.33,
        qz = p.z + p.vz * 0.33;
      if (
        a.y >= ACRO.retourne.bas &&
        a.y <= ACRO.retourne.haut &&
        D < ACRO.retourne.but &&
        p.fx * ux + p.fz * uz < -0.1
      ) {
        // dos au but, ballon à hauteur d'épaule
        fx = -ux;
        fz = -uz;
        cx = a.x - fx * ACRO.retourne.av;
        cz = a.z - fz * ACRO.retourne.av;
        if (Math.hypot(cx - p.x, cz - p.z) < 1.1 && Math.hypot(cx - qx, cz - qz) < 0.75) k = 'retourne';
      } else if (a.y >= ACRO.plongeante.bas && a.y <= ACRO.plongeante.haut) {
        // lancé vers le but, ballon trop loin pour le pied
        const dx = a.x - p.x,
          dz = a.z - p.z,
          l = Math.hypot(dx, dz) || 1;
        fx = dx / l;
        fz = dz / l;
        const e = l - ACRO.plongeante.av,
          v = p.vx * fx + p.vz * fz;
        if (
          fx * ux + fz * uz > 0.35 &&
          v > 2.6 &&
          e > 0.9 &&
          e < 2.6 &&
          e < v * 0.33 + 1 &&
          Math.hypot(a.x - qx, a.z - qz) > 0.6
        ) {
          k = 'plongeante';
          cx = p.x + fx * e;
          cz = p.z + fz * e;
        }
      }
      if (!k) continue;
      if (!p.isHuman) {
        p.acK = w.kickId;
        if (w.rnd() > (k === 'retourne' ? 0.16 : 0.45)) continue;
      } // une seule décision par ballon : le geste reste rare
      const A = ACRO[k];
      p.acro = {
        k,
        t: 0,
        T: A.T,
        D: A.D,
        x0: p.x,
        z0: p.z,
        cx,
        cz,
        bx: a.x,
        by: a.y,
        bz: a.z,
        dy: clamp(a.y - A.h, -0.4, 0.2),
        v0x: p.vx,
        v0z: p.vz,
        fait: false,
        c: p.isHuman ? w.cmd : null,
      };
      if (p.isHuman) {
        w.cmd = null;
        w.cmdStat.done++;
      }
      p.fx = fx;
      p.fz = fz;
      p.sprinting = false;
      p.sk = null;
      p.vx = (cx - p.x) / A.T;
      p.vz = (cz - p.z) / A.T;
      ev(w, 'acro', { p, k });
      return;
    }
  }
  function stepAcro(w, p, dt) {
    const a = p.acro,
      b = w.ball,
      A = ACRO[a.k];
    if (p.fallT > 0) {
      p.acro = null;
      return;
    }
    a.t += dt;
    if (!a.fait) {
      const u = Math.min(1, a.t / a.T);
      p.x = a.x0 + (a.cx - a.x0) * u;
      p.z = a.z0 + (a.cz - a.z0) * u;
      if (u < 1) return;
      a.fait = true;
      p.vx *= a.k === 'retourne' ? 0.25 : 0.8;
      p.vz *= a.k === 'retourne' ? 0.25 : 0.8;
      if (w.owner || w.mode !== 'play' || Math.hypot(b.x - a.bx, b.y - a.by, b.z - a.bz) > 0.42) {
        ev(w, 'acrovide', { p, k: a.k, o: !!w.owner, d: Math.hypot(b.x - a.bx, b.y - a.by, b.z - a.bz) });
        return;
      } // le ballon n'est plus là : il passe
      if (isOffside(w, p)) return;
      if (w.rnd() < A.rate * (p.isHuman ? 1.15 - 0.05 * w.attr.shot : 1)) {
        p.kickCd = 0.4;
        ev(w, 'acrorate', { p, k: a.k });
        return;
      }
      const K = w.keepers[1 - p.team],
        lv = p.team === 1 ? [1.3, 1, 0.8][w.lv] : 1;
      let tx = (K.x > 0 ? -1 : 1) * (P.GW / 2 - 0.6),
        ty = 0.3 + w.rnd() * 1.5;
      if (a.c) {
        const s = shotPlan(w, p, a.c);
        if (!s.out) {
          tx = clamp(s.tx, -P.GW / 2 + 0.35, P.GW / 2 - 0.35);
          ty = clamp(s.ty, 0.2, P.GH - 0.3);
        }
      }
      shotAt(w, p, tx, ty, A.v + w.rnd() * 3, A.err * lv, 0, false);
      ev(w, 'acrotir', { p, k: a.k, human: p.isHuman });
      return;
    }
    const f = Math.exp(-(a.k === 'retourne' ? 6 : 3.4) * dt);
    p.vx *= f;
    p.vz *= f;
    p.x = clamp(p.x + p.vx * dt, -P.HW - 1, P.HW + 1);
    p.z = clamp(p.z + p.vz * dt, -P.HL - 1, P.HL + 1);
    if (a.t >= a.D) {
      p.acro = null;
      p.vx = p.vz = p.ix = p.iz = 0;
    }
  }
  function ownership(w) {
    const b = w.ball;
    let o = w.owner;
    if (o && o.hands) return;
    if (o && (Math.hypot(b.x - o.x, b.z - o.z) > 2.4 || b.y > 1.2)) {
      o = w.owner = null;
    }
    for (const q of w.players) {
      if (q === o || q.kickCd > 0 || q.acro || (!o && q.beat > 0)) continue;
      const d = Math.hypot(b.x - q.x, b.z - q.z);
      const hr = !q.isHuman
        ? 0.85
        : !o && w.passTarget && w.passTarget.team !== q.team
          ? [1.3, TW.hi, TW.hi - 0.1][w.lv]
          : 1.3;
      if (d > hr) continue;
      if (!o && q.isHuman && w.cmd && KICK[w.cmd.type] && b.y < 1.3) continue; // reprise en une touche
      if (o) {
        if (q.team === o.team || q.recoverT > 0 || q.beat > 0 || q.stag > 0) continue;
        if (
          (o.shield || (o.sk && o.sk.kind === 'roulette')) &&
          q.line !== 'G' &&
          (q.x - o.x) * (b.x - o.x) + (q.z - o.z) * (b.z - o.z) < 0.12 * d
        )
          continue; // ballon protégé : il faut le contourner
        const lim =
          q.line === 'G'
            ? 0.8
            : q.commitT > 0
              ? q.isHuman
                ? 0.66 + 0.03 * w.attr.def
                : o.isHuman
                  ? 0.495 - 0.015 * w.attr.drib - (o.mv.duel - 1) * 0.2
                  : 0.75 * q.mv.duel
              : q.isHuman
                ? TW.hs
                : o.isHuman &&
                    !o.sk &&
                    !(o.burst > 0) &&
                    q.line !== 'G' &&
                    Math.hypot(o.vx, o.vz) > 3 &&
                    (q.x - o.x) * o.vx + (q.z - o.z) * o.vz >
                      0.6 * Math.hypot(q.x - o.x, q.z - o.z) * Math.hypot(o.vx, o.vz)
                  ? [0.3, TW.mur, TW.mur + 0.06][w.lv] - 0.02 * (w.attr.drib - 3)
                  : 0.5;
        if (d > lim * (1 + 0.45 * (w.q[q.team] - (o.isHuman ? 0 : w.q[o.team])))) continue;
        if (q.commitT > 0 && (q.x - o.x) * o.fx + (q.z - o.z) * o.fz < -0.1 && d > 0.36) continue; // dans le dos : l'adversaire fait écran, c'est la faute qui guette
        if (o.holdT < (q.isHuman ? (q.commitT > 0 ? 0.15 : 0.4) : o.isHuman ? 0.7 : TW.gr)) continue; // le temps d'un contrôle
        if (b.y < 0.6 && d < Math.hypot(b.x - o.x, b.z - o.z) + (o.isHuman ? -0.05 : 0.04)) {
          const gl = q.commitT > 0.05;
          b.vx = q.vx * 0.6;
          b.vz = q.vz * 0.6;
          q.touchCd = 0.2;
          q.commitT = 0;
          q.tapT = 0.14;
          setOwner(w, q, true);
          if (gl && !o.isHuman && w.rnd() < 0.4) {
            o.fallT = 2.2;
            o.recoverT = 2;
          }
          return;
        } // tacle réussi
      } else {
        if (q.line === 'G' && inArea(q.team, b.x, b.z) && !retrait(w, q)) continue; // le gardien joue à la main
        /* le ballon va au bout de sa course : rien ne se passe avant que le pied, la jambe ou le corps ne le touche vraiment */
        const rx = b.x - q.x,
          rz = b.z - q.z,
          rvx = b.vx - q.vx,
          rvz = b.vz - q.vz,
          rel = Math.hypot(rvx, rvz, b.vy),
          v2 = rvx * rvx + rvz * rvz,
          tca = v2 > 0.2 ? Math.max(0, -(rx * rvx + rz * rvz) / v2) : 0,
          dm = Math.hypot(rx + rvx * tca, rz + rvz * tca),
          mine = w.passTarget === q || q.isHuman;
        const ici = tca <= DTB || d < 0.36,
          ya = b.y > P.R + 0.05 ? b.y + b.vy * tca - 4.9 * tca * tca : b.y;
        const ctl = d < (q.isHuman ? hr : 0.8) && b.y < (q.isHuman ? 0.9 : 0.6) && rel <= (mine ? 22 : 17),
          bas = b.y < 0.6 && rel > 5 && q !== w.lastKicker;
        if ((ctl || bas) && dm < 0.8 && tca < 0.13 && q.fallT <= 0) q.tapT = 0.09; // la jambe sort à la rencontre du ballon
        if (ctl) {
          if (!ici && ya < (q.isHuman ? 0.9 : 0.6)) {
            if (dm > 0.42 && d < 1.4) {
              const st = Math.min(dm - 0.4, (mine ? 3.2 : 1.6) * DTB),
                ux = (rx + rvx * tca) / dm,
                uz = (rz + rvz * tca) / dm;
              q.x += ux * st;
              q.z += uz * st;
            }
            continue;
          } // pas d'ajustement vers la trajectoire
          const k = q.isHuman ? 0.05 : rel > 18 ? 0.38 : rel > 12 ? 0.2 : 0.07;
          b.vx = q.vx + rvx * k;
          b.vz = q.vz + rvz * k;
          b.vy = Math.min(0, b.vy) * 0.2;
          b.spin = 0;
          b.top = 0;
          q.touchCd = 0.15;
          q.tapT = 0.12;
          setOwner(w, q, false);
          return;
        }
        if (q.chestT > 0) continue;
        if (
          b.y >= 1.25 &&
          b.y < 2.45 &&
          d < 0.8 &&
          q !== w.lastKicker &&
          (q.jumpT > 0 || b.y < 1.95) &&
          Math.hypot(b.vx, b.vz) < 17
        ) {
          if (!ici && ya >= 1.3 && ya < 2.4) continue;
          if (header(w, q)) return;
        }
        if (d < 0.55 && b.y >= 0.6 && b.y < 1.7 && rel <= (mine ? 18 : 13) && q !== w.lastKicker) {
          // amorti poitrine : le ballon retombe devant
          if (!ici && d > 0.3 && ya > 0.6 && ya < 1.7) continue;
          b.vx = q.vx * 0.85 + q.fx * 0.5 + rvx * 0.08;
          b.vz = q.vz * 0.85 + q.fz * 0.5 + rvz * 0.08;
          b.vy = -1;
          b.spin = 0;
          b.top = 0;
          w.lastTouchTeam = q.team;
          q.chestT = 0.6;
          continue;
        }
        if (q === w.lastKicker || rel <= 5) continue;
        if (b.y < 0.6 && d < 0.8 && dm >= 0.3) {
          // contre : il tend la jambe, le ballon repart selon l'endroit du pied touché
          if (!ici) continue;
          if (q.fallT > 0 || w.rnd() < clamp((dm - 0.62) * 3, 0, 0.5)) {
            q.kickCd = 0.12;
            continue;
          }
          const u = clamp(gauss(w) * 0.5, -0.97, 0.97),
            l = Math.sqrt(v2) || 1,
            ix = -rvx / l,
            iz = -rvz / l,
            c = Math.sqrt(1 - u * u);
          devie(w, q, ix * c - iz * u, iz * c + ix * u, rel, 0.42);
          return;
        }
      }
    }
    corpsBallon(w, DTB);
  }
  const DTB = 1 / 120;
  /* Le ballon repart d'un contact : la part qui arrive de face est amortie, la part qui glisse est gardée. (nx, nz) va du corps vers le ballon. */
  function devie(w, q, nx, nz, rel, e) {
    const b = w.ball,
      rvx = b.vx - q.vx,
      rvz = b.vz - q.vz,
      vn = rvx * nx + rvz * nz,
      tx = rvx - vn * nx,
      tz = rvz - vn * nz,
      G = w.shotLive && w.shotTeam !== q.team,
      bz = b.vz,
      v0 = Math.hypot(b.vx, b.vz);
    b.vx = q.vx * 0.8 - vn * e * nx + tx * 0.74;
    b.vz = q.vz * 0.8 - vn * e * nz + tz * 0.74;
    b.vy = Math.abs(b.vy) * 0.35 + Math.min(4.2, -Math.min(0, vn) * (0.05 + 0.17 * w.rnd()));
    b.spin = 0;
    b.top = 0;
    w.lastKicker = q;
    w.lastTouchTeam = q.team;
    w.retro = -1;
    q.kickCd = 0.3;
    q.tapT = 0.1;
    w.passTarget = null;
    if (G && b.vz * bz > 0 && Math.abs(b.vz) > 8 && Math.hypot(b.vx, b.vz) > 0.55 * v0) {
      const k = w.keepers[q.team];
      if (!k.dv) k.reactT = Math.max(k.reactT, 0.1) + 0.09;
    } else w.shotLive = false; // tir dévié : le gardien est pris à contre-pied
    ev(w, 'block', { p: q });
  }
  /* Corps solides : un ballon libre ne traverse personne, il rebondit sur ce qu'il touche (jambes, buste, tête). */
  function corpsBallon(w, dt) {
    const b = w.ball;
    if (w.owner || w.inGoal) return;
    for (const q of w.players) {
      if (q.dv || q.acro || (q.kickCd > 0 && q === w.lastKicker) || (q.beat > 0 && b.y < 0.6)) continue; // défenseur éliminé jambes ouvertes : le petit pont passe
      const sol = q.fallT > 0.5 && q.fallT < 2,
        H = sol ? 0.35 : 1.82 + (q.jumpT > 0 ? 0.3 : 0);
      if (
        b.y > H + 0.05 ||
        (q === w.passTarget && b.y < 0.9) ||
        (q.line === 'G' && w.mode === 'play' && inArea(q.team, b.x, b.z) && !retrait(w, q))
      )
        continue;
      const R = (sol ? 0.3 : b.y < 0.85 ? 0.13 : b.y < 1.5 ? 0.2 : 0.11) + P.R,
        rx = b.x - q.x,
        rz = b.z - q.z,
        rvx = b.vx - q.vx,
        rvz = b.vz - q.vz,
        A = rvx * rvx + rvz * rvz,
        B = rx * rvx + rz * rvz,
        C = rx * rx + rz * rz - R * R;
      if (B >= 0 || A < 0.25 || C > A * dt * dt * 2 + 1) continue;
      let t = 0;
      if (C > 0) {
        const D = B * B - A * C;
        if (D < 0) continue;
        t = (-B - Math.sqrt(D)) / A;
        if (t > dt) continue;
      }
      const px = rx + rvx * t,
        pz = rz + rvz * t,
        l = Math.hypot(px, pz) || 1,
        nx = px / l,
        nz = pz / l;
      b.x += b.vx * t;
      b.z += b.vz * t;
      if (w.mode === 'play') {
        devie(w, q, nx, nz, Math.sqrt(A), b.y < 0.85 ? 0.4 : b.y < 1.5 ? 0.26 : 0.5);
        if (b.y > 0.85 && Math.sqrt(A) > 13) stagger(q, -nx, -nz, 0.16);
        return;
      }
      const vn = rvx * nx + rvz * nz;
      b.vx -= 1.35 * vn * nx;
      b.vz -= 1.35 * vn * nz;
      return;
    }
  }
  /* Conduite du joueur humain : le ballon suit un point devant le pied, qui avance et recule au rythme des touches.
   Il tourne autour du joueur à vitesse limitée : un crochet reste un geste, pas une téléportation. */
  /* Longueur d'une foulée complète (deux pas) selon l'allure : mêmes repères que les animations. */
  const FOUL = [
    [1.315, 1.491],
    [3.2, 2.352],
    [4.7, 3.126],
    [6.3, 3.622],
    [8, 3.856],
  ];
  function foulee(v) {
    if (v <= FOUL[0][0]) return FOUL[0][1];
    for (let i = 1; i < FOUL.length; i++)
      if (v < FOUL[i][0]) {
        const a = FOUL[i - 1],
          b = FOUL[i];
        return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
      }
    return FOUL[4][1];
  }
  function closeControl(w, p, dx, dz, dt) {
    const b = w.ball,
      rx = b.x - p.x,
      rz = b.z - p.z,
      d = Math.hypot(rx, rz);
    if (b.y > 0.6 || d > 1.7 || p.hands) return false;
    const m = Math.hypot(dx, dz),
      sp = Math.hypot(p.vx, p.vz),
      run = p.sprinting && !(p.isHuman && w.cmd),
      adr = p.isHuman ? w.attr.drib : p.team === 1 ? [1.5, 3, 4.2][w.lv] : 3;
    let ux = p.fx,
      uz = p.fz;
    if (m > 0.15) {
      ux = dx / m;
      uz = dz / m;
    }
    if (p.bdx == null || p.holdT < 0.03) {
      const l = d || 1;
      p.bdx = d > 0.1 ? rx / l : ux;
      p.bdz = d > 0.1 ? rz / l : uz;
    }
    /* changement de direction : une touche qui coupe la trajectoire (le ballon file en ligne droite vers sa nouvelle place, il ne tourne pas autour du joueur) */
    const rate = (run ? 4.8 + 0.4 * adr : 8.2 + 0.6 * adr) * p.mv.turn * (p.sk && VIF.test(p.sk.kind) ? 2.4 : 1),
      cx = ux - p.bdx,
      cz = uz - p.bdz,
      c = Math.hypot(cx, cz);
    p.cutT = Math.max(0, (p.cutT || 0) - dt);
    if (c > 0.02) {
      if (!p.cut && c > 0.3) {
        p.cutS = p.bdx * uz - p.bdz * ux >= 0 ? 1 : -1;
        p.cutT = 0.17;
      }
      const st = Math.min(c, rate * 0.8 * dt);
      p.bdx += (cx / c) * st;
      p.bdz += (cz / c) * st;
    } else {
      p.bdx = ux;
      p.bdz = uz;
    }
    p.cut = c > 0.3 ? 1 : 0;
    p.dph = p.gph !== undefined ? p.gph : (p.dph || 0) + (dt * sp) / foulee(sp); // une touche par foulée complète, calée sur la cadence de course : le pied arrive sur le ballon en l'air, pas en appui
    const n = Math.floor(p.dph),
      hz = Math.abs(Math.sin(n * 12.9898 + p.slot * 7.3 + p.team) * 43758.5453) % 1; // chaque touche est un peu différente
    const k = 0.5 - 0.5 * Math.cos(p.dph * 2 * Math.PI),
      mv = Math.min(1, sp / 4),
      reach = 0.42 + mv * p.mv.touch * (run ? 0.18 + 0.5 * k : 0.06 + 0.2 * k) * (0.84 + 0.32 * hz);
    const bl = Math.hypot(p.bdx, p.bdz),
      sv = 0.05 * mv + (p.cutS || 1) * Math.max(0, 0.55 - bl) * 0.45,
      px = -uz,
      pz = ux; // un pied puis l'autre ; en demi-tour le ballon passe à côté des appuis
    let X = p.x + p.bdx * reach + px * sv,
      Z = p.z + p.bdz * reach + pz * sv;
    if (!p.isHuman) {
      X = clamp(X, -P.HW + 0.3, P.HW - 0.3);
      Z = clamp(Z, -P.HL + 0.3, P.HL - 0.3);
    } // un bot garde le ballon du bon côté de la ligne
    let ex = (X - b.x) * 13,
      ez = (Z - b.z) * 13;
    const e = Math.hypot(ex, ez),
      cap = run ? 5.5 : 7;
    if (e > cap) {
      ex *= cap / e;
      ez *= cap / e;
    }
    b.vx = p.vx + ex;
    b.vz = p.vz + ez;
    if (b.y <= P.R + 0.02) b.vy = 0;
    b.spin = 0;
    w.lastTouchTeam = p.team;
    return true;
  }
  function dribble(w, p, dx, dz) {
    const b = w.ball;
    if (p.touchCd > 0 || b.y > 0.5 || p.hands) return;
    const rx = b.x - p.x,
      rz = b.z - p.z;
    if (Math.hypot(rx, rz) > 0.85) return;
    const m = Math.hypot(dx, dz),
      bs = Math.hypot(b.vx, b.vz);
    if (m < 0.15) {
      if (bs > 0.4) {
        b.vx = p.vx * 0.5;
        b.vz = p.vz * 0.5;
        p.touchCd = 0.2;
      }
      return;
    } // arrêt du ballon
    const ux = dx / m,
      uz = dz / m,
      ahead = rx * ux + rz * uz,
      along = b.vx * ux + b.vz * uz;
    const pv = Math.max(0, p.vx * ux + p.vz * uz),
      align = bs > 0.3 ? along / bs : -1;
    if (ahead < 0.35 || align < 0.94 || (ahead < 0.6 && along < pv * 0.98)) {
      const ps = Math.hypot(p.vx, p.vz),
        sv = p.vx * ux + p.vz * uz,
        lat = Math.sqrt(Math.max(0, ps * ps - sv * sv)); // crochet : touche plus ferme
      const wait = p.isHuman && w.cmd;
      const push = (p.sprinting && !wait ? pv * 1.13 + 1.15 : pv * 1.04 + (wait ? 0.7 : 1.1)) + 0.5 * lat;
      if (sv < 1) {
        b.vx = p.vx + ux * 1.6;
        b.vz = p.vz + uz * 1.6;
      } // demi-tour : le ballon reste avec le joueur
      else {
        b.vx = ux * push + (p.vx - ux * sv) * 0.45;
        b.vz = uz * push + (p.vz - uz * sv) * 0.45;
      }
      b.spin = 0;
      p.touchCd = p.sprinting ? 0.34 : 0.26;
      w.lastTouchTeam = p.team;
    }
  }

  /* ---------- Dribbles ----------
   Un geste ne passe pas tout seul : il faut le faire près du défenseur, quand il arrive vite, et ne pas répéter le même.
   Entrée : skill(w,joueur,dx,dz) avec la direction du joystick (0,0 : feinte de frappe). */
  const SK = {
    crochet: { T: 0.32, d: 2.7, p: 0.42, b: 0.46 },
    retour: { T: 0.38, d: 2.4, p: 0.34, b: 0.42 },
    pont: { T: 0.7, d: 2.6, p: 0.36, b: 0.42 },
    passement: { T: 0.42, d: 3.1, p: 0.33, b: 0.4 },
    feinte: { T: 0.36, d: 3.6, p: 0.38, b: 0.42 },
    /* gestes en combinaison ; r : risque de le rater sans dribble */
    elastico: { T: 0.42, d: 2.8, p: 0.52, b: 0.72, r: 0.34 },
    roulette: { T: 0.6, d: 2.9, p: 0.5, b: 0.72, r: 0.2 },
    talonnade: { T: 0.4, d: 2.8, p: 0.44, b: 0.44, r: 0.12 },
    foulard: { T: 0.72, d: 2.6, p: 0.56, b: 0.66, r: 0.42 },
    double: { T: 0.56, d: 2.9, p: 0.5, b: 0.72, r: 0.16 },
  };
  const VIF = /crochet|retour|elastico|roulette|double/;
  const strength = (w, p) =>
    p.mv.duel *
    (p.isHuman ? 1 + 0.025 * (w.attr.def - 3) : (p.team === 1 ? [0.9, 1, 1.08][w.lv] : 1) * (1 + 0.05 * w.q[p.team])) *
    (p.shield ? 1.2 : 1) *
    (p.stag > 0 ? 0.55 : 1) *
    (0.85 + 0.15 * p.stamina);
  function skillKind(p, dx, dz) {
    const m = Math.hypot(dx, dz);
    if (m < 0.3) return 'feinte';
    const c = (dx * p.fx + dz * p.fz) / m;
    return c > 0.8
      ? p.sprinting || Math.hypot(p.vx, p.vz) > 5.6
        ? 'pont'
        : 'passement'
      : c < -0.5
        ? 'retour'
        : 'crochet';
  }
  function skill(w, p, dx, dz, force) {
    const b = w.ball,
      ench = !!force && p.isHuman && p.skK !== force && w.t - (p.skE || -9) < 1.1;
    if (
      w.owner !== p ||
      p.hands ||
      p.wind ||
      (p.skT > 0 && !(ench && (!p.sk || p.sk.t < 0.06))) ||
      p.stag > 0 ||
      b.y > 0.5 ||
      Math.hypot(b.x - p.x, b.z - p.z) > 1.25
    )
      return false;
    const kind = force || skillKind(p, dx, dz),
      K = SK[kind],
      m = Math.hypot(dx, dz) || 1;
    let ux = dx / m,
      uz = dz / m;
    const side = p.fx * dz - p.fz * dx > 0 ? 1 : -1;
    p.sk = {
      kind,
      t: K.T,
      T: K.T,
      ux,
      uz,
      side: kind === 'passement' || kind === 'feinte' ? (w.rnd() < 0.5 ? 1 : -1) : side,
      f0x: p.fx,
      f0z: p.fz,
    };
    p.skT = p.isHuman ? Math.max(0.9, K.T + 0.3) : 2.6 + w.rnd() * 2;
    p.combo = ench ? Math.min(3, (p.combo || 1) + 1) : 1;
    p.skK = kind;
    p.skE = w.t + K.T;
    p.flash = Math.max(0, (p.flash || 0) - (w.t - (p.flashT || 0)) / 7) + (ench ? 0.35 : 1);
    p.flashT = w.t;
    p.stamina = Math.max(0, p.stamina - 0.025 - 0.02 * p.flash); // flash : gestes enchaînés, de plus en plus lisibles et fatigants

    let won = 0;
    if (K.r && w.rnd() < Math.max(0.03, K.r - 0.075 * (p.isHuman ? w.attr.drib : 3) - (p.stamina < 0.2 ? -0.15 : 0))) {
      // raté : le ballon s'échappe
      p.sk = null;
      p.skT = 0.7;
      b.vx = p.vx * 0.6 + ux * 2.4 + (w.rnd() - 0.5) * 2;
      b.vz = p.vz * 0.6 + uz * 2.4 + (w.rnd() - 0.5) * 2;
      b.vy = 0;
      w.owner = null;
      w.lastKicker = p;
      w.lastTouchTeam = p.team;
      w.passFrom = null;
      w.passTarget = null;
      p.kickCd = 0.32;
      if (p.isHuman) w.hs.skills++;
      ev(w, 'geste', { p, kind, won: 0, rate: true, side: 1 });
      return true;
    }
    for (const q of w.teams[1 - p.team]) {
      if (q.isHuman || q.beat > 0 || (q.line === 'G' && kind !== 'feinte')) continue;
      const rx = q.x - p.x,
        rz = q.z - p.z,
        d = Math.hypot(rx, rz) || 1;
      if (d > K.d * (q.line === 'G' ? 2.6 : 1) || (rx * p.fx + rz * p.fz) / d < -0.35) continue;
      const cl = -((q.vx - p.vx) * rx + (q.vz - p.vz) * rz) / d,
        same = q.seenK === kind && w.t - q.seenT < 9;
      let P =
        K.p +
        0.055 * clamp(cl, -1, 5) +
        (q.commitT > 0 ? 0.4 : 0) +
        (p.isHuman ? 0.06 * (w.attr.drib - 3) : 0) +
        (q.team === 1 ? [0.15, 0, -0.1][w.lv] : 0) -
        (d < 0.75 ? 0.12 : 0) -
        (q.mv.turn - 1) * 0.5;
      if (same) P *= 0.45;
      P *= Math.pow(0.78, p.flash - 1);
      if (p.stamina < 0.2) P *= 0.6;
      P += 0.09 * ((p.combo || 1) - 1);
      q.seenK = kind;
      q.seenT = w.t;
      if (w.rnd() < clamp(P, 0.05, 0.92)) {
        q.beat = K.b * (q.line === 'G' ? 0.7 : 1) + w.rnd() * 0.16;
        const s = p.sk.side,
          k = /crochet|elastico|double/.test(kind) ? 1.5 : 1;
        q.vx += -p.fz * -s * k * -1;
        q.vz += p.fx * -s * k * -1;
        won++;
      }
    }
    if (kind === 'pont') {
      const q = nearestOpp(w, p);
      if (q && p._nd < 4 && (won || w.rnd() < 0.35)) {
        const c = ux * (q.z - p.z) - uz * (q.x - p.x),
          r = rot(ux, uz, (c > 0 ? -1 : 1) * (p._nd < 2 ? 0.3 : 0.18));
        p.sk.ux = ux = r[0];
        p.sk.uz = uz = r[1];
      } // réussi : le ballon passe à côté ; raté : il tape dans le défenseur
      const v = Math.hypot(p.vx, p.vz) + 3.9;
      b.vx = ux * v;
      b.vz = uz * v;
      b.vy = 0;
      b.spin = 0;
      w.owner = null;
      w.lastKicker = p;
      w.lastTouchTeam = p.team;
      w.passFrom = null;
      w.passTarget = p;
      p.kickCd = 0.3;
    }
    if (kind === 'foulard') {
      const v = Math.max(3.6, Math.hypot(p.vx, p.vz)) + 1.5;
      b.vx = p.fx * v;
      b.vz = p.fz * v;
      b.y = Math.max(b.y, 0.25);
      b.vy = 5.6;
      b.spin = 0;
      w.owner = null;
      w.lastKicker = p;
      w.lastTouchTeam = p.team;
      w.passFrom = null;
      w.passTarget = p;
      p.kickCd = 0.55;
      p.sk.ux = p.fx;
      p.sk.uz = p.fz;
    }
    if (kind === 'talonnade') {
      p.burst = 0.5;
      p.vx += p.fx * 1.6;
      p.vz += p.fz * 1.6;
    }
    if (p === w.human) {
      const h = w.lec.h;
      for (const q in h) h[q] = 0.3 + (h[q] - 0.3) * 0.93;
      h.dri += 1;
    }
    if (won) p.burst = force ? 0.95 : 0.65;
    if (p.isHuman) {
      w.hs.skills++;
      if (won) w.hs.beat++;
    }
    if (won) elan(w, p.team, p.isHuman ? 0.17 : 0.1);
    ev(w, 'geste', { p, kind, won, side: p.sk.side, combo: p.combo });
    return true;
  }
  /* ---------- Duels ----------
   Les corps ne se traversent plus : au contact, le plus costaud garde sa ligne et l'autre est décalé. */
  /* Demi-épaisseur du corps dans la direction (nx,nz) : large aux épaules, plus court de face, un peu plus long en course (jambes). */
  const LARG = { v: 0.235, s: 0.25, p: 0.275 };
  function epais(p, nx, nz) {
    const f = nx * p.fx + nz * p.fz,
      l2 = 1 - f * f,
      a = LARG[p.mv.build] || 0.25,
      b = 0.225 + 0.012 * Math.min(6, Math.hypot(p.vx, p.vz));
    return Math.sqrt(a * a * l2 + b * b * f * f);
  }
  function contact(w, a, c, nx, nz, d) {
    const D = epais(a, nx, nz) + epais(c, nx, nz) + 0.05,
      M = 0.09,
      duel = a.team !== c.team;
    if (d > D + M) return;
    const sa = strength(w, a),
      sc = strength(w, c),
      fa = sc / (sa + sc),
      fc = 1 - fa,
      rx = a.vx - c.vx,
      rz = a.vz - c.vz,
      rel = rx * nx + rz * nz;
    if (d < D) {
      const m = Math.min(0.02, (D - d) * 0.22);
      a.x -= nx * m * fa;
      a.z -= nz * m * fa;
      c.x += nx * m * fc;
      c.z += nz * m * fc;
    } // on se repousse en quelques images, sans saut
    if (rel > 0) {
      const k = rel * clamp((D + M - d) / M, 0, 1.4) * 0.3;
      a.vx -= nx * k * fa;
      a.vz -= nz * k * fa;
      c.vx += nx * k * fc;
      c.vz += nz * k * fc;
    } // les corps s'écrasent un peu : le choc dure cinq à dix images
    const fr = 0.012 * clamp((D + M - d) / M, 0, 1),
      tx = rx - rel * nx,
      tz = rz - rel * nz;
    a.vx -= tx * fr * fa;
    a.vz -= tz * fr * fa;
    c.vx += tx * fr * fc;
    c.vz += tz * fr * fc; // maillots et bras qui frottent
    if (!duel) return;
    a.apT = c.apT = 0.12;
    a.apx = nx;
    a.apz = nz;
    c.apx = -nx;
    c.apz = -nz;
    const neuf = a.choc !== c || w.t - (a.chocT || -9) > 0.35;
    a.choc = c;
    c.choc = a;
    a.chocT = c.chocT = w.t;
    if (neuf && rel > 2.4 && !(a.chg > 0 || c.chg > 0)) {
      // un choc, une réaction : dosée par la vitesse et le gabarit
      for (const [p, q, s, f] of [
        [a, c, -1, fa],
        [c, a, 1, fc],
      ]) {
        const j = rel * f * 2;
        if (p.stag <= 0 && p.beat <= 0 && j > 2.6 && w.rnd() < 0.75)
          stagger(p, nx * s, nz * s, clamp(0.05 * (j - 1), 0.1, 0.3));
        if (j > 7.4 && p.fallT <= 0 && p !== w.owner && !p.isHuman && p.line !== 'G' && w.rnd() < 0.3) {
          p.fallT = 2.2;
          p.recoverT = 2;
        }
      }
      ev(w, 'choc', { p: a, q: c, f: rel });
    }
    for (const p of [a, c])
      if (p.chg > 0) {
        charge(w, p, p === a ? c : a);
        p.chg = 0;
      }
  }
  function stagger(p, x, z, t) {
    p.stag = Math.max(p.stag, t);
    p.stagT = p.stag;
    p.sgx = x;
    p.sgz = z;
  }
  /* Coup d'épaule. Régulier de côté ou de face quand le ballon est à portée ; dans le dos ou loin du ballon, c'est faute. */
  function charge(w, p, q) {
    const b = w.ball,
      rx = p.x - q.x,
      rz = p.z - q.z,
      d = Math.hypot(rx, rz) || 1,
      back = (rx * q.fx + rz * q.fz) / d < -0.62 && !(q.shield && w.rnd() < 0.93),
      far = Math.hypot(b.x - q.x, b.z - q.z) > 2.6,
      sp = strength(w, p),
      sq = strength(w, q);
    const dur = ((p.vx - q.vx) * -rx) / d + ((p.vz - q.vz) * -rz) / d; // vitesse du choc : bousculer passe, percuter non
    if (((back || far) && !q.isHuman) || (back && q.isHuman)) {
      if (w.rnd() < (far ? 0.45 : dur > 4 ? 0.45 : 0.14) && !w.train) {
        ev(w, 'epaule', { p, q, win: false });
        foul(w, p, q, false);
        return;
      }
    }
    const nx = -rx / d,
      nz = -rz / d,
      f = (1.9 * sp) / sq;
    q.vx += nx * f;
    q.vz += nz * f;
    q.x += nx * 0.05;
    q.z += nz * 0.05;
    p.vx -= nx * 0.4;
    p.vz -= nz * 0.4;
    const own = w.owner === q,
      P = clamp(
        0.44 +
          1.15 * (sp - sq) +
          (q.isHuman ? -0.035 * (w.attr.drib - 3) : 0) -
          (back ? 0.2 : 0) -
          (q.shield ? 0.24 : 0),
        0.08,
        0.88,
      ),
      win = w.rnd() < P;
    stagger(q, nx, nz, win ? 0.5 : 0.2);
    if (!win) p.recoverT = Math.max(p.recoverT, 0.22);
    if (win && own) {
      w.owner = null;
      b.vx = q.vx * 0.75 + p.vx * 0.25 - nx * 0.6 + q.fx * 1.1;
      b.vz = q.vz * 0.75 + p.vz * 0.25 - nz * 0.6 + q.fz * 1.1;
      q.kickCd = 0.5;
      q.wind = null;
      q.sk = null;
      w.lastTouchTeam = q.team;
      w.lastKicker = q;
      w.passFrom = null;
      w.passTarget = null;
      if (p.isHuman) w.hs.duels++;
    }
    ev(w, 'epaule', { p, q, win: win && own, human: p.isHuman, lost: q.isHuman && win && own });
  }
  function tryCharge(w, p) {
    // vise le porteur, sinon l'adversaire qui court au même ballon
    if (p.chT > 0 || p.stag > 0 || p.recoverT > 0) return false;
    let t = null,
      bd = 1.5;
    for (const q of w.teams[1 - p.team]) {
      if (q.line === 'G' && q.hands) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z) - (q === w.owner ? 0.35 : 0);
      if (d < bd) {
        bd = d;
        t = q;
      }
    }
    p.chT = 0.85;
    if (!t) return false;
    const dx = t.x - p.x,
      dz = t.z - p.z,
      d = Math.hypot(dx, dz) || 1;
    p.sgx = dx / d;
    p.sgz = dz / d;
    p.vx += (dx / d) * 1.7;
    p.vz += (dz / d) * 1.7;
    p.chg = 0.26;
    p.chA = 0.34;
    return true;
  }
  /* Protéger le ballon : le corps entre l'adversaire et le ballon. Renvoie faux si personne n'est proche. */
  function shieldMove(w, p, dx, dz, dt) {
    const q = nearestOpp(w, p);
    if (!q || p._nd > 4) {
      p.shield = false;
      return false;
    }
    p.shield = true;
    p.sprinting = false;
    const ux = (p.x - q.x) / (p._nd || 1),
      uz = (p.z - q.z) / (p._nd || 1);
    move(p, dx, dz, 2.5, dt);
    face(p, p.x + ux * 4, p.z + uz * 4, dt * 1.6);
    p.ddx = ux * 0.5;
    p.ddz = uz * 0.5;
    return true;
  }
  /* ---------- Joueur humain ---------- */
  function controlHuman(w, inp, dt) {
    const h = w.human;
    if (!h) return;
    {
      const v = Math.hypot(h.vx, h.vz) * dt;
      w.hs.distM += v;
      if (h.sprinting) w.hs.sprintM += v;
      if (w.owner === h) w.hs.ballM += v;
    }
    if (h.line === 'G') {
      humanKeeper(w, h, inp, dt);
      return;
    }
    if (h.acro) return;
    if (h.commitT > 0) {
      h.commitT -= dt;
      goTo(h, h.cx, h.cz, 7.2, dt, false);
      if (h.commitT <= 0) h.recoverT = 0.75;
      return;
    }
    let dx = 0,
      dz = 0;
    const m = Math.hypot(inp.mx, inp.mz);
    if (m > 0.12) {
      const mm = Math.min(1, m);
      dx = (inp.mx / m) * mm;
      dz = (inp.mz / m) * mm;
    }
    if (h.recoverT > 0) {
      h.recoverT -= dt;
      move(h, dx, dz, 3, dt);
      h.ddx = dx;
      h.ddz = dz;
      return;
    }
    w.rush = !!inp.rush && !!w.owner && w.owner.team !== h.team;
    if (
      inp.contain &&
      w.owner &&
      w.owner.team !== h.team &&
      !w.owner.hands &&
      Math.hypot(w.owner.x - h.x, w.owner.z - h.z) < 14
    ) {
      // contenir : se placer entre le porteur et le but
      const o = w.owner,
        gx = -o.x,
        gz = -ATT[h.team] * P.HL - o.z,
        gl = Math.hypot(gx, gz) || 1,
        sx = m > 0.12 ? dx * 1.3 : 0,
        sz = m > 0.12 ? dz * 1.3 : 0;
      h.sprinting = false;
      goTo(
        h,
        o.x + (gx / gl) * 2.1 + o.vx * 0.35 + sx,
        o.z + (gz / gl) * 2.1 + o.vz * 0.35 + sz,
        inp.sprint ? 6.8 : 5.8,
        dt,
        true,
      );
      face(h, w.ball.x, w.ball.z, dt * 2);
      h.stamina = clamp(h.stamina + 0.02 * dt, 0, 1);
      return;
    }
    if (inp.shield && w.owner === h && !h.wind && !h.sk && w.mode === 'play' && shieldMove(w, h, dx, dz, dt)) {
      h.stamina = clamp(h.stamina - 0.05 * dt, 0, 1);
      return;
    }
    if (h.sk) {
      const k = h.sk;
      if (k.kind === 'crochet' || k.kind === 'retour') {
        dx = k.ux;
        dz = k.uz;
      } else if (k.kind === 'pont') {
        dx = k.ux;
        dz = k.uz;
        inp = { ...inp, sprint: true };
      } else if (k.kind === 'elastico') {
        const u = 1 - k.t / k.T,
          s = u < 0.3 ? -0.4 : 1;
        dx = k.ux * s + k.f0x * 0.3;
        dz = k.uz * s + k.f0z * 0.3;
      } // extérieur puis intérieur du pied
      else if (k.kind === 'double') {
        const u = 1 - k.t / k.T;
        if (u < 0.34) {
          dx = k.f0x * 0.5;
          dz = k.f0z * 0.5;
        } else {
          dx = k.ux + k.f0x * 0.25;
          dz = k.uz + k.f0z * 0.25;
        }
      } else if (k.kind === 'roulette') {
        const u = 1 - k.t / k.T;
        const s = 0.45 + 0.55 * u;
        dx = k.ux * s + k.f0x * 0.45;
        dz = k.uz * s + k.f0z * 0.45;
      } else if (k.kind === 'talonnade' || k.kind === 'foulard') {
        dx = k.kind === 'foulard' ? k.ux : h.fx;
        dz = k.kind === 'foulard' ? k.uz : h.fz;
        inp = { ...inp, sprint: true };
      } else {
        dx *= 0.55;
        dz *= 0.55;
      }
    }
    h.sprinting = !!inp.sprint && h.stamina > 0.03 && m > 0.5;
    let vmax = h.sprinting ? h.vmax : 5.6;
    if (w.owner === h) vmax *= 0.93;
    if (!w.owner && w.mode === 'play' && h.kickCd <= 0 && w.ball.y < 2) {
      // aide au contrôle : la course converge vers le ballon qui arrive
      const mineP = w.passTarget === h,
        t = intercept(w, h, h.vmax),
        bx = t.x - h.x,
        bz = t.z - h.z,
        d = Math.hypot(bx, bz);
      if (d > 0.15 && d < (mineP ? 14 : 4)) {
        const idle = m <= 0.12,
          al = idle ? 1 : (dx * bx + dz * bz) / (d * Math.hypot(dx, dz));
        if (idle ? mineP : al > 0.35) {
          const k = idle ? 1 : mineP ? 0.75 : 0.55,
            q = Math.min(1, d / 0.8, w.ball.y > 1 ? brake(h, t) / vmax : 1),
            mm = idle ? q : Math.hypot(dx, dz);
          dx += ((bx / d) * mm - dx) * k;
          dz += ((bz / d) * mm - dz) * k;
          if (mineP) vmax = Math.max(vmax, 6.4);
        }
      }
    }
    if (h.wind) vmax = Math.min(vmax, 4.5);
    if (w.cmd && w.owner === h && !h.wind) {
      const b = w.ball,
        bx = b.x - h.x,
        bz = b.z - h.z,
        d = Math.hypot(bx, bz);
      if (d > 1.1) {
        dx = bx / d;
        dz = bz / d;
        vmax = Math.max(vmax, h.vmax) * 1.04;
      }
    }
    if (w.owner === h && !w.cmd && !h.wind && m > 0.3 && Math.hypot(w.ball.x - h.x, w.ball.z - h.z) > 1.5) {
      const l = Math.hypot(dx, dz),
        r = steerBall(w, h, dx / l, dz / l, 0.7);
      h.ddx = dx;
      h.ddz = dz;
      move(h, r[0] * l, r[1] * l, vmax, dt);
    } else {
      move(h, dx, dz, vmax, dt);
      h.ddx = dx;
      h.ddz = dz;
    }
    h.stamina = clamp(
      h.stamina +
        (h.sprinting ? (w.feu[h.team] > 0 ? 0 : -0.078 + 0.005 * w.attr.stam) : w.feu[h.team] > 0 ? 0.09 : 0.05) * dt,
      0,
      w.train ? 1 : 1 - (0.42 - 0.03 * w.attr.stam) * Math.min(1, w.clock / (2 * w.halfLen)),
    );
  }

  /* ---------- Lecture du jeu ----------
   Toutes les décisions des bots comparent des actions dans la même unité : la probabilité d'aller au but.
   Valeur d'une position = chance de marquer d'ici + progression ; une passe vaut P(réussite) x valeur d'arrivée - P(perte) x danger. */
  const TW = {
    prog: 0.245,
    ret: 0.02,
    press: 0.7,
    shoot: 0.034,
    off: 0.36,
    risk: 0.419,
    sag: 1.205,
    lead: 0.32,
    sh: 1,
    dr: 0.07,
    ch: 0.8,
    ct: 0.68,
    line: 3.478,
    thr: 0.95,
    so: 1.406,
    so2: 1.226,
    md: 2.6,
    far: 0.01,
    hold: 0.704,
    long: 0.03,
    call: 0.35,
    turn: 2.1,
    still: 2.6,
    hi: 0.95,
    mur: 0.6,
    gr: 0.35,
    vol: 0.5,
    h2: 0.78,
    hs: 0.24,
    pb: 0.115,
    vue: 0.331,
    tri: 0.115,
    anti: 0.705,
    omb: 0.464,
    duo: 0.733,
    tiers: 0.351,
    lec: 2.4,
  }; // vue : poids du coup d'après ; tri : soutien proche ; anti : défense dans la ligne de passe ; omb : pressing qui cache la passe ; duo : prise à deux ; tiers : troisième homme ; lec : adaptation                                // réglages d'équilibre
  /* Façons de jouer : chaque club s'écarte un peu des réglages communs. */
  const STYLE = {
    possession: { hold: 0.86, pb: 0.12, risk: 0.46, long: 0.012, shoot: 0.045, far: 0.03 },
    contre: { sag: 3.4, so: 2.1, off: 0.34, risk: 0.3, long: 0.055, prog: 0.29, hold: 0.6 },
    pressing: { press: 1.05, so: 1.25, so2: 1, sag: 0.3, line: 3, still: 3.4 },
    direct: { prog: 0.32, long: 0.06, shoot: 0.018, far: 0, risk: 0.33, hold: 0.6 },
    bloc: { sag: 3.8, md: 1.3, so2: 0.95, line: -2, off: 0.16 },
  };
  const JIT = [0.045, 0.014, 0.006]; // erreur de jugement selon le niveau de l'adversaire
  function xgAt(T, x, z) {
    const dx = Math.abs(x),
      dz = Math.max(0.3, P.HL - z * ATT[T]),
      a = Math.atan2(P.GW * dz, dx * dx + dz * dz - (P.GW * P.GW) / 4);
    return clamp(1.1 * Math.pow(Math.max(0, a), 1.9), 0, 0.75);
  }
  function worth(T, x, z) {
    const v = clamp(vOf(T, z), 0, 70) / 70;
    return 0.008 + TW.prog * Math.pow(v, 1.6) + 0.8 * xgAt(T, x, z) * (v > 0.55 ? 1 : 0.5);
  }
  /* Chance qu'une passe au sol arrive : chaque adversaire court-il au point de passage avant le ballon ? */
  function passP(w, T, x0, z0, x1, z1, m, speed) {
    const dx = x1 - x0,
      dz = z1 - z0,
      d = Math.hypot(dx, dz) || 1,
      v = (speed || passSpeed(d)) * 0.86,
      lob = d > 24;
    let mg = 9;
    for (const q of w.teams[1 - T]) {
      if (q.recoverT > 0.3) continue;
      const qx = q.x + q.vx * 0.18,
        qz = q.z + q.vz * 0.18,
        r = q.line === 'G' ? 0.5 : 0.75;
      for (let i = lob ? 4 : 1; i <= 5; i++) {
        const f = i / 5,
          t = (d * f) / v + (lob ? 0.35 : 0),
          e = (Math.hypot(x0 + dx * f - qx, z0 + dz * f - qz) - r) / (q.vmax * 0.8) + (q.line === 'G' ? 0.6 : 0.2) - t;
        if (e < mg) mg = e;
      }
    }
    if (m) {
      const e = d / v + 0.3 - (Math.hypot(x1 - m.x, z1 - m.z) - 0.8) / m.vmax;
      mg = Math.min(mg, e + 0.15);
    } // le partenaire y sera-t-il ?
    return (0.97 / (1 + Math.exp(-(mg - 0.02) / 0.13))) * (lob ? 0.8 : 1);
  }
  const spaceAt = (w, T, x, z) => {
    let d = 9;
    for (const q of w.teams[1 - T]) {
      const e = Math.hypot(q.x + q.vx * 0.3 - x, q.z + q.vz * 0.3 - z);
      if (e < d) d = e;
    }
    return d;
  };
  /* Le coup d'après : une fois le ballon en (x,z), que peut faire le receveur ? Avancer, ou trouver un troisième joueur déjà lancé. */
  function suite(w, T, x, z, m) {
    const att = ATT[T];
    let best = 0,
      c = 9;
    for (const q of w.teams[1 - T])
      if (q.line !== 'G') {
        const e = segDist(q.x + q.vx * 0.6, q.z + q.vz * 0.6, x, z, x, z + att * 8);
        if (e < c) c = e;
      }
    best = clamp(0.25 + 0.16 * c, 0.2, 0.92) * worth(T, x, clamp(z + att * Math.min(8, 2 + c), -P.HL + 2, P.HL - 2));
    for (const n of w.teams[T]) {
      if (n === m || n.line === 'G') continue;
      let nx = n.x + n.vx * 0.9,
        nz = n.z + n.vz * 0.9;
      if (n.run) {
        nx = nx * 0.4 + n.run.x * 0.6;
        nz = nz * 0.4 + n.run.z * 0.6;
      }
      const d = Math.hypot(nx - x, nz - z);
      if (d < 5 || d > 24) continue;
      const g = worth(T, nx, nz);
      if (g * 0.9 <= best) continue;
      let l = 9,
        sp = 9;
      for (const q of w.teams[1 - T]) {
        const qx = q.x + q.vx * 0.7,
          qz = q.z + q.vz * 0.7,
          e = segDist(qx, qz, x, z, nx, nz),
          f = Math.hypot(qx - nx, qz - nz);
        if (e < l) l = e;
        if (f < sp) sp = f;
      }
      const s = clamp((l - 0.7) / 2.4, 0, 0.88) * g * (0.5 + 0.5 * Math.min(1, sp / 4));
      if (s > best) best = s;
    }
    return best;
  }
  /* Lecture de l'adversaire : par où il attaque, et ce que fait le joueur humain quand on le presse. Le bloc et le pressing s'y adaptent, avec un temps de retard. */
  function lecture(w, dt) {
    const o = w.owner;
    if (!o || o.hands) return;
    const T = o.team,
      L = w.lec.c[T],
      v = vOf(T, o.z);
    if (v > 36) {
      const u = xOf(T, o.x),
        i = u < -7 ? 0 : u > 7 ? 2 : 1;
      for (let k = 0; k < 3; k++) L[k] *= 1 - dt / 55;
      L[i] += dt;
    }
  }
  const biais = (w, T) => {
    const L = w.lec.c[T],
      n = L[0] + L[1] + L[2];
    return n < 2.5 ? 0 : clamp((L[2] - L[0]) / n, -1, 1) * Math.min(1, n / 10);
  };
  const part = (w, k) => {
    const h = w.lec.h;
    return h[k] / (h.pas + h.dri + h.tir);
  };
  /* Marquage collectif : on classe les menaces (qui est servi facilement, et à quel endroit dangereux), puis chacune reçoit le défenseur le mieux placé. */
  function marquage(w, T) {
    const A = 1 - T,
      b = w.ball,
      o = w.owner,
      L = [];
    for (const a of w.teams[A]) {
      if (a === o || a.line === 'G') continue;
      const x = a.x + a.vx * 0.5,
        z = clamp(a.z + a.vz * 0.5, -P.HL + 1, P.HL - 1);
      L.push([
        worth(A, x, z) * (0.35 + 0.65 * passP(w, A, b.x, b.z, x, z, null)) + (a.run && a.run.kind === 'dos' ? 0.03 : 0),
        a,
      ]);
    }
    L.sort((p, q) => q[0] - p[0]);
    w.menace[T] = L.length ? L[0][1] : null;
    const D = w.teams[T].filter((p) => p.line !== 'G' && !p.isHuman && p !== w.presser[T] && p !== w.cover[T]),
      av = new Map(D.map((p) => [p, p.mk]));
    for (const p of D) p.mk = null;
    for (const [t, a] of L) {
      const h = w.human;
      if (h && h.team === T && h.line !== 'G' && Math.hypot(h.x - a.x, h.z - a.z) < 2.6) continue;
      let m = null,
        bc = 15;
      for (const p of D) {
        if (p.mk) continue;
        const gz = zOf(T, 0),
          l = Math.hypot(a.x, gz - a.z) || 1,
          x = a.x - (a.x / l) * 1.5,
          z = a.z + ((gz - a.z) / l) * 1.5,
          c =
            Math.hypot(p.x - x, p.z - z) +
            Math.abs(vOf(T, a.z) - p.bv) * (p.line === 'A' ? 0.28 : 0.1) -
            (av.get(p) === a ? 2.4 : 0);
        if (c < bc) {
          bc = c;
          m = p;
        }
      }
      if (m) {
        m.mk = a;
        m.thr = t;
      }
    }
  }
  /* Troisième homme : pendant que le ballon voyage vers un partenaire, un autre part déjà dans l'espace qui va s'ouvrir. */
  function tiersHomme(w) {
    const m = w.passTarget;
    if (!m || w.owner || w.k3 === w.kickId) return;
    w.k3 = w.kickId;
    const T = m.team,
      att = ATT[T];
    if (!w.ia[T] || w.rnd() > w.tw[T].tiers || vOf(T, m.z) < 28) return;
    const OL = w.offside ? offsideLine(w, T) : 64;
    let b = null,
      bs = 0.0;
    for (const p of w.teams[T]) {
      if (p === m || (p === w.lastKicker && false) || p.isHuman || p.line === 'G' || p.line === 'D' || p.run) continue;
      const d = Math.hypot(p.x - m.x, p.z - m.z),
        v = vOf(T, p.z);
      if (d < 5 || d > 19 || v > OL - 1.5) continue;
      const x = clamp(p.x + (p.x - m.x > 0 ? 1 : -1) * 1.5, -18, 18),
        z = zOf(T, Math.min(63, Math.max(v, vOf(T, m.z)) + 9)),
        s = worth(T, x, z) * Math.min(1, spaceAt(w, T, x, z) / 4);
      if (s > bs) {
        bs = s;
        b = [p, x, z];
      }
    }
    if (b) startRun(w, b[0], 'une-deux', b[1], b[2], 1.7);
  }
  /* Analyse affichée à la mi-temps : ce que chaque équipe a compris de l'autre. */
  function analyse(w) {
    const f = (T) => {
      const b = biais(w, T);
      return Math.abs(b) < 0.22 ? '' : b > 0 ? 'droite' : 'gauche';
    };
    return {
      eux: f(0),
      nous: f(1),
      moi: part(w, 'dri') > 0.5 ? 'dribble' : part(w, 'tir') > 0.42 ? 'tir' : part(w, 'pas') > 0.7 ? 'passe' : '',
    };
  }
  /* Meilleure passe : dans les pieds, dans la course ou en profondeur. */
  const LEADS = [0, 2.5, 5, 8];
  function choosePass(w, p) {
    const T = p.team,
      b = w.ball,
      att = ATT[T],
      OL = w.offside ? offsideLine(w, T) : 99,
      jit = T === 1 ? JIT[w.lv] : 0.014,
      press = nearestOppDist(w, p);
    let best = null,
      bs = -9,
      bl = 0,
      bp = 0;
    for (const m of w.teams[T]) {
      if (
        m === p ||
        vOf(T, m.z) >
          OL +
            (m.run && !m.run.seen
              ? ((m.run.seen = 1), (m.run.late = w.rnd() < w.tw[T].off ? 0.9 : 0.05))
              : m.run
                ? m.run.late
                : 0.05)
      )
        continue;
      const d0 = Math.hypot(m.x - p.x, m.z - p.z);
      if (d0 < 4 || d0 > 36) continue;
      const go = m.vz * att,
        run = (m.run && m.run.kind !== 'court') || (m.isHuman && go > 4.5);
      if (m.line === 'G' && press > 4) continue;
      const back = (p.fx * (m.x - p.x) + p.fz * (m.z - p.z)) / d0;
      for (const L of LEADS) {
        if (L && !run) break;
        const tt = d0 / (passSpeed(d0) * 0.8);
        const x = clamp(m.x + m.vx * tt * (L ? 1.1 : 0.9), -P.HW + 1.5, P.HW - 1.5),
          z = clamp(m.z + m.vz * tt * (L ? 1.1 : 0.9) + att * L, -P.HL + 3, P.HL - 3);
        const ia = w.ia[T],
          pr =
            passP(w, T, b.x, b.z, x, z, m, L ? passSpeed(Math.hypot(x - b.x, z - b.z)) * w.tw[T].thr : 0) *
            (back < -0.3 ? 0.88 : 1) *
            (m.line === 'G' ? 0.97 : 1),
          sp = spaceAt(w, T, x, z);
        if (pr < (m.isHuman && w.callT > 0 ? 0.36 : L ? w.tw[T].risk : 0.5) && press > 1.6) continue;
        let val = worth(T, x, z) * (0.55 + 0.45 * Math.min(1, sp / 4));
        if (ia) {
          const G = w.tw[T].vue;
          val = (1 - G) * val + G * Math.max(val, suite(w, T, x, z, m));
        }
        let s = pr * (val + 0.011 * Math.min(1, sp / 5)) - (1 - pr) * (0.022 + 0.5 * worth(1 - T, x, z));
        if (m === p.fedBy && m.gg > 0) s += 0.02 * pr; // une-deux
        if (m === p.fedBy && !(m.gg > 0)) s -= w.tw[T].ret; // ne pas se renvoyer le ballon sans avancer
        if (d0 > 16 && press > 1.8 && pr > 0.6)
          s += w.tw[T].long * Math.min(1, (sp - 3) / 4) * Math.min(1, (d0 - 16) / 8 + 0.4); // renversement vers un partenaire seul
        if (m.isHuman) s += 0.026 * (w.ent[p.slot] || 0) * pr + 0.014 * pr + (w.callT > 0 ? w.tw[T].call * pr : 0);
        if (m.line === 'G') s -= 0.012;
        s += (w.rnd() + w.rnd() - 1) * jit;
        if (s > bs) {
          bs = s;
          best = m;
          bl = L;
          bp = pr;
          p.pxg = pr * xgAt(T, x, z) * Math.min(1, 0.35 + sp / 4);
        }
      }
    }
    return best ? { m: best, s: bs, lead: bl, pr: bp } : null;
  }
  function blocked(w, p) {
    // corps entre le ballon et le but
    const g = ATT[p.team] * P.HL,
      b = w.ball;
    let k = 1;
    for (const q of w.teams[1 - p.team])
      if (q.line !== 'G' && (q.z - b.z) * ATT[p.team] > 0 && segDist(q.x, q.z, b.x, b.z, 0, g) < 0.75) k *= 0.5;
    return k;
  }
  /* Appels : un seul appel en profondeur à la fois par équipe, plus un soutien ; chacun a un début, une durée et une raison. */
  function startRun(w, p, kind, x, z, T) {
    p.run = { kind, x, z, t: T };
    p.runT = (kind === 'court' ? 2.5 : 1) + w.rnd() * 1.6;
    p.still = 0;
  }
  function planRuns(w, T) {
    const o = w.owner,
      att = ATT[T];
    if (!o || o.team !== T || o.hands) return;
    const free = nearestOppDist(w, o),
      vo = vOf(T, o.z),
      OL = w.offside ? offsideLine(w, T) : P.HL * 2 - 8,
      ahead = o.fz * att > 0.1;
    let deep = 0,
      sup = 0;
    for (const m of w.teams[T])
      if (m.run) {
        if (m.run.kind === 'court') sup++;
        else deep++;
      }
    for (const m of w.teams[T]) {
      if (m === o || m.isHuman || m.line === 'G' || m.run || m.runT > 0) continue;
      const v = vOf(T, m.z),
        d = Math.hypot(m.x - o.x, m.z - o.z);
      if (m.gg > 0 && deep < 2 && v > 30) {
        startRun(w, m, 'une-deux', m.x * 0.85, zOf(T, Math.min(62, v + 11)), 1.5);
        deep++;
        continue;
      }
      if (
        deep < 2 &&
        free > 1.5 &&
        (ahead || free > 4) &&
        d < 29 &&
        (m.line === 'A' || w.rnd() < 0.3) &&
        m.line !== 'D' &&
        v > vo - 5 &&
        OL < 61 &&
        OL - v < 11 &&
        OL - v > 1.6
      ) {
        // dans le dos : entre deux défenseurs
        let bx = m.x,
          bg = -1;
        for (let k = -2; k <= 2; k++) {
          const x = clamp(m.x + k * 3.5, -17, 17);
          let g = 9;
          for (const q of w.teams[1 - T])
            if (q.line !== 'G' && vOf(T, q.z) > v - 2)
              g = Math.min(g, Math.abs(q.x - x) + Math.max(0, vOf(T, q.z) - OL) * 0.5);
          g -= Math.abs(k) * 0.4;
          if (g > bg) {
            bg = g;
            bx = x;
          }
        }
        if (bg > 1.6) {
          startRun(w, m, 'dos', bx, zOf(T, Math.min(63, OL + 13)), 2.1);
          deep++;
          continue;
        }
      }
      if (
        m.line === 'D' &&
        deep < 1 &&
        vo > 34 &&
        Math.abs(o.x) > 9 &&
        m.x * o.x > 0 &&
        v < vo &&
        d < 20 &&
        w.rnd() < 0.3
      ) {
        startRun(w, m, 'débordement', Math.sign(o.x) * (P.HW - 2.2), zOf(T, Math.min(60, vo + 11)), 2.6);
        deep++;
        continue;
      }
      if (sup < 1 && free < 2.6 && w.rnd() < 0.5 && d > 9 && d < 24 && m.line !== 'D') {
        const k = 7.5 / d;
        startRun(w, m, 'court', o.x + (m.x - o.x) * k, o.z + (m.z - o.z) * k, 1.1);
        sup++;
      }
    }
  }
  /* ---------- Bots de champ ---------- */
  /* Quand le ballon s'éloigne du pied, la course revient vers lui (k = part de correction). */
  const _s = [0, 0];
  function steerBall(w, p, dx, dz, k) {
    const bx = w.ball.x - p.x,
      bz = w.ball.z - p.z,
      d = Math.hypot(bx, bz);
    _s[0] = dx;
    _s[1] = dz;
    if (d > 0.8 && w.ball.y < 1) {
      const f = clamp((d - 0.8) / 0.35, 0, 1) * k,
        x = dx + (bx / d - dx) * f,
        z = dz + (bz / d - dz) * f,
        l = Math.hypot(x, z);
      if (l > 0.05) {
        _s[0] = x / l;
        _s[1] = z / l;
      }
    }
    return _s;
  }
  function carrier(w, p, dt) {
    const T = p.team,
      att = ATT[T],
      b = w.ball;
    p.holdT += dt;
    p.thinkT -= dt;
    p.run = null;
    if (p.wind) {
      move(p, p.ddx, p.ddz, 4, dt);
      return;
    }
    const gx = -p.x,
      gz = att * P.HL - p.z,
      dg = Math.hypot(gx, gz) || 1,
      q = nearestOpp(w, p),
      press = p._nd;
    if (p.thinkT <= 0) {
      p.thinkT = 0.13 + w.rnd() * 0.1;
      p.intent = null;
      const call = w.callT > 0 && w.human && w.human.team === T ? w.callKind : null,
        wide = vOf(T, p.z) > 49 && Math.abs(p.x) > 9;
      /* conduire : la meilleure de neuf directions, selon l'espace devant et ce que la position rapporte */
      let bd = -9,
        bx = 0,
        bz = att,
        keep = 0;
      const v0 = Math.hypot(p.vx, p.vz);
      for (let i = 0; i < 10; i++) {
        const a = i * 36 * D2R,
          ux = Math.sin(a),
          uz = Math.cos(a) * att,
          x = p.x + ux * 5,
          z = p.z + uz * 5;
        if (Math.abs(x) > P.HW - 0.8 || Math.abs(z) > P.HL - 0.6) continue;
        let c = 9;
        for (const o of w.teams[1 - T]) {
          const e =
            segDist(o.x + o.vx * 0.25, o.z + o.vz * 0.25, p.x + ux * 0.6, p.z + uz * 0.6, x, z) -
            (Math.hypot(x - o.x, z - o.z) < 4 ? 0.4 : 0);
          if (e < c) c = e;
        }
        for (const m of w.teams[T])
          if (m !== p && segDist(m.x, m.z, p.x + ux * 2, p.z + uz * 2, x, z) < 2.2) {
            c -= 1.2;
            break;
          } // ne pas foncer sur un partenaire
        const pk = clamp(0.38 + 0.17 * c, 0.3, 0.97),
          turn = v0 > 1 ? (1 - (p.vx * ux + p.vz * uz) / v0) * 0.004 : 0,
          s =
            pk *
              (w.ia[T] && pk > 0.5
                ? (1 - w.tw[T].vue) * worth(T, x, z) +
                  w.tw[T].vue * Math.max(worth(T, x, z), 0.92 * suite(w, T, x, z, p))
                : worth(T, x, z)) -
            (1 - pk) * (0.02 + 0.4 * worth(1 - T, x, z)) -
            turn;
        if (s > bd) {
          bd = s;
          bx = ux;
          bz = uz;
          keep = pk;
        }
      }
      p.dx0 = bx;
      p.dz0 = bz;
      p.free = keep;
      if (p.holdT > (p.gg > 0 || vOf(T, p.z) > 56 ? 0.1 : press < 2 ? w.tw[T].h2 : w.tw[T].hold)) {
        const pass = choosePass(w, p),
          xg = xgAt(T, p.x, p.z) * blocked(w, p) * (press < 1.5 ? 0.8 : 1),
          face = (gx * p.fx + gz * p.fz) / dg,
          late = clamp((p.holdT - 1.2) * 0.004, 0, 0.02);
        const sPass = pass
            ? pass.s + (press < 2.6 ? w.tw[T].pb * Math.min(1, (2.8 - press) / 1.4) * pass.pr : 0) + late
            : -9,
          sShot = face > -0.2 && dg < 25 ? xg * 1.02 + (w.rnd() - 0.5) * (T === 1 ? JIT[w.lv] : 0.014) : -9;
        if (call === 'shoot' && dg < 25) {
          p.intent = { t: 'shoot' };
          w.callT = 0;
        } else if (call === 'cross' && vOf(T, p.z) > 42 && Math.abs(p.x) > 6) p.intent = { t: 'cross' };
        else if (
          sShot > w.tw[T].shoot + (dg > 14 && press > 2.4 && keep > 0.55 ? w.tw[T].far : 0) &&
          (!pass || pass.pr < 0.6 || p.pxg < sShot * 1.35) &&
          (press < 3 || xgAt(T, p.x + bx * 2.5, p.z + bz * 2.5) * keep < sShot * 1.15)
        )
          p.intent = { t: 'shoot' };
        else if (
          wide &&
          (p.holdT > 0.4 || press < 2) &&
          (!pass || p.pxg < 0.12) &&
          sShot < 0.12 &&
          boxMates(w, T) > 0 &&
          w.rnd() < 0.4
        )
          p.intent = { t: 'cross' };
        else if (
          pass &&
          sPass > bd + (p.holdT < 0.35 && press > 2.5 ? 0.02 : 0.002) &&
          (pass.pr > 0.55 || pass.lead || press < 1.6)
        )
          p.intent = { t: 'pass', m: pass.m, lead: pass.lead, through: pass.lead };
        else if (press < 1.8 && vOf(T, p.z) < 20 && keep < 0.6 && (!pass || pass.pr < 0.6)) p.intent = { t: 'clear' };
      }
    }
    /* dribble : seulement en avançant, face à un défenseur proche, et quand la passe n'est pas meilleure */
    if (
      p.thinkT > 0.12 &&
      !p.intent &&
      p.skT <= 0 &&
      !p.sk &&
      p.holdT > 0.35 &&
      press < 2.3 &&
      press > 0.75 &&
      vOf(T, p.z) > 24 &&
      q &&
      (q.x - p.x) * p.fx + (q.z - p.z) * p.fz > 0.45 * press &&
      w.rnd() < w.tw[T].dr * (T === 1 ? [0.5, 1, 1.6][w.lv] : 1) * (p.line === 'D' ? 0.2 : 1) * p.mv.turn
    ) {
      const c = p.dx0 * p.fx + p.dz0 * p.fz,
        s = p.fx * (q.z - p.z) - p.fz * (q.x - p.x) > 0 ? -1 : 1;
      let ux = -p.fz * s,
        uz = p.fx * s;
      if (c < 0.8 && c > -0.5) {
        ux = p.dx0;
        uz = p.dz0;
      } else if (w.rnd() < 0.4) {
        ux = p.fx;
        uz = p.fz;
      }
      if (Math.abs(p.x + ux * 3) < P.HW - 1 && skill(w, p, ux, uz) && p.sk) {
        p.cdx = p.sk.ux;
        p.cdz = p.sk.uz;
      }
    }
    if (p.intent && Math.hypot(b.x - p.x, b.z - p.z) < 0.95 && b.y < 0.6 && p.kickCd <= 0) {
      const it = p.intent;
      p.intent = null;
      let ax = 0,
        az = att;
      if (it.t === 'shoot') {
        ax = gx / dg;
        az = gz / dg;
      } else if (it.t === 'pass') {
        const l = Math.hypot(it.m.x - p.x, it.m.z - p.z) || 1;
        ax = (it.m.x - p.x) / l;
        az = (it.m.z - p.z) / l;
      }
      startWind(w, p, it.t === 'shoot' ? 'shot' : it.t, ax, az, it);
      return;
    }
    if (p.sk && /crochet|retour/.test(p.sk.kind)) {
      p.ddx = p.sk.ux;
      p.ddz = p.sk.uz;
      move(p, p.sk.ux, p.sk.uz, 5.4, dt);
      p.cdx = p.sk.ux;
      p.cdz = p.sk.uz;
      return;
    }
    if (w.tw[T].sh && p.free < 0.5 && press < 1.7 && p.holdT < 2.4 && !p.sk) {
      const s = p.x > 0 ? -1 : 1;
      if (shieldMove(w, p, s * 0.5, 0, dt)) return;
    }
    let dx = p.dx0 || 0,
      dz = p.dz0 || att,
      l;
    if (q && press < 4) {
      const ox = q.x - p.x,
        oz = q.z - p.z;
      if (ox * dx + oz * dz > 0) {
        const s = ox * dz - oz * dx > 0 ? 1 : -1,
          k = 0.7 * (1 - press / 4),
          nx = -dz * s * k,
          nz = dx * s * k;
        dx += nx;
        dz += nz;
      }
    }
    if (Math.abs(p.x) > 20) dx -= Math.sign(p.x) * 0.7;
    l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (p.cdx == null || p.holdT < 0.02) {
      const v = Math.hypot(p.vx, p.vz);
      if (v > 2) {
        p.cdx = p.vx / v;
        p.cdz = p.vz / v;
      } else {
        p.cdx = dx;
        p.cdz = dz;
      }
    }
    const cx = p.cdx,
      cz = p.cdz,
      kt = 1 - Math.exp(-5 * dt); // trajectoire de conduite lissée
    dx = cx + (dx - cx) * kt;
    dz = cz + (dz - cz) * kt;
    l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    p.cdx = dx;
    p.cdz = dz;
    const rb = steerBall(w, p, dx, dz, 1);
    dx = rb[0];
    dz = rb[1];
    /* tempo : on accélère dans l'espace, on temporise quand rien n'est ouvert */
    const open = p.free > 0.85 && dz * att > 0.3,
      chased = q && press < 3.5 && (q.x - p.x) * dx + (q.z - p.z) * dz < -0.3 * press && dz * att > -0.2;
    p.sprinting = (press > 6 && open) || chased; // poursuivi par derrière : on accélère
    p.ddx = dx;
    p.ddz = dz;
    move(
      p,
      dx,
      dz,
      (p.sprinting ? 6.7 : open || press < 3 ? 5.2 : 3.9) + (T === 1 ? [-0.5, 0, 0.4][w.lv] : 0) + 0.45 * w.q[T],
      dt,
    );
    p.ddx = p.cdx;
    p.ddz = p.cdz;
  }
  function boxMates(w, T) {
    let n = 0;
    for (const m of w.teams[T]) if (m.line !== 'G' && Math.abs(m.x) < 8 && P.HL - m.z * ATT[T] < 14) n++;
    return n;
  }
  function botKick(w, p, it) {
    const T = p.team,
      att = ATT[T],
      b = w.ball;
    if (it.t === 'shoot') {
      const k = w.keepers[1 - T],
        D = Math.hypot(b.x, b.z - att * P.HL),
        lv = T === 1 ? [1.6, 1, 0.7][w.lv] : 1;
      shotAt(
        w,
        p,
        (k.x > 0 ? -1 : 1) * (P.GW / 2 - 0.55),
        0.15 + w.rnd() * 1.5,
        clamp(19 + D * 0.35, 20, 26) + w.rnd() * 2,
        BOTERR * lv * (1 - 0.16 * w.q[T]),
        0,
        false,
      );
    } else if (it.t === 'cross') {
      crossBall(w, p, w.rnd(), 2.2);
      if (w.callT > 0) w.callT = 0;
    } else if (it.t === 'pass') {
      passTo(w, p, it.m, it.lead || 0, (T === 1 ? [4, 1.7, 0.9][w.lv] : 1.7) * (1 - 0.2 * w.q[T]));
      if (it.m.isHuman) w.callT = 0;
      if (p.line !== 'D' && nearestOppDist(w, p) < 5 && w.rnd() < 0.55) p.gg = 1.8;
    } else {
      const r = rot(p.x > 0 ? 0.35 : -0.35, att, gauss(w) * 6 * D2R),
        l = Math.hypot(r[0], r[1]);
      doKick(w, p, r[0] / l, r[1] / l, 24, 30 * D2R, 0, 'clear');
      w.passFrom = null;
      w.passTarget = null;
    }
  }
  const pace = (d, top) => (d < 1.6 ? 1.7 : d < 4.5 ? 3.2 : d < 9 ? 4.6 : top); // marcher, trottiner, courir selon la distance à couvrir
  /* Sans ballon : autour de sa place dans le bloc, chacun cherche l'endroit où il peut vraiment recevoir. */
  const OFFS = [[0, 0]];
  for (const r of [3.5, 7]) for (let i = 0; i < 8; i++) OFFS.push([Math.sin(i * 0.7854) * r, Math.cos(i * 0.7854) * r]);
  function support(w, p, dt) {
    const T = p.team,
      att = ATT[T],
      o = w.owner && w.owner.team === T ? w.owner : null;
    p.runT -= dt;
    if (p.gg > 0) p.gg -= dt;
    const OL = w.offside ? offsideLine(w, T) : 99;
    if (p.run) {
      const r = p.run;
      r.t -= dt;
      let x = r.x,
        z = r.z,
        sp = p.vmax;
      const v = vOf(T, p.z);
      if (r.kind === 'court') sp = 5.4;
      else if (w.offside && w.passTarget !== p && v > OL - 1.1 && v < OL + 4) {
        z = zOf(T, OL - (p.run.m == null ? (p.run.m = 0.7 - w.rnd() * 0.75) : p.run.m));
        if (o && Math.abs(p.x - x) < 1) x += Math.sign(o.x - x || 1) * 3;
        sp = v > OL - 0.3 ? 4 : p.vmax * 0.93;
      } // sur la ligne : on la longe en attendant la passe
      if (r.kind === 'dos' && w.passTarget !== p && v > OL - 0.4) r.t -= dt * 3; // pas servi à temps : on revient
      if (r.t <= 0 || (w.owner && w.owner.team !== T) || Math.hypot(x - p.x, z - p.z) < 0.8) p.run = null;
      p.sprinting = sp > 6.4;
      goTo(p, x, z, sp, dt, false);
      return;
    }
    const oc = o ? Math.hypot(o.x + o.vx * 0.4 - p.x, o.z + o.vz * 0.4 - p.z) : 9,
      tight = oc < 5;
    p.supT = (p.supT || 0) - dt * (tight ? 3 : 1);
    if (p.supT <= 0 || p.sx == null) {
      p.supT = 0.34 + w.rnd() * 0.24;
      home(w, p, _h);
      const hx = _h.x,
        hz = _h.z;
      let bs = -9;
      const bx = o ? o.x + o.vx * 0.3 : w.ball.x,
        bz = o ? o.z + o.vz * 0.3 : w.ball.z,
        ia = w.ia[T],
        presse = o && nearestOppDist(w, o) < 3.4,
        vBal = vOf(T, bz);
      let garde = false;
      if (ia && vBal > 32 && p.line !== 'A') {
        let n = 0;
        for (const m of w.teams[T]) if (m !== p && m.line !== 'G' && vOf(T, m.z) < vBal - 5) n++;
        garde = n < 2;
      } // couverture : toujours deux joueurs derrière le ballon
      for (const f of OFFS) {
        const x = clamp(hx + f[0] * (p.line === 'D' ? 0.6 : 1), -P.HW + 1.2, P.HW - 1.2),
          z = clamp(hz + f[1] * (p.line === 'D' ? 0.5 : 1), -P.HL + 4, P.HL - 3.5),
          v = vOf(T, z);
        if (v > OL - 2.4) continue;
        const d = Math.hypot(x - bx, z - bz);
        let s =
          0.5 * passP(w, T, bx, bz, x, z, null) +
          3 * worth(T, x, z) +
          0.035 * Math.min(7, spaceAt(w, T, x, z)) -
          0.018 * Math.hypot(f[0], f[1]) -
          0.012 * Math.hypot(x - p.x, z - p.z);
        if (d < 7) s -= (7 - d) * 0.09;
        if (d > 24) s -= (d - 24) * 0.02;
        if (ia) {
          if (presse && d > 6.5 && d < 14) s += w.tw[T].tri * (1 - Math.abs(d - 10) / 5);
          if (garde && v > vBal - 4) s -= 0.1 + 0.02 * (v - vBal + 4);
        }
        for (const m of w.teams[T])
          if (m !== p && m !== o && m.line !== 'G') {
            const e = Math.hypot(
              (m.sx != null && !m.isHuman ? m.sx : m.x) - x,
              (m.sz != null && !m.isHuman ? m.sz : m.z) - z,
            );
            if (e < 8) s -= (8 - e) * 0.045;
          }
        if (p.sx != null && Math.hypot(p.sx - x, p.sz - z) < 2) s += 0.05; // on ne change pas d'avis pour rien
        if (s > bs) {
          bs = s;
          p.nx = x;
          p.nz = z;
        }
      }
      if (bs > -9) {
        p.sx = p.nx;
        p.sz = p.nz;
      } else {
        p.sx = hx;
        p.sz = zOf(T, Math.min(vOf(T, hz), OL - 0.6));
      }
    }
    let tz = p.sz;
    if (w.offside && vOf(T, tz) > OL - 1.8) tz = zOf(T, OL - 1.8);
    const d = Math.hypot(p.sx - p.x, tz - p.z);
    goTo(p, p.sx, tz, Math.max(pace(d, 5.8), tight ? 4.8 : 0, w.offside && vOf(T, p.z) > OL ? 5.5 : 0), dt, true);
    p.sprinting = false;
  }
  function defend(w, p, dt) {
    const T = p.team,
      att = ATT[T],
      b = w.ball,
      o = w.owner,
      ogz = -att * P.HL;
    const db = Math.hypot(p.x - b.x, p.z - b.z);
    if (p === w.presser[T] && o) {
      p.still = 0;
      const gx = -o.x,
        gz = ogz - o.z,
        gl = Math.hypot(gx, gz) || 1;
      if (
        !o.hands &&
        !o.shield &&
        o.holdT > 0.7 &&
        db < 2.2 &&
        w.rnd() <
          dt *
            (T === 1 ? [0.4, 1, 1.7][w.lv] : 1) *
            (1 + 0.6 * w.q[T]) *
            w.tw[T].press *
            (Math.hypot(o.vx, o.vz) < 1 ? w.tw[T].still : 1)
      ) {
        lunge(p, b.x + b.vx * 0.2, b.z + b.vz * 0.2, 6, 0.5);
        return;
      }
      if (
        !o.hands &&
        db < 2 &&
        p.chT <= 0 &&
        Math.hypot(o.x - p.x, o.z - p.z) < 1.05 &&
        (o.shield || (p.x - o.x) * o.fx + (p.z - o.z) * o.fz > -0.35) &&
        w.rnd() < dt * w.tw[T].ch * (1 + 0.6 * w.q[T]) * (T === 1 ? [0.45, 1, 1.5][w.lv] : 1)
      ) {
        tryCharge(w, p);
        return;
      }
      const ia = w.ia[T];
      let gx2 = gx / gl,
        gz2 = gz / gl;
      if (ia && w.menace[T] && !o.hands) {
        const a = w.menace[T],
          ex = a.x - o.x,
          ez = a.z - o.z,
          el = Math.hypot(ex, ez) || 1;
        if ((ex * gx + ez * gz) / (el * gl) > -0.1) {
          gx2 += (ex / el) * w.tw[T].omb;
          gz2 += (ez / el) * w.tw[T].omb;
          const l = Math.hypot(gx2, gz2) || 1;
          gx2 /= l;
          gz2 /= l;
        }
      } // il vient en cachant la passe la plus dangereuse
      const lu =
        ia && o.isHuman
          ? clamp(
              1 + 0.9 * (part(w, 'dri') - 0.33) - (vOf(T, o.z) < 24 ? 0.8 * Math.max(0, part(w, 'tir') - 0.33) : 0),
              0.72,
              1.4,
            )
          : 1; // il a compris si vous dribblez ou si vous tirez
      const near = vOf(T, o.z) < 22,
        so = lu * (o.hands ? 9 : o.shield ? 0.7 : o.isHuman ? (near ? 1.1 : 1.5) : near ? w.tw[T].so2 : w.tw[T].so),
        ld = o.hands || !o.isHuman ? 0.7 : w.tw[T].lead; // vient au contact, plus serré près de son but
      goTo(
        p,
        o.x + gx2 * so + o.vx * ld,
        o.z + gz2 * so + o.vz * ld,
        p.vmax - (o.isHuman && o.sprinting ? -0.15 : 0.4),
        dt,
        true,
      );
      face(p, b.x, b.z, dt);
      return;
    }
    home(w, p, _h);
    let tx = _h.x,
      tz = _h.z;
    if (p === w.cover[T] && o) {
      const gx = -o.x,
        gz = ogz - o.z,
        gl = Math.hypot(gx, gz) || 1;
      let cd = w.t - w.perte[T] < 2.6 && vOf(T, o.z) > 32 ? 1.8 : vOf(T, o.z) < 30 ? 3.6 : 6;
      /* prise à deux : porteur dos au jeu, collé à la touche, ou qui vient de rater son contrôle */
      if (w.ia[T] && !o.hands && o.line !== 'G') {
        const dos = (o.fx * gx + o.fz * gz) / gl < -0.2,
          bord = Math.abs(o.x) > 17.5,
          mal = o.holdT < 0.8 && Math.hypot(b.x - o.x, b.z - o.z) > 0.9;
        if ((dos || bord || mal) && (w.duoT[T] > w.t || w.rnd() < dt * w.tw[T].duo * 3)) {
          if (!(w.duoT[T] > w.t)) w.duoT[T] = w.t + 1.4;
          const s = p.x > o.x ? 1 : -1;
          tx = o.x + s * 1.5 + o.vx * 0.4;
          tz = o.z + (gz / gl) * 1.1 + o.vz * 0.4;
          goTo(p, tx, tz, p.vmax - 0.3, dt, true);
          face(p, b.x, b.z, dt);
          return;
        }
      }
      tx = o.x + (gx / gl) * cd;
      tz = o.z + (gz / gl) * cd;
    } else {
      // marquage de zone
      const danger = vOf(T, b.z) < 34;
      let m = p.mk && p.mkT > w.t && p.mk !== o ? p.mk : null;
      if (w.ia[T]) m = p.mk && p.mk !== o ? p.mk : null;
      else if (!m) {
        let bd = danger ? 12 : 8.5;
        for (const a of w.teams[1 - T]) {
          if (a === o || a.line === 'G') continue;
          let d = Math.hypot(a.x - tx, a.z - tz);
          for (const q of w.teams[T])
            if (q !== p && q.mk === a && q.mkT > w.t) {
              d += 7;
              break;
            }
          if (d < bd) {
            bd = d;
            m = a;
          }
        }
        p.mk = m;
        p.mkT = w.t + 0.9 + w.rnd() * 0.5;
      } // un attaquant, un défenseur : le marquage tient une seconde
      if (m) {
        const gx = -m.x,
          gz = ogz - m.z,
          gl = Math.hypot(gx, gz) || 1;
        const md = (T === 1 ? [1.7, 1, 0.8][w.lv] : 1) * (1 - 0.2 * w.q[T]) * (danger ? w.tw[T].md : 2.6),
          kk = danger ? 0.88 : 0.7;
        let mx = m.x + m.vx * 0.25 + (gx / gl) * md,
          mz = m.z + m.vz * 0.25 + (gz / gl) * md;
        if (w.ia[T]) {
          const ex = b.x - m.x,
            ez = b.z - m.z,
            el = Math.hypot(ex, ez) || 1,
            k = w.tw[T].anti * Math.min(1, el / 12) * (m.run ? 0.3 : 1);
          mx += (ex / el) * (md * 0.6 + 0.05 * el) * k;
          mz += (ez / el) * (md * 0.6 + 0.05 * el) * k;
        } // entre l'homme et son but, un pas dans la ligne de passe
        tx = tx * (1 - kk) + mx * kk;
        tz = tz * (1 - kk) + mz * kk;
      }
    }
    if (p.line === 'D' && p !== w.cover[T] && vOf(T, b.z) > 17) {
      const hv = vOf(T, _h.z) - w.tw[T].sag,
        bv = vOf(T, b.z) - 6;
      tz = zOf(T, Math.max(vOf(T, tz), Math.min(hv, bv)));
    } // la défense tient sa ligne au lieu de reculer avec l'attaquant
    {
      const near = Math.hypot(p.x - b.x, p.z - b.z) < 11;
      goTo(p, tx, tz, near ? 6.2 : pace(Math.hypot(tx - p.x, tz - p.z), 6.2), dt, true);
    }
  }
  function aiField(w, p, dt) {
    const T = p.team,
      o = w.owner;
    if (p.acro) return;
    if (p.recoverT > 0) {
      p.recoverT -= dt;
      move(p, 0, 0, 3, dt);
      return;
    }
    if (p.commitT > 0) {
      p.commitT -= dt;
      goTo(p, p.cx, p.cz, 7.2, dt, false);
      if (p.commitT <= 0) p.recoverT = 0.8;
      return;
    }
    if (o === p) {
      carrier(w, p, dt);
      return;
    }
    p.sprinting = false;
    if (!o) {
      if (
        w.passTarget === p ||
        (p === w.chaser[T] && (!w.passTarget || w.passTarget.team !== T)) ||
        (w.passTarget && w.passTarget.team !== T && Math.hypot(p.x - w.ball.x, p.z - w.ball.z) < 2.5)
      ) {
        const t = intercept(w, p, p.vmax),
          air = w.ball.y > 1 || w.ball.vy > 2.5;
        goTo(p, t.x, t.z, air ? Math.min(p.vmax, brake(p, t)) : p.vmax, dt, air);
        return;
      }
      if (w.possTeam === T) support(w, p, dt);
      else defend(w, p, dt);
      return;
    }
    if (o.team === T) support(w, p, dt);
    else defend(w, p, dt);
  }

  /* ---------- Gardiens ---------- */
  function aiKeeper(w, k, dt) {
    const T = k.team,
      att = ATT[T],
      gz = -att * P.HL,
      b = w.ball,
      free = !w.owner;
    k.saving = false;
    if (k.dv) return;
    if (w.owner === k && !k.hands) {
      // ballon au pied : contrôle, regard, relance ; il dégage si on le presse
      k.holdT += dt;
      k.lk = false;
      if (k.wind) {
        move(k, k.ddx * 0.3, k.ddz * 0.3, 4, dt);
        return;
      }
      nearestOpp(w, k);
      const pr = k._nd;
      k.ddx = clamp(-k.x * 0.05, -0.3, 0.3);
      k.ddz = att;
      move(k, k.ddx * 0.35, 0.35 * att, 5, dt);
      if (k.holdT > (pr < 5 ? 0.12 : 0.75)) {
        const m = pr > 2.5 ? bestPass(w, k, true) : null;
        if (m && m.line !== 'G') {
          const l = Math.hypot(m.x - k.x, m.z - k.z) || 1;
          startWind(w, k, 'pass', (m.x - k.x) / l, (m.z - k.z) / l, { t: 'pass', m });
        } else {
          const l = Math.hypot(0.35, 1);
          startWind(w, k, 'clear', (k.x > 0 ? 0.35 : -0.35) / l, att / l, { t: 'clear' });
        }
      }
      return;
    }
    if (w.owner === k) {
      // ballon en main : il le serre, avance dans sa surface en levant la tête, puis relance
      k.holdT += dt;
      const av = k.holdT > 0.45 && k.holdT < 1.75 && vOf(T, k.z) < P.PAD - 2.5 ? 1 : 0;
      move(k, clamp(-k.x * 0.04, -0.25, 0.25) * av, att * av, 2.3, dt);
      face(k, k.x, k.z + att * 10, dt);
      k.lean *= 1 - Math.min(1, 6 * dt);
      b.x = k.x + k.fx * 0.32;
      b.z = k.z + k.fz * 0.32;
      b.y = 1.05;
      b.vx = b.vy = b.vz = 0;
      if (k.holdT > 2) {
        const m = bestPass(w, k, true);
        b.y = 0.35;
        if (m) passTo(w, k, m, false, 2);
        else {
          const r = rot(0, att, gauss(w) * 8 * D2R);
          doKick(w, k, r[0], r[1], 25, 32 * D2R, 0, 'clear');
          w.passFrom = null;
          w.passTarget = null;
        }
      }
      return;
    }
    if (free && retrait(w, k) && (w.passTarget === k || Math.hypot(b.x - k.x, b.z - k.z) < 9 || (b.z - gz) * att < 9)) {
      // passe en retrait : il vient à la rencontre, au pied
      const t = intercept(w, k, 5.6),
        d = Math.hypot(t.x - k.x, t.z - k.z);
      k.cours = false;
      goTo(k, t.x, t.z, d > 1.2 ? 5.8 : 3.2, dt, false);
      face(k, b.x, b.z, dt);
      return;
    }
    const toward = -b.vz * att,
      L = (T === 1 ? [1.25, 1, 0.88][w.lv] : 1) * (1 - 0.06 * w.q[T]);
    if (
      free &&
      toward > (w.shotLive && w.shotTeam !== T ? 2 : 5) &&
      Math.hypot(b.vx, b.vz) > (w.shotLive && w.shotTeam !== T ? 2.5 : 8) &&
      (b.z - k.z) * att > 0.2
    ) {
      if (k.shotId !== w.kickId && w.t >= (k.luT || 0)) {
        k.luT = w.t + 0.05;
        const p = lire(w, k);
        if (p && Math.abs(p.x) < P.GW / 2 + 0.9 && p.y < P.GH + 0.45) {
          k.shotId = w.kickId;
          const u = w.rnd(),
            cv = clamp(Math.abs(b.spin) / 130 + (b.top || 0) / 110, 0, 1.4),
            sp = Math.hypot(b.vx, b.vz),
            e = 0.12 * L * (1 + Math.max(0, sp - 18) / 24) * (1 + 0.55 * cv);
          k.reactT =
            (u < 0.42 ? 0.05 + w.rnd() * 0.06 : u < 0.85 ? 0.13 + w.rnd() * 0.12 : 0.3 + w.rnd() * 0.1) * L +
            cv * 0.075;
          k.ks = (5.1 + w.rnd() * 1.0) / L;
          k.ex = gauss(w) * e;
          k.ey = gauss(w) * e;
          if (cv > 0.25 && w.rnd() < 0.75) {
            if (b.spin) k.ex -= Math.sign(b.spin * b.vz) * 0.15 * cv * L * (0.4 + w.rnd());
            if (b.top > 0) k.ey += 0.28 * cv * L * (0.4 + w.rnd());
          } // trompé par la courbe : il part d'abord là où le ballon semblait aller
          {
            const dk = Math.hypot(b.x - k.x, b.z - k.z);
            if (dk < 7) k.reactT *= dk < 4.5 ? 0.25 : 0.5;
            k.rfx = w.rnd() < 0.78 / L;
          }
          if (w.penK === w.kickId) {
            k.reactT = 0;
            const s = k.pen > 0 ? p.x - k.x : k.pen ? -(Math.sign(p.x - k.x) || 1) * (1.5 + w.rnd() * 0.6) : 0;
            plonge(
              w,
              k,
              k.x + s + (k.pen > 0 ? k.ex * PE : 0),
              k.pen > 0 ? p.y + k.ey * PE : 0.35 + w.rnd() * 0.8,
              k.ks,
              0.2,
              0,
              p.t + 0.16,
            );
            return;
          } // penalty : il choisit un côté et part tôt
          if (w.wallK === w.kickId) k.reactT = w.rnd() < 0.32 ? 0.62 : 0.36;
        }
      } // vue masquée par le mur
      if (k.shotId === w.kickId) {
        k.saving = true;
        if (k.reactT > 0) {
          k.reactT -= dt;
          move(k, 0, 0, 3, dt);
          face(k, b.x, b.z, dt);
          return;
        }
        const p = lire(w, k);
        if (p) {
          const tx = p.x + k.ex,
            dx = tx - k.x,
            ax = Math.abs(dx),
            need = 0.1 + Math.max(0, ax - 0.3) / k.ks;
          if (
            k.rfx &&
            ax >= 0.45 &&
            ax < Math.min(1.3, 0.5 + 6 * p.t) &&
            p.y < 1.9 &&
            p.t < 0.3 &&
            p.t <= need + 0.02
          ) {
            plonge(w, k, tx, p.y + k.ey, k.ks, 0, 'face');
            k.dv.D = clamp(p.t - 0.01, 0.05, 0.17);
            k.dv.reflexe = 1;
            return;
          } // de près : parade réflexe, bras ou jambe écartés
          if (ax < 0.45 ? p.t < 0.22 : p.t <= need + 0.02) {
            plonge(w, k, tx, p.y + k.ey, k.ks, 0);
            return;
          }
          const st = clamp(dx, -3.6 * dt, 3.6 * dt) * (ax < 0.45 ? 0.5 : 1);
          k.x += st;
          k.vx = st / dt;
          k.vz = 0;
          face(k, b.x, b.z, dt);
          return;
        } // pas chassés, puis détente au dernier moment
      }
    }
    /* sortie aérienne : il va chercher le centre s'il peut y être avant le ballon */
    if (k.sa && (k.sa.k !== w.kickId || w.owner || w.t > k.sa.T + 0.3)) k.sa = null;
    if (free && !w.shotLive && k.saK !== w.kickId && b.vy > 1.5 && w.lastTouchTeam !== T) {
      k.saK = w.kickId;
      if (w.rnd() < 0.3 / L) {
        Object.assign(_b, b);
        for (let s = 0; s < 2.4; s += 1 / 60) {
          stepBall(_b, 1 / 60);
          const v = (_b.z - gz) * att;
          if (v < 0.3 || Math.abs(_b.x) > 8) continue;
          if (
            v < 7.2 &&
            Math.abs(_b.x) < 5.5 &&
            _b.y > 1.3 &&
            _b.y < 2.62 &&
            _b.vy < 2 &&
            s > 0.2 + Math.hypot(_b.x - k.x, _b.z - k.z) / 5.6
          ) {
            k.sa = { k: w.kickId, x: _b.x, z: _b.z, y: _b.y, T: w.t + s };
            break;
          }
        }
      }
    }
    if (k.sa) {
      const s = k.sa,
        d = Math.hypot(s.x - k.x, s.z - k.z);
      k.saving = true;
      goTo(k, s.x, s.z, 5.9, dt, true);
      face(k, b.x, b.z, dt);
      if (s.T - w.t < 0.24 && d < 1.6) {
        k.sa = null;
        plonge(w, k, s.x, Math.max(1.5, s.y), 5.5, 0, 'haut');
        k.dv.D = Math.max(0.12, s.T - w.t);
        k.dv.vz = clamp((s.z - k.z) / Math.max(0.1, s.T - w.t), -6, 6);
      }
      return;
    }
    /* dans les pieds : l'attaquant pousse trop loin */
    {
      const o = w.owner;
      if (o && o.team !== T && !o.wind && (b.z - gz) * att < 8 && Math.hypot(b.x - o.x, b.z - o.z) > 0.7) {
        const d = Math.hypot(b.x - k.x, b.z - k.z);
        if (d < 1.8 && d < Math.hypot(b.x - o.x, b.z - o.z) + 1.5 && w.rnd() < (dt * 6) / L) {
          plonge(w, k, b.x + b.vx * 0.18, 0.16, 6, 0, 'pieds');
          k.dv.vz = clamp((b.z + b.vz * 0.2 - k.z) / 0.3, -6, 6);
          return;
        }
      }
    }
    if (!k.saving) {
      k.lean *= 1 - Math.min(1, 6 * dt);
      const dx = b.x,
        dz = (b.z - gz) * att,
        d = Math.hypot(dx, dz) || 1;
      let closest = true;
      const dk = Math.hypot(b.x - k.x, b.z - k.z);
      if (free && inArea(T, b.x, b.z) && Math.hypot(b.vx, b.vz) < 7) {
        for (const q of w.players)
          if (q !== k && Math.hypot(b.x - q.x, b.z - q.z) < dk - 0.5) {
            closest = false;
            break;
          }
      } else closest = false;
      const tireur = w.owner && w.owner.team !== T && w.owner.wind && w.owner.wind.kind === 'shot' && dk < 26;
      k.fixe = tireur ? 1 : 0;
      if (tireur)
        move(k, 0, 0, 7, dt); // l'adversaire arme : il se fixe sur ses appuis
      else if ((closest && ((k.cours = false), 1)) || (T === 0 && w.rush && Math.hypot(b.x, b.z - gz) < 22))
        goTo(k, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 6, dt, false);
      else {
        let out = clamp(d * 0.14, 1, 3.2);
        const face1 = w.owner && w.owner.team !== T && d < 12;
        if (face1) out = d < 9.5 && inArea(T, b.x, b.z) ? clamp(d - 2.4, 1, 6.5) : clamp(d * 0.45, 1, 5.5);
        /* loin du jeu il marche et se replace par à-coups ; ballon proche : petits pas chassés, toujours sur ses appuis ; grand écart : il se retourne et court */
        const X = clamp((dx / d) * out, -2.5, 2.5),
          Z = gz + att * Math.max(0.6, (dz / d) * out),
          e = Math.hypot(X - k.x, Z - k.z),
          loin = !face1 && d > 30,
          mi = !face1 && d > 19;
        k.tol = loin ? 1.1 : mi ? 0.6 : 0.3;
        k.cours = e > (k.cours ? 2.2 : 4.2) && !face1 && d > 16;
        goTo(
          k,
          X,
          Z,
          face1
            ? d < 9.5
              ? 6.2
              : 5.6
            : k.cours
              ? 6
              : loin
                ? 1.6 + Math.max(0, e - 1.5)
                : mi
                  ? 2.6 + Math.max(0, e - 1) * 1.2
                  : 4.6,
          dt,
          true,
        );
      }
      if (!k.cours) face(k, b.x, b.z, dt);
    }
    if (
      !k.dv &&
      free &&
      !w.shotLive &&
      !(k.kickCd > 0) &&
      w.lastKicker !== k &&
      w.mode === 'play' &&
      inArea(T, k.x, k.z)
    ) {
      const t = 0.15,
        px = b.x + b.vx * t,
        pz = b.z + b.vz * t,
        py = Math.max(P.R, b.y + b.vy * t - 4.9 * t * t);
      if (Math.abs(pz - k.z) < 0.5 && Math.abs(px - k.x) < 0.5 && py < 2.2 && Math.hypot(b.vx, b.vz) < 16) {
        plonge(w, k, px, py, 5, 0, 'face');
        k.dv.D = 0.15;
        return;
      }
    }
    if (!k.dv) keeperTouch(w, k, k.kickCd > 0 || w.shotLive ? 0 : KR);
  }
  /* Contact du gardien avec le ballon : claquette si la frappe est forte, prise sinon. reach : envergure utile. */
  /* ----- Plongeon -----
   dv : {ph 0 vol, 1 au sol, 2 se relève ; s côté ; gx, gy bassin (écart latéral, hauteur) ; A angle du corps ; ext extension des bras ; hx, hy gants}.
   Les gants affichés sont ceux du calcul : si le ballon passe à côté des doigts, il passe à côté. */
  const LB = 1.12,
    LARGE = 2.55,
    PE = 3.2;
  function lire(w, k) {
    // où et quand le ballon franchira le plan du gardien
    Object.assign(_b, w.ball);
    const s = Math.sign(k.z - _b.z);
    if (!s || _b.vz * s <= 1) return null;
    for (let t = 0; t < 1.7; t += 1 / 90) {
      stepBall(_b, 1 / 90);
      if ((_b.z - k.z) * s >= 0) return { x: _b.x, y: _b.y, t };
      if (_b.vz * s < 1) return null;
    }
    return null;
  }
  function plonge(w, k, tx, ty, V, av, type, T0) {
    const dx = tx - k.x,
      s = Math.sign(dx) || 1,
      ax = Math.min(Math.abs(dx), LARGE),
      y = clamp(ty, 0.12, type === 'haut' ? 2.6 : 2.45),
      d = (k.dv = {
        ph: 0,
        t: av || 0,
        s,
        type: type || (ax < 0.45 ? 'face' : 'vol'),
        X: s * ax,
        Y: y,
        gx: 0,
        gy: 0.9,
        A: 0,
        ext: 0,
        hx: 0,
        hy: 1.1,
        x: 0,
        pris: false,
        vz: 0,
      });
    let sn = Math.min(1, ax / LB),
      g = clamp(y - LB * Math.sqrt(1 - sn * sn), 0.32, 1.0),
      c = clamp((y - g) / LB, -0.2, 1);
    if (ax > LB * 0.9) {
      g = clamp(0.34 + 0.34 * y, 0.34, 1.05);
      c = clamp((y - g) / LB, -0.2, 1);
    }
    d.A1 = Math.acos(c);
    d.G = g;
    d.GX = s * Math.max(0, ax - LB * Math.sin(d.A1));
    d.D = Math.max(T0 || 0, d.type === 'face' || d.type === 'haut' ? 0.17 : 0.1 + Math.max(0, ax - 0.3) / V);
    k.vx = k.vz = k.ix = k.iz = 0;
    k.lean = 0;
    k.saving = true;
  }
  const crise = (w, k, b) => {
    const T = k.team,
      shot = w.shotLive && w.shotTeam !== T;
    if (shot) {
      elan(w, T, 0.16);
      w.mom[1 - T] = Math.min(0.99, w.mom[1 - T] + 0.14);
      w.onTarget[1 - T]++;
      if (w.shotBy === w.human) w.hs.onTarget++;
      if (k.isHuman) {
        w.hs.saves++;
        w.hs.dives++;
      }
    }
    return shot;
  };
  function stepPlonge(w, k, dt) {
    const d = k.dv,
      b = w.ball,
      T = k.team,
      att = ATT[T];
    d.t += dt;
    k.vx = k.vz = k.ix = k.iz = 0;
    k.lean = 0;
    if (d.vz && d.ph === 0) k.z += d.vz * dt;
    if (d.ph === 0) {
      const q = clamp(d.t / d.D, 0, 1),
        e = Math.pow(q, 1.25),
        up = d.type === 'face' || d.type === 'haut';
      if (up) {
        d.gx = d.X * 0.5 * e;
        d.gy =
          0.92 + ((d.Y < 0.75 ? 0.52 : d.Y > 1.75 ? 1.0 + 0.32 * Math.min(1, (d.Y - 1.75) / 0.6) : 0.86) - 0.92) * e;
        d.A = 0;
        d.ext = e;
        d.hx = d.X * e;
        d.hy = 1.05 + (d.Y - 1.05) * e;
      } else {
        d.gx = d.GX * e;
        d.gy = 0.92 + (d.G - 0.92) * e - 0.13 * Math.sin(Math.PI * Math.min(1, q * 1.8));
        d.A = d.A1 * Math.pow(q, 0.85);
        d.ext = 0.2 + 0.8 * e;
        d.hx = d.gx + d.s * LB * d.ext * Math.sin(d.A);
        d.hy = d.gy + LB * d.ext * Math.cos(d.A);
      }
      if (
        !d.pris &&
        !w.owner &&
        w.mode === 'play' &&
        w.lastKicker !== k &&
        Math.abs(b.z - k.z) < (d.type === 'vol' ? 0.42 : 0.6)
      ) {
        const ex = b.x - k.x - d.hx,
          ey = b.y - d.hy,
          m = Math.hypot(ex, ey),
          lx = d.hx - d.gx,
          ly = d.hy - d.gy,
          ll = lx * lx + ly * ly || 1,
          u = clamp(((b.x - k.x - d.gx) * lx + (b.y - d.gy) * ly) / ll, -0.7, 1),
          corps = Math.hypot(b.x - k.x - d.gx - lx * u, b.y - d.gy - ly * u);
        if (m < (d.type === 'pieds' ? 0.48 : d.type === 'haut' ? 0.42 : 0.26) || corps < (up ? 0.31 : 0.23)) {
          const sp = Math.hypot(b.vx, b.vy, b.vz),
            shot = crise(w, k, b),
            ax = Math.abs(d.X);
          if (
            d.type === 'pieds' ||
            (sp < 9 && d.type !== 'haut') ||
            (sp < (up ? 22 : ax < 1.5 ? 18 : 13) + (k.isHuman ? 0.4 * w.attr.hand : 0) &&
              (d.type === 'haut' ? w.rnd() < 0.62 : m < 0.23))
          ) {
            d.pris = true;
            d.bo = [b.x - k.x - d.hx, b.y - d.hy, b.z - k.z - att * 0.16];
            d.bt = 0;
            b.vx = b.vy = b.vz = 0;
            w.passFrom = null;
            setOwner(w, k, false);
            k.hands = true;
            if (k.isHuman) w.hs.catches++;
            ev(w, shot ? 'arret' : 'capte', { team: T, human: k.isHuman });
          } else {
            const s = Math.abs(ex) > 0.05 && up ? Math.sign(ex) : d.s,
              h = b.y > 1.7 && d.type !== 'haut';
            if (d.type === 'haut') {
              b.vx = s * (3 + w.rnd() * 4);
              b.vz = att * (8 + w.rnd() * 4);
              b.vy = 4 + w.rnd() * 2;
            } // boxé
            else if (h) {
              b.vx = b.vx * 0.4 + s * 1.5;
              b.vz *= 0.42;
              b.vy = 4.2 + w.rnd() * 1.4;
            } // claquette au-dessus
            else {
              b.vx = b.vx * 0.3 + s * (2.2 + 0.14 * sp + w.rnd() * 2.6);
              b.vz = att * (0.6 + w.rnd() * 0.17 * sp);
              b.vy = clamp(b.vy * 0.2 + ey * 11, -0.6, 3.4) + 0.4 + w.rnd() * 1.2;
            } // sur le dessus du gant il monte, sur le côté il file
            b.spin = 0;
            w.lastKicker = k;
            w.lastTouchTeam = T;
            k.kickCd = 0.5;
            w.shotLive = false;
            w.passTarget = null;
            w.passFrom = null;
            ev(w, 'parade', { team: T, human: k.isHuman, haut: h });
            d.touche = true;
          }
        }
      }
      if (d.t > d.D + (up ? 0.22 : 0.09)) {
        d.ph = 1;
        d.t = 0;
      }
    } else if (d.ph === 1) {
      const up = d.type === 'face' || d.type === 'haut';
      if (up) {
        const q = Math.min(1, 10 * dt);
        d.gy += (0.92 - d.gy) * q;
        if (d.pris) {
          const q2 = Math.min(1, 7 * dt);
          d.hx += (d.gx - d.hx) * q2;
          d.hy += (1.08 - d.hy) * q2;
        } else d.ext *= 1 - Math.min(1, 6 * dt);
        if (d.t > (d.pris ? 0.42 : 0.3)) {
          k.x += d.gx;
          k.dv = null;
        }
      } else {
        d.gy = Math.max(0.17, d.gy - Math.max(1.2, d.t * 9.8) * dt * (d.gy > 0.17 ? 1 : 0) - 0.004);
        d.A += (1.62 - d.A) * Math.min(1, 11 * dt);
        d.gx += d.s * 1.7 * Math.exp(-7 * d.t) * dt;
        if (!d.pris) d.ext += (0.72 - d.ext) * Math.min(1, 5 * dt);
        else d.ext += (0.42 - d.ext) * Math.min(1, 6 * dt);
        if (d.t > (d.pris ? 0.55 : 0.3)) {
          d.ph = 2;
          d.t = 0;
          k.x += d.gx;
          d.gx = 0;
        }
      }
      if (k.dv && !up) {
        d.hx = d.gx + d.s * LB * d.ext * Math.sin(d.A);
        d.hy = Math.max(0.14, d.gy + LB * d.ext * Math.cos(d.A));
      }
    } else {
      const u = clamp(d.t / 0.5, 0, 1),
        e = u * u * (3 - 2 * u);
      d.r = u;
      d.A = 1.62 * (1 - e);
      d.gy = 0.17 + 0.75 * Math.pow(e, 0.8);
      d.ext = (d.pris ? 0.42 : 0.72) * (1 - e);
      d.hx = d.s * LB * d.ext * Math.sin(d.A);
      d.hy = d.gy + 0.3;
      if (u >= 1) k.dv = null;
    }
    k.x = clamp(k.x, -P.HW, P.HW);
    if (d.pris && k.dv && w.owner === k) {
      d.bt += dt;
      const f = d.bo ? Math.max(0, 1 - d.bt / 0.1) : 0,
        o = d.bo || [0, 0, 0];
      b.x = k.x + d.hx + o[0] * f;
      b.y = Math.max(P.R, d.hy + o[1] * f);
      b.z = k.z + att * 0.16 + o[2] * f;
      b.vx = b.vy = b.vz = 0;
      k.holdT = 0;
    }
  }
  function keeperTouch(w, k, reach) {
    const T = k.team,
      att = ATT[T],
      b = w.ball,
      hu = k.isHuman;
    if (
      !reach ||
      w.owner ||
      retrait(w, k) ||
      w.lastKicker === k ||
      !inArea(T, k.x, k.z) ||
      Math.abs(b.x - k.x) >= (b.y > 1.7 ? reach - 0.14 : reach) ||
      Math.abs(b.z - k.z) >= 0.55 ||
      b.y >= 2.4
    )
      return;
    const sp = Math.hypot(b.vx, b.vy, b.vz),
      shot = w.shotLive && w.shotTeam !== T;
    if (shot) {
      w.onTarget[1 - T]++;
      if (w.shotBy === w.human) w.hs.onTarget++;
    }
    if (hu && shot) {
      w.hs.saves++;
      if (k.diveT > 0) w.hs.dives++;
    }
    if (sp > (hu ? 16.2 + 0.5 * w.attr.hand : 17)) {
      b.vz = att * (Math.abs(b.vz) * 0.22 + 1);
      b.vx = (b.x >= k.x ? 1 : -1) * (3 + w.rnd() * 5);
      b.vy = 1.5 + w.rnd() * 3;
      b.spin = 0;
      w.lastKicker = k;
      w.lastTouchTeam = T;
      k.kickCd = 0.6;
      w.shotLive = false;
      w.passTarget = null;
      w.passFrom = null;
      ev(w, 'parade', { team: T, human: hu });
    } else {
      b.vx = b.vy = b.vz = 0;
      if (shot) ev(w, 'arret', { team: T, human: hu });
      if (hu) w.hs.catches++;
      w.passFrom = shot ? null : w.passFrom;
      setOwner(w, k, false);
      k.hands = true;
    }
  }
  /* Gardien joué par l'humain. Joystick relâché : placement automatique sur l'angle. Le plongeon, lui, est à déclencher. */
  function humanKeeper(w, h, inp, dt) {
    const T = h.team,
      att = ATT[T],
      gz = -att * P.HL,
      b = w.ball,
      A = w.attr,
      m = Math.hypot(inp.mx, inp.mz),
      mx = m > 0.12 ? inp.mx / Math.max(1, m) : 0,
      mz = m > 0.12 ? inp.mz / Math.max(1, m) : 0;
    h.sprinting = false;
    if (h.commitT > 0) {
      h.commitT -= dt;
      goTo(h, h.cx, h.cz, 7.2, dt, false);
      if (h.commitT <= 0) h.recoverT = 0.6;
      return;
    }
    if (h.diveT > 0) h.diveT -= dt;
    if (h.dv) {
      h.recoverT = 0.12;
      return;
    }
    h.lean *= 1 - Math.min(1, 6 * dt);
    if (w.owner === h && h.hands) {
      // ballon en main : se déplacer dans la surface, puis relancer
      h.holdT += dt;
      move(h, mx, mz, 3.2, dt);
      h.x = clamp(h.x, -P.PAW + 0.6, P.PAW - 0.6);
      h.z = zOf(T, clamp(vOf(T, h.z), 0.6, P.PAD - 0.7));
      if (m < 0.2) face(h, h.x, h.z + att * 10, dt);
      b.x = h.x + h.fx * 0.32;
      b.z = h.z + h.fz * 0.32;
      b.y = 1.05;
      b.vx = b.vy = b.vz = 0;
      if (h.holdT > 9 && !w.cmd) w.cmd = { type: 'pass', power: 0.1, ax: 0, az: att, ttl: 0.6 };
      return;
    }
    if (h.recoverT > 0) {
      h.recoverT -= dt;
      move(h, mx, mz, 2, dt);
      keeperTouch(w, h, 0.4);
      return;
    }
    const pen = w.restart && w.restart.type === 'penalty' && w.restart.team !== T;
    if (pen) {
      goTo(h, 0, gz + att * 0.25, 4.5, dt, true);
      face(h, b.x, b.z, dt);
      return;
    }
    if (inp.rush && w.mode === 'play' && Math.hypot(b.x, b.z - gz) < 24)
      goTo(h, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 6.2 + 0.05 * A.speed, dt, false);
    else if (m > 0.12) {
      move(h, mx, mz, inp.sprint ? 6.6 : 4.8, dt);
      h.ddx = mx;
      h.ddz = mz;
      if (w.owner !== h) face(h, b.x, b.z, dt * 1.5);
    } else if (w.owner !== h) {
      const dx = b.x,
        dz = (b.z - gz) * att,
        d = Math.hypot(dx, dz) || 1,
        near = !w.owner && inArea(T, b.x, b.z) && Math.hypot(b.vx, b.vz) < 7 && Math.hypot(b.x - h.x, b.z - h.z) < 5;
      const tw = -b.vz * att,
        tt = tw > 1 ? ((b.z - h.z) * att) / tw : 9,
        qx = b.x + b.vx * tt; // ballon qui file au but sans être un tir : interception automatique
      if (!w.owner && !w.shotLive && tt > 0 && tt < 2.2 && Math.abs(qx) < P.GW / 2 + 0.8)
        goTo(h, qx, h.z, 5.2, dt, true);
      else if (near) goTo(h, b.x, b.z, 5.4, dt, false);
      else {
        let out = clamp(d * 0.14, 1, 3.2);
        if (w.owner && w.owner.team !== T && d < 11) out = clamp(d * 0.4, 1, 4.5);
        goTo(h, clamp((dx / d) * out, -2.5, 2.5), gz + att * Math.max(0.6, (dz / d) * out), 4.8, dt, true);
      }
      face(h, b.x, b.z, dt);
      h.ddx = h.ddz = 0;
    } else {
      move(h, 0, 0, 4, dt);
      h.ddx = h.ddz = 0;
    }
    keeperTouch(w, h, 0.44);
  }
  function startDive(w, h, c) {
    const b = w.ball,
      T = h.team,
      att = ATT[T],
      A = w.attr;
    if (h.dv || h.diveT > 0 || h.recoverT > 0 || w.owner === h) return;
    if (!w.owner && retrait(w, h)) {
      ev(w, 'retrait', { q: h });
      return;
    }
    const V = 5.2 + 0.13 * A.dive + 0.06 * A.ref,
      p = !w.owner && -b.vz * att > 5 && (b.z - h.z) * att > 0 ? lire(w, h) : null,
      st = c.raw && Math.abs(c.ax) > 0.45,
      pen = w.penK === w.kickId || (w.restart && w.restart.type === 'penalty');
    h.diveT = 0.55;
    ev(w, 'dive');
    const s = st
      ? Math.sign(c.ax)
      : pen
        ? w.rnd() < 0.5
          ? -1
          : 1
        : p
          ? Math.sign(p.x - h.x) || 1
          : b.x > h.x
            ? 1
            : -1;
    h.diveS = s;
    if (p && Math.abs(p.x) < P.GW / 2 + 1.2 && (p.x - h.x) * s >= -0.25) {
      const e = 0.12 - 0.012 * A.hand,
        ax = Math.abs(p.x - h.x);
      plonge(
        w,
        h,
        p.x + gauss(w) * e,
        p.y + gauss(w) * e,
        V,
        pen ? 0.12 : 0,
        null,
        Math.min(p.t, 0.1 + Math.max(0, ax - 0.3) / V + 0.3),
      );
    } // bon côté : il vise le ballon, et l'attend un peu s'il est parti tôt
    else plonge(w, h, h.x + s * 1.8, 0.55, V, 0);
  }

  function separate(w) {
    const ps = w.players,
      o = w.owner,
      jeu = w.mode === 'play';
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const c = ps[j],
          dx = c.x - a.x,
          dz = c.z - a.z,
          d2 = dx * dx + dz * dz;
        if (d2 > 6.3 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        if (d < 0.8) {
          if (jeu && !w.so && (a.chg > 0 || c.chg > 0) && a.team !== c.team && d < 0.88) {
            for (const p of [a, c])
              if (p.chg > 0) {
                charge(w, p, p === a ? c : a);
                p.chg = 0;
              }
          }
          contact(w, a, c, dx / d, dz / d, d);
          continue;
        }
        /* on s'évite avant de se rentrer dedans, sauf quand le ballon est en jeu entre les deux */
        if (a === o || c === o || a.dv || c.dv || a.commitT > 0 || c.commitT > 0 || (a.fallT > 0 && c.fallT > 0))
          continue;
        if (!o && a.team !== c.team && Math.hypot(w.ball.x - a.x, w.ball.z - a.z) < 3) continue;
        const vx = c.vx - a.vx,
          vz = c.vz - a.vz,
          v2 = vx * vx + vz * vz;
        if (v2 < 1.5) continue;
        const t = -(dx * vx + dz * vz) / v2;
        if (t <= 0 || t > 0.55) continue;
        let mx = dx + vx * t,
          mz = dz + vz * t,
          m = Math.hypot(mx, mz);
        if (m > 0.72) continue;
        if (m < 0.05) {
          mx = -vz;
          mz = vx;
          m = Math.hypot(mx, mz);
        }
        const g = (5.5 * (1 - t / 0.6)) / 120 / m;
        if (!a.isHuman && !(a.fallT > 0)) {
          a.vx -= mx * g;
          a.vz -= mz * g;
        }
        if (!c.isHuman && !(c.fallT > 0)) {
          c.vx += mx * g;
          c.vz += mz * g;
        }
      }
    }
  }
  function roles(w) {
    const b = w.ball;
    predict(b, 0.4, _o);
    const bx = _o.x,
      bz = _o.z;
    for (let T = 0; T < 2; T++) {
      let a = null,
        c = null,
        da = 1e9,
        dc = 1e9;
      for (const p of w.teams[T]) {
        if (p.line === 'G' || p.isHuman || p.recoverT > 0) continue;
        const d = Math.hypot(p.x - bx, p.z - bz) - (p === w.presser[T] ? 2 : 0);
        if (d < da) {
          c = a;
          dc = da;
          a = p;
          da = d;
        } else if (d < dc) {
          c = p;
          dc = d;
        }
      }
      w.presser[T] = a;
      w.chaser[T] = a;
      w.cover[T] = c;
    }
  }

  /* ---------- Remises en jeu ---------- */
  function stepRestart(w, inp, dt) {
    const r = w.restart,
      b = w.ball;
    r.t += dt;
    if (w.kickId !== r.kickId) {
      w.restart = null;
      setMode(w, 'play');
      return;
    }
    b.x = r.x;
    b.z = r.z;
    b.y = P.R;
    b.vx = b.vy = b.vz = 0;
    if (r.type === 'touche' && r.taker) {
      const k = r.taker,
        ex = r.x + Math.sign(r.x) * 0.35 - k.x,
        ez = r.z - k.z,
        near = Math.hypot(ex, ez) < 1.1;
      k.throwing = near;
      if (near) {
        const q = 1 - Math.exp(-9 * dt);
        k.x += ex * q;
        k.z += ez * q;
        k.vx = k.vz = 0;
        b.x = k.x + k.fx * 0.05;
        b.z = k.z + k.fz * 0.05;
        b.y = 2.08;
      }
    }
    const keep = r.type === 'touche' ? 4 : 6;
    if (r.taker === w.human && r.t > 14) {
      let bd = 1e9,
        n = null;
      for (const p of w.teams[r.team]) {
        if (p.isHuman || p.line === 'G') continue;
        const d = Math.hypot(p.x - r.x, p.z - r.z);
        if (d < bd) {
          bd = d;
          n = p;
        }
      }
      r.taker = n;
      ev(w, 'restart', { rtype: r.type, team: r.team, human: false });
    }
    /* votre joueur va seul au ballon et se place ; le joystick ne sert plus qu'à viser. Un ordre donné en chemin est gardé. */
    const hh = w.human;
    let route = false;
    if (hh && r.taker === hh && !(hh.fallT > 0.1) && (r.type === 'touche' || r.type === 'corner')) {
      const cx = -r.x,
        cz = -r.z,
        cl = Math.hypot(cx, cz) || 1,
        tx = r.type === 'touche' ? r.x + Math.sign(r.x) * 0.35 : r.x - (cx / cl) * 0.55,
        tz = r.type === 'touche' ? r.z : r.z - (cz / cl) * 0.55,
        d = Math.hypot(tx - hh.x, tz - hh.z);
      if (r.la) route = false;
      else if (d > 0.3) {
        route = true;
        goTo(hh, tx, tz, 6.2, dt, d < 1.2);
        if (w.cmd) w.cmd.ttl = 0.6;
      } else {
        r.la = true;
        hh.vx = hh.vz = 0;
        const l = Math.hypot(hh.x, hh.z) || 1;
        hh.fx = r.type === 'touche' ? -Math.sign(r.x) : -hh.x / l;
        hh.fz = r.type === 'touche' ? 0 : -hh.z / l;
      }
    }
    if (!route && !(hh && hh.fallT > 0.1)) controlHuman(w, inp, dt);
    for (const p of w.players) {
      if (p.isHuman || p.dv) {
      } else if (p.fallT > 0.1) {
        move(p, 0, 0, 3, dt);
        continue;
      } else if (p === r.taker) {
        const cx = -r.x,
          cz = -r.z,
          cl = Math.hypot(cx, cz) || 1,
          ox = r.type === 'kickoff' ? 0.2 : r.x - (cx / cl) * 0.55,
          oz = r.type === 'kickoff' ? -ATT[r.team] * 0.6 : r.z - (cz / cl) * 0.55;
        p.still = 0;
        goTo(p, ox, oz, 6, dt, true);
        p.still = 0;
        face(p, 0, ATT[r.team] * 10, dt);
        if (
          r.t >
            (r.type === 'kickoff'
              ? 1.2
              : r.type === 'penalty'
                ? 3.2
                : r.type === 'cf' && r.wall
                  ? 2.6
                  : r.type === 'corner'
                    ? 1.9
                    : 1.2) &&
          Math.hypot(p.x - b.x, p.z - b.z) < 1
        ) {
          restartKick(w, p, r);
        }
      } else if (p.line === 'G') {
        goTo(p, 0, zOf(p.team, r.type === 'penalty' && p.team !== r.team ? 0.25 : 1.5), 4.5, dt, true);
        face(p, b.x, b.z, dt);
      } else if (w.so) move(p, 0, 0, 3, dt);
      else if (r.type === 'penalty') {
        const s = ATT[r.team],
          i = p.slot;
        goTo(p, (i - 4) * 3.4 + (p.team ? 1.4 : 0), s * (P.HL - 15 - (i % 3) * 1.6), 6.5, dt, true);
      } else if (r.type === 'cf' && p.team !== r.team && r.wall && r.wall.indexOf(p) >= 0) {
        // mur
        const g = ATT[r.team] * P.HL,
          dx = -r.x,
          dz = g - r.z,
          l = Math.hypot(dx, dz) || 1,
          k = (r.wall.indexOf(p) - 1) * 0.62;
        p.still = 0;
        goTo(p, r.x + (dx / l) * 6.4 - (dz / l) * k, r.z + (dz / l) * 6.4 + (dx / l) * k, 6.5, dt, true);
        face(p, r.x, r.z, dt);
      } else if (r.type === 'corner' && p.line !== 'D') {
        // dans la surface sur corner
        const s = ATT[r.team],
          i = p.slot,
          ax = ((i * 37) % 9) - 4,
          dp = 4 + ((i * 53) % 6);
        const tx = p.team === r.team ? ax : ax * 0.8 + 0.6,
          tz = s * P.HL - s * (p.team === r.team ? dp : dp - 1.3);
        goTo(p, tx, tz, 6.5, dt, true);
      } else if (r.type !== 'kickoff') {
        home(w, p, _h);
        if (r.type === 'touche' && p.team === r.team) {
          const dx = _h.x - r.x,
            dz = _h.z - r.z,
            d = Math.hypot(dx, dz);
          if (d < 22 && d > 10) {
            _h.x = r.x + (dx / d) * 9;
            _h.z = r.z + (dz / d) * 9;
          }
        }
        goTo(p, _h.x, _h.z, pace(Math.hypot(_h.x - p.x, _h.z - p.z), 6.3), dt, true);
      } else move(p, 0, 0, 3, dt);
      if (
        p !== r.taker &&
        (p.team !== r.team || r.type === 'kickoff') &&
        !(r.wall && r.t < 3 && r.wall.indexOf(p) >= 0)
      ) {
        // distance réglementaire
        const dx = p.x - r.x,
          dz = p.z - r.z,
          d = Math.hypot(dx, dz);
        if (d < keep && d > 1e-3) {
          if (r.type === 'kickoff') {
            p.x = r.x + (dx / d) * keep;
            p.z = r.z + (dz / d) * keep;
          } else {
            const s = Math.min(6, (keep - d) * 6 + 1);
            p.vx = (dx / d) * s;
            p.vz = (dz / d) * s;
            p.x += p.vx * dt;
            p.z += p.vz * dt;
          }
        }
      }
    }
    separate(w);
    if (
      r.taker === w.human &&
      (r.type === 'cf' || r.type === 'penalty' || r.type === '6m') &&
      !w.human.wind &&
      !(w.human.fallT > 0.1)
    ) {
      // tireur placé derrière le ballon, face au but
      const h = w.human,
        g = ATT[r.team] * P.HL,
        far = vOf(r.team, r.z) < P.HL,
        dx = far ? 0 : -r.x,
        dz = far ? ATT[r.team] : g - r.z,
        l = Math.hypot(dx, dz) || 1,
        tx = r.x - (dx / l) * 0.6,
        tz = r.z - (dz / l) * 0.6;
      h.recoverT = 0;
      if (Math.hypot(tx - h.x, tz - h.z) > 0.8 && r.t < 5) {
        goTo(h, tx, tz, 6.6, dt, false);
      } else {
        const k = 1 - Math.exp(-8 * dt);
        h.x += (tx - h.x) * k;
        h.z += (tz - h.z) * k;
        h.vx = h.vz = 0;
      }
      const m = Math.hypot(inp.mx, inp.mz);
      face(h, m > 0.2 ? h.x + inp.mx * 9 : h.x + dx, m > 0.2 ? h.z + inp.mz * 9 : h.z + dz, dt);
    }
    if (r.taker === w.human) {
      processCmd(w, dt);
      tickWind(w, dt);
    } else if (w.cmd && w.cmd.type === 'dive' && r.type === 'penalty') {
      w.cmd.t0 = w.cmd.t0 || w.t;
      if (w.t - w.cmd.t0 > 0.4) w.cmd = null;
    } else w.cmd = null;
    if (w.kickId !== r.kickId) {
      w.restart = null;
      setMode(w, 'play');
    }
  }
  function restartKick(w, p, r) {
    const T = p.team,
      att = ATT[T],
      b = w.ball;
    if (r.type === 'corner') {
      const tx = (w.rnd() - 0.5) * 6,
        tz = att * P.HL - att * (6 + w.rnd() * 3),
        dx = tx - b.x,
        dz = tz - b.z,
        d = Math.hypot(dx, dz),
        th = 30 * D2R;
      const rr = rot(dx / d, dz / d, gauss(w) * 3 * D2R);
      doKick(w, p, rr[0], rr[1], Math.sqrt((d * P.G) / Math.sin(2 * th)) * 1.12, th, 0, 'pass');
      w.passFrom = p;
      w.passTarget = null;
      return;
    }
    const D = Math.hypot(b.x, b.z - att * P.HL);
    if (r.type === 'penalty' || (r.type === 'cf' && D < 23 && Math.abs(b.x) < 13)) {
      const lv = T === 1 ? [1.5, 1, 0.7][w.lv] : 1,
        sd = w.rnd() < 0.5 ? -1 : 1,
        cf = r.type === 'cf';
      const tx = !cf && w.rnd() < 0.14 ? w.rnd() - 0.5 : sd * (P.GW / 2 - 0.6);
      if (cf) {
        const g = wallPower(w, p, tx, 0.55 + w.rnd() * 0.1, 1);
        shotAt(w, p, tx, g.ty, g.v, 1.7 * lv, 0, false);
      } else shotAt(w, p, tx, 0.2 + w.rnd() * 1.3, 23 + w.rnd() * 3, 1.6 * lv, 0, false);
      return;
    }
    const m = bestPass(w, p, true);
    if (m) passTo(w, p, m, false, 2);
    else if (r.type === 'kickoff') passTo(w, p, w.teams[T][3], false, 2);
    else if (r.t > 4) {
      const rr = rot(0, att, gauss(w) * 8 * D2R);
      doKick(w, p, rr[0], rr[1], 25, 30 * D2R, 0, 'clear');
      w.passFrom = null;
      w.passTarget = null;
    }
  }

  /* ---------- Tirs au but (match à élimination directe) : cinq chacun, puis mort subite ---------- */
  function startShootout(w) {
    clearPlay(w);
    w.so = { r: [[], []], i: 0, first: w.rnd() < 0.5 ? 0 : 1, wait: 2.6, live: false, t: 0, keep: null };
    setMode(w, 'play');
    ev(w, 'tabdebut');
  }
  function nextKick(w) {
    const so = w.so,
      T = (so.i + so.first) % 2,
      n = so.r[T].length,
      h = w.human;
    so.i++;
    so.live = true;
    so.t = 0;
    so.T = T;
    w.dir = T === 0 ? -1 : 1;
    setDir(w); // même but pour tous les tirs
    for (const p of w.players) place(p, (p.slot - 3.5) * 1.1 + (p.team ? 6 : -6), -4);
    place(w.keepers[1 - T], 0, -P.HL + 0.3);
    place(w.keepers[T], 16, -P.HL + 14);
    const list = w.teams[T].filter((p) => p.line !== 'G' && !p.isHuman).sort((a, b) => b.slot - a.slot),
      hu = h && h.team === T && h.line !== 'G' && n % 4 === 0,
      tk = hu ? h : list[n % list.length];
    so.keep = { score: [...w.score], shots: [...w.shots], on: [...w.onTarget], hs: { ...w.hs } };
    setRestart(w, 'penalty', T, 0, -P.HL + 9);
    w.events = w.events.filter((e) => e.type !== 'restart');
    w.restart.taker = tk;
    place(tk, -1.2, -P.HL + 13);
    ev(w, 'restart', {
      rtype: 'penalty',
      team: T,
      human: tk === h,
      so: true,
      dive: !!h && h.team !== T && h.line === 'G',
    });
  }
  function stepShootout(w, inp, dt) {
    const so = w.so,
      b = w.ball,
      T = so.T,
      h = w.human;
    if (!so.live) {
      so.wait -= dt;
      for (const p of w.players) {
        p.lean *= 1 - Math.min(1, 3 * dt);
        move(p, 0, 0, 3, dt);
      }
      if (w.inGoal) {
        stepBall(b, dt);
        checkBall(w);
      }
      if (so.wait <= 0) {
        if (w.win >= 0) {
          clearPlay(w);
          setMode(w, 'end');
          ev(w, 'fin');
        } else nextKick(w);
      }
      return;
    }
    if (w.mode === 'restart') {
      stepRestart(w, inp, dt);
      return;
    }
    so.t += dt;
    const k = w.keepers[1 - T];
    let res = null;
    if (k.isHuman) {
      controlHuman(w, inp, dt);
      processCmd(w, dt);
    } else aiKeeper(w, k, dt);
    for (const p of w.players) if (p !== k) move(p, 0, 0, 3, dt);
    const vz = b.vz;
    if (!w.owner) {
      stepBall(b, dt);
      checkBall(w);
    }
    if (w.mode === 'goal') res = 'but';
    else if (w.mode === 'restart') res = 'rate';
    else if (w.owner || !w.shotLive) res = 'arret';
    else if (b.vz * vz < 0) res = 'poteau';
    else if (so.t > 2.6) res = 'rate';
    if (!res) return;
    const g = res === 'but';
    so.r[T].push(g);
    w.score = so.keep.score;
    w.shots = so.keep.shots;
    w.onTarget = so.keep.on;
    const sv = w.hs.saves;
    Object.assign(w.hs, so.keep.hs);
    w.hs.saves = sv;
    w.events = w.events.filter((e) => !/^(but|restart|sortie|arret|capte|parade)$/.test(e.type));
    w.restart = null;
    w.shotLive = false;
    if (w.owner) {
      w.owner = null;
    }
    setMode(w, 'play');
    so.live = false;
    so.wait = 1.9;
    const s = so.r.map((r) => r.filter((x) => x).length),
      n = so.r.map((r) => r.length),
      left = [Math.max(0, 5 - n[0]), Math.max(0, 5 - n[1])];
    if (n[0] >= 5 && n[1] >= 5 ? n[0] === n[1] && s[0] !== s[1] : s[0] > s[1] + left[1] || s[1] > s[0] + left[0])
      w.win = s[0] > s[1] ? 0 : 1;
    ev(w, 'tab', { team: T, goal: g, why: res, s, human: g ? w.lastKicker === h : k === h && res === 'arret' });
  }

  /* ---------- Entraînement : ballon au pied face au gardien, partenaires présents, pas de défenseurs ---------- */
  function trainReset(w) {
    clearPlay(w);
    const h = w.human,
      b = w.ball,
      r = w.rnd,
      D = 12 + r() * 12;
    if (h.line === 'G') {
      trainKeeper(w);
      return;
    }
    w.inGoal = 0;
    w.restart = null;
    w.trainT = 0;
    setMode(w, 'play');
    for (const p of w.players) {
      if (p.team === 1 && p.line !== 'G') place(p, (p.slot % 2 ? 1 : -1) * (P.HW + 2.3), (p.slot - 4) * 6);
      else if (p.line === 'G') place(p, 0, zOf(p.team, 1.5));
      else place(p, xOf(0, p.bu), zOf(0, Math.min(60, p.bv + 18)));
    }
    place(h, (r() - 0.5) * 22, -P.HL + D);
    b.x = h.x;
    b.z = h.z - 0.45;
    b.y = P.R;
    b.vx = b.vy = b.vz = 0;
    b.spin = 0;
    w.pbx = b.x;
    w.pbz = b.z;
    w.pby = b.y;
    w.owner = h;
    w.possTeam = 0;
    w.trainK = w.kickId;
    h.stamina = 1;
    ev(w, 'serie');
  }
  function trainKeeper(w) {
    const h = w.human,
      b = w.ball,
      r = w.rnd,
      a = w.teams[1][6];
    w.inGoal = 0;
    w.restart = null;
    w.trainT = 0;
    setMode(w, 'play');
    for (const p of w.players)
      if (p !== h && p !== a) place(p, (p.slot % 2 ? 1 : -1) * (P.HW + 2.2), (p.slot - 4) * 6 + (p.team ? 1 : 0));
    place(h, 0, zOf(0, 1.5));
    place(a, (r() - 0.5) * 18, P.HL - (10 + r() * 10));
    b.x = a.x;
    b.z = a.z + 0.45;
    b.y = P.R;
    b.vx = b.vy = b.vz = 0;
    b.spin = 0;
    w.pbx = b.x;
    w.pbz = b.z;
    w.pby = b.y;
    w.owner = a;
    w.possTeam = 1;
    w.trainK = w.kickId;
    w.trainWait = 1 + r() * 1.4;
    ev(w, 'serie');
  }
  /* ---------- Pas de temps ---------- */
  function step(w, inp, dt) {
    setDir(w);
    w.t += dt;
    const b = w.ball;
    _B = b;
    for (const p of w.players)
      p.lk = p !== w.owner && ((p.line === 'G' && !p.cours) || (p.line !== 'G' && !p.isHuman)) && w.mode !== 'goal';
    for (const p of w.players) {
      if (p.touchCd > 0) p.touchCd -= dt;
      if (p.kickCd > 0) p.kickCd -= dt;
      if (p.chestT > 0) p.chestT -= dt;
      if (p.jumpT > 0) p.jumpT -= dt;
      if (p.fallT > 0) p.fallT -= dt;
      if (p.ctlT > 0) p.ctlT -= dt;
      if (p.beat > 0) p.beat -= dt;
      if (p.stag > 0) p.stag -= dt;
      if (p.burst > 0) p.burst -= dt;
      if (p.skT > 0) p.skT -= dt;
      if (p.chT > 0) p.chT -= dt;
      if (p.chg > 0) {
        p.chg -= dt;
        p.x += p.sgx * 1.9 * dt;
        p.z += p.sgz * 1.9 * dt;
      }
      if (p.chA > 0) p.chA -= dt;
      if (p.sk && (p.sk.t -= dt) <= 0) p.sk = null;
      p.shield = false;
      p.tap = clamp((p.tap || 0) + ((p.tapT || 0) > 0 ? 14 : -8) * dt, 0, 1);
      if (p.tapT > 0) p.tapT -= dt;
      p.ap = clamp((p.ap || 0) + ((p.apT || 0) > 0 ? 9 : -5) * dt, 0, 1);
      if (p.apT > 0) p.apT -= dt;
      if (!p.isHuman && w.mode === 'play') {
        p.stamina = Math.max(0.35, p.stamina - ((dt / (2 * w.halfLen)) * 0.85 * Math.hypot(p.vx, p.vz)) / 6);
        p.vmax = p.v0 * (0.87 + 0.13 * p.stamina);
      }
      if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt * 3.2);
    }
    if (w.callT > 0) w.callT -= dt;
    for (const k of w.keepers) if (k.dv) stepPlonge(w, k, dt);
    for (const p of w.players) if (p.acro) stepAcro(w, p, dt);
    w.pbx = b.x;
    w.pby = b.y;
    w.pbz = b.z;
    if (w.mode === 'end') return;
    if (w.so) {
      stepShootout(w, inp, dt);
      return;
    }
    if (w.mode === 'goal' || w.mode === 'half') {
      w.modeT -= dt;
      const cel = w.mode === 'goal',
        sc = cel ? (w.shotBy && w.shotBy.team === w.scoredBy ? w.shotBy : w.teams[w.scoredBy][6]) : null;
      for (const p of w.players) {
        p.commitT = p.recoverT = 0;
        if (p === sc) goTo(p, (p.x < 0 ? -1 : 1) * (P.HW - 2), ATT[p.team] * (P.HL - 6), 5.5, dt, true);
        else if (cel && p.team === w.scoredBy && p.line !== 'G' && w.modeT < 3.2)
          goTo(p, sc.x + (((p.slot * 37) % 5) - 2) * 0.9, sc.z - ATT[p.team] * (1.5 + (p.slot % 3)), 6, dt, true);
        else move(p, 0, 0, 3, dt);
      }
      if (cel) separate(w);
      if (w.mode === 'goal') {
        stepBall(b, dt);
        checkBall(w);
      }
      if (w.modeT <= 0 && w.train) {
        trainReset(w);
        return;
      }
      if (w.modeT <= 0) {
        if (w.mode === 'goal') kickoff(w, 1 - w.scoredBy);
        else {
          w.dir = -w.dir;
          setDir(w);
          kickoff(w, 1);
        }
      }
      return;
    }
    w.clock += dt;
    if (w.train) {
      const o = w.owner;
      w.trainT =
        w.mode === 'restart' ||
        (o && o.team === (w.human.line === 'G' ? 0 : 1)) ||
        (!o && Math.hypot(b.vx, b.vz) < 1.5 && w.kickId !== w.trainK)
          ? w.trainT + dt
          : 0;
      w.trainI = o && o.team === 0 && o !== w.human && w.human.line !== 'G' ? (w.trainI || 0) + dt : 0;
      if (w.trainT > 0.9 || w.trainI > 2.2) {
        w.trainI = 0;
        trainReset(w);
        return;
      }
      if (w.mode === 'restart') {
        for (const p of w.players) move(p, 0, 0, 3, dt);
        return;
      }
    } else if (w.clock >= w.halfLen * w.half && w.mode !== 'arret' && (w.mode === 'restart' || !w.shotLive)) {
      if (w.half === 1) {
        w.half = 2;
        clearPlay(w);
        setMode(w, 'half', 3.5);
        ev(w, 'mitemps');
      } else if (w.ko && w.score[0] === w.score[1]) startShootout(w);
      else {
        w.win = w.score[0] > w.score[1] ? 0 : w.score[1] > w.score[0] ? 1 : -1;
        clearPlay(w);
        setMode(w, 'end');
        ev(w, 'fin');
      }
      return;
    }
    if (w.mode === 'restart') {
      stepRestart(w, inp, dt);
      return;
    }
    if (w.mode === 'arret') {
      stepArret(w, dt);
      return;
    }
    w.poss[w.possTeam] += dt;
    stepElan(w, dt);
    if ((w.gT = (w.gT || 0) - dt) <= 0) {
      w.gT = 1;
      const f = clamp((w.clock / (2 * w.halfLen) - 0.62) / 0.3, 0, 1),
        d = w.score[0] - w.score[1];
      w.elan[0] = clamp(-d, -1, 1) * f;
      w.elan[1] = clamp(d, -1, 1) * f;
    }
    lecture(w, dt);
    roles(w);
    tiersHomme(w);
    if ((w.mkT = (w.mkT || 0) - dt) <= 0) {
      w.mkT = 0.2;
      for (let T = 0; T < 2; T++) if (w.ia[T] && w.possTeam !== T) marquage(w, T);
    }
    w.planT = (w.planT || 0) - dt;
    if (w.planT <= 0) {
      w.planT = 0.15;
      planRuns(w, w.possTeam);
      for (const p of w.teams[1 - w.possTeam]) {
        p.run = null;
        p.gg = 0;
        p.sx = null;
      }
    }
    controlHuman(w, inp, dt);
    for (const p of w.players) {
      if (p.isHuman) continue;
      if (w.train && w.human.line === 'G') {
        if (p === w.owner) {
          p.x += 0;
          move(p, 0, ATT[1], w.trainWait < 0.5 ? 3 : 0, dt);
          p.ddx = 0;
          p.ddz = ATT[1];
          w.trainWait -= dt;
          if (w.trainWait <= 0 && !p.wind) startWind(w, p, 'shot', 0, ATT[1], { t: 'shoot' });
        }
        continue;
      }
      if (w.train && p.team === 1 && p.line !== 'G') continue;
      if (p.line === 'G') aiKeeper(w, p, dt);
      else aiField(w, p, dt);
    }
    separate(w);
    acrobatie(w);
    anticipateJump(w);
    ownership(w);
    if (w.mode === 'play') tickPoke(w, dt);
    if (w.mode === 'play' && !w.train) checkFouls(w, dt);
    if (w.mode !== 'play') return;
    processCmd(w, dt);
    tickWind(w, dt);
    const o = w.owner;
    if (o && o.isHuman) o.holdT += dt;
    if (o && !o.hands && !o.wind && !closeControl(w, o, o.ddx, o.ddz, dt)) dribble(w, o, o.ddx, o.ddz);
    if (!(o && o.hands)) {
      stepBall(b, dt);
      checkBall(w);
    }
  }
  function rating(w) {
    const s = w.hs;
    return clamp(
      6 +
        1.2 * s.goals +
        0.7 * s.assists +
        0.04 * s.passOk -
        0.06 * (s.passes - s.passOk) +
        0.15 * (s.tackles + s.duels) +
        0.08 * s.beat +
        0.1 * s.inter -
        0.1 * s.losses +
        0.1 * s.onTarget -
        0.25 * (s.fouls || 0) +
        (w.human && w.human.line === 'G' ? 0.55 * s.saves - 0.45 * s.conceded + 0.4 : 0),
      3,
      10,
    );
  }

  root.SIM = {
    xg: xgAt,
    analyse,
    SYS,
    gardien: (w, k, dt) => {
      _B = w.ball;
      k.lk = w.owner !== k;
      if (k.dv) stepPlonge(w, k, dt);
      aiKeeper(w, k, dt);
    },
    bouge: (p, b, x, z, v, dt) => {
      _B = b;
      move(p, x, z, v, dt);
    },
    STYLE,
    tactique,
    MV,
    TW,
    SK,
    ACRO,
    skillKind,
    passP,
    passSpeed,
    offsideLine,
    worth,
    choosePass,
    vOf,
    shotPlan,
    offsideNow: (w, p) =>
      w.offside &&
      w.mode === 'play' &&
      w.owner &&
      w.owner.team === p.team &&
      w.owner !== p &&
      vOf(p.team, p.z) > offsideLine(w, p.team) + 0.25,
    P,
    FORM,
    ATT,
    create,
    step,
    pickMate,
    rating,
    zOf,
    xOf,
  };
})(typeof window !== 'undefined' ? window : globalThis);
