/* Déplacements choisis dans de vraies captures (« motion matching »).
   Base : pas.json, 30 images/s. À chaque recherche, on compare la pose en cours et la trajectoire voulue à toutes les images, ainsi qu'à leur miroir.
   Module sans affichage : charger(octets, squelette) puis new Marche(base). Repère : z devant, x à gauche du joueur. */
const NF = 26,
  PI = Math.PI,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  H3 = [6, 12, 18];
export function lireBase(u8, os, joints) {
  const dv = new DataView(u8.buffer, u8.byteOffset),
    nh = dv.getUint32(0, true),
    H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + nh))),
    n = H.n,
    nb = H.bones.length;
  let o = 4 + nh;
  const lit = (c) => {
      const m = n * c,
        a = new Int16Array(m),
        r = new Int16Array(m);
      for (let i = 0; i < m; i++) a[i] = u8[o + i] | (u8[o + m + i] << 8);
      o += 2 * m;
      for (let k = 0; k < c; k++) {
        let s = 0;
        for (let i = 0; i < n; i++) {
          s = ((s + a[k * n + i]) << 16) >> 16;
          r[i * c + k] = s;
        }
      }
      return r;
    },
    q = lit(nb * 4),
    r = lit(6);
  const ord = os.map((b) => H.bones.indexOf(b)),
    mir = H.bones.map((b) =>
      H.bones.indexOf(b.startsWith('Left') ? 'Right' + b.slice(4) : b.startsWith('Right') ? 'Left' + b.slice(5) : b),
    );
  const cd = new Uint16Array(n),
    fin = new Int32Array(n),
    deb = new Int32Array(n);
  H.clips.forEach((c, k) => {
    for (let i = c.o; i < c.o + c.n; i++) {
      cd[i] = k;
      deb[i] = c.o;
      fin[i] = c.o + c.n - 1;
    }
  });
  /* cycles (nom avec *) : foulées régulières, faites pour être répétées */
  const cyc = Uint8Array.from(cd, (k) => (H.clips[k].f.includes('*') ? 1 : 0));
  const B = { n, nb, q, r, ord, mir, clips: H.clips, cd, deb, fin, cyc };
  traits(B, H.bones, joints);
  return B;
}
const qr = (q, o, v) => {
  const s = 1 / 32767,
    x = q[o] * s,
    y = q[o + 1] * s,
    z = q[o + 2] * s,
    w = q[o + 3] * s,
    a = 2 * (y * v[2] - z * v[1]),
    b = 2 * (z * v[0] - x * v[2]),
    c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};
function traits(B, os, J) {
  const { n, nb, q, r, deb, fin } = B,
    ix = os.indexOf.bind(os),
    F = (B.f = new Float32Array(n * NF)),
    pied = [];
  for (const S of ['Left', 'Right']) {
    const h = ix('Hips'),
      c = [S + 'UpLeg', S + 'Leg', S + 'Foot'].map(ix),
      d = [
        [h, c[0]],
        [c[0], c[1]],
        [c[1], c[2]],
      ].map(([a, b]) => [0, 1, 2].map((k) => J[b][k] - J[a][k])),
      P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let v = d[2];
      v = qr(q, (i * nb + c[1]) * 4, v);
      for (let k = 0; k < 3; k++) v[k] += d[1][k];
      v = qr(q, (i * nb + c[0]) * 4, v);
      for (let k = 0; k < 3; k++) v[k] += d[0][k];
      v = qr(q, (i * nb + h) * 4, v);
      for (let k = 0; k < 3; k++) P[i * 3 + k] = v[k] + r[i * 6 + k] / 1000;
    }
    pied.push(P);
  }
  const wr = (a) => a - 2 * PI * Math.round(a / (2 * PI)),
    X = (i, k) => r[i * 6 + k] / 1000,
    Y = (i) => r[i * 6 + 5] / 5000;
  /* vitesse dans le repère du joueur, virage */
  const V = (B.v = new Float32Array(n * 2)),
    T = (B.t = new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const a = Math.max(deb[i], i - 1),
      b = Math.min(fin[i], i + 1),
      dt = (b - a) / 30 || 1,
      vx = (X(b, 3) - X(a, 3)) / dt,
      vz = (X(b, 4) - X(a, 4)) / dt,
      y = Y(i),
      c = Math.cos(y),
      s = Math.sin(y);
    V[i * 2] = vx * c - vz * s;
    V[i * 2 + 1] = vx * s + vz * c;
    T[i] = wr(Y(b) - Y(a)) / dt;
  }
  for (let i = 0; i < n; i++) {
    const o = i * NF,
      y = Y(i),
      c = Math.cos(y),
      s = Math.sin(y);
    H3.forEach((h, k) => {
      const j = Math.min(fin[i], i + h),
        ex = (i + h - j) / 30;
      let px = X(j, 3) - X(i, 3),
        pz = X(j, 4) - X(i, 4),
        yj = Y(j);
      if (ex) {
        const cj = Math.cos(yj),
          sj = Math.sin(yj),
          vx = V[j * 2] * cj + V[j * 2 + 1] * sj,
          vz = -V[j * 2] * sj + V[j * 2 + 1] * cj;
        px += vx * ex;
        pz += vz * ex;
        yj += T[j] * ex * 0.5;
      }
      F[o + k * 2] = px * c - pz * s;
      F[o + k * 2 + 1] = px * s + pz * c;
      const d = wr(yj - y);
      F[o + 6 + k * 2] = Math.sin(d);
      F[o + 7 + k * 2] = Math.cos(d);
    });
    pied.forEach((P, m) => {
      const a = Math.max(deb[i], i - 1),
        b = Math.min(fin[i], i + 1),
        dt = (b - a) / 30 || 1;
      for (let k = 0; k < 3; k++) {
        F[o + 12 + m * 3 + k] = P[i * 3 + k];
        F[o + 18 + m * 3 + k] = (P[b * 3 + k] - P[a * 3 + k]) / dt;
      }
    });
    F[o + 24] = V[i * 2];
    F[o + 25] = V[i * 2 + 1];
  }
  /* mise à l'échelle : un écart-type commun par groupe, puis un poids */
  const G = [
      [0, 2, 1.5],
      [2, 4, 1.6],
      [4, 6, 1.6],
      [6, 12, 1.7],
      [12, 18, 0.95],
      [18, 24, 0.75],
      [24, 26, 1.4],
    ],
    W = (B.w = new Float32Array(NF));
  for (const [a, b, w] of G) {
    let v = 0;
    for (let k = a; k < b; k++) {
      let m = 0,
        s = 0;
      for (let i = 0; i < n; i++) {
        m += F[i * NF + k];
        s += F[i * NF + k] ** 2;
      }
      v += s / n - (m / n) ** 2;
    }
    const e = w / Math.sqrt((v / (b - a)) * (b - a) + 1e-6);
    for (let k = a; k < b; k++) W[k] = e;
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < NF; k++) F[i * NF + k] *= W[k];
}
/* miroir d'un vecteur de traits : x change de signe, pieds échangés */
const MI = [...Array(NF).keys()],
  MS = new Float32Array(NF).fill(1);
for (const k of [0, 2, 4, 6, 8, 10, 12, 15, 18, 21, 24]) MS[k] = -1;
for (const b of [12, 18])
  for (let k = 0; k < 3; k++) {
    MI[b + k] = b + 3 + k;
    MI[b + 3 + k] = b + k;
  }
/* coût ajouté aux extraits quand l'allure est régulière ; plus fort de côté, où seuls les cycles gardent les pieds au sol */
const STABLE = 0.6;
const STABLE_COTE = 6;
export class Marche {
  constructor(B) {
    this.B = B;
    const n = B.nb * 4;
    this.i = -1;
    this.u = 0;
    this.m = false;
    this.t = Math.random() * 0.1;
    this.Q = new Float32Array(n);
    this.P = new Float32Array(n);
    this.O = new Float32Array(n);
    for (let k = 3; k < n; k += 4) this.O[k] = 1;
    this.ob = [0, 0, 0];
    this.b = [0, 0, 0];
    this.w = 0;
    this.rate = 1;
    this.q = new Float32Array(NF);
    this.qm = new Float32Array(NF);
    this.nt = 0;
    this.lib = 9;
  }
  /* d : vitesse (x,z) et vitesse voulue, dans le repère du joueur ; virage voulu : angle entre le regard et la direction visée, par horizon */
  trajet(d) {
    const q = this.q,
      W = this.B.w,
      tau = 0.22;
    let x = 0,
      z = 0;
    H3.forEach((h, k) => {
      const t = h / 30,
        e = Math.exp(-t / tau);
      q[k * 2] = (d.wx * t + (d.vx - d.wx) * tau * (1 - e)) * W[k * 2];
      q[k * 2 + 1] = (d.wz * t + (d.vz - d.wz) * tau * (1 - e)) * W[k * 2 + 1];
      const a = cl(d.dy * (1 - Math.exp(-t / 0.16)), -2.6, 2.6);
      q[6 + k * 2] = Math.sin(a) * W[6];
      q[7 + k * 2] = Math.cos(a) * W[6];
    });
    q[24] = d.vx * W[24];
    q[25] = d.vz * W[25];
  }
  cherche(force) {
    const B = this.B,
      F = B.f,
      q = this.q,
      qm = this.qm,
      n = B.n,
      i0 = this.i < 0 ? 0 : Math.min(B.fin[this.i], Math.round(this.i + this.u));
    /* pose en cours, telle qu'affichée */
    if (this.i >= 0) for (let k = 12; k < 24; k++) q[k] = this.m ? F[i0 * NF + MI[k]] * MS[k] : F[i0 * NF + k];
    for (let k = 0; k < NF; k++) qm[k] = q[MI[k]] * MS[k];
    const deb = this.i < 0,
      cout = (i, Q, mx) => {
        const o = i * NF;
        let c = 0;
        for (let k = 0; k < 12; k++) {
          const e = F[o + k] - Q[k];
          c += e * e;
        }
        let e = F[o + 24] - Q[24];
        c += e * e;
        e = F[o + 25] - Q[25];
        c += e * e;
        if (c >= mx || deb) return c;
        for (let k = 12; k < 24; k++) {
          const e = F[o + k] - Q[k];
          c += e * e;
        }
        return c;
      };
    let bc = 1e9,
      bi = -1,
      bm = false;
    if (this.i >= 0 && !force) {
      const r = B.fin[this.i] - i0;
      if (r > 4) bc = cout(i0, this.m ? qm : q, 1e9) * 0.72 - 0.25;
    }
    this.cc = bc;
    /* allure régulière : on préfère une vraie foulée à un extrait ; un extrait ne revient jamais en arrière, sinon le joueur se fige et glisse */
    const cyc = B.cyc,
      regulier = this.stable ? (this.cote ? STABLE_COTE : STABLE) : 0,
      ici = this.i >= 0 && !cyc[i0] ? B.cd[i0] : -1,
      passe = this.tq > 0 ? this.quitte : -1;
    if (bi < 0 && bc < 1e9 && !cyc[i0]) bc += regulier;
    const vois = (i) => {
      const k = B.cd[i];
      if ((k === ici && i <= i0) || k === passe) return;
      const p = cyc[i] ? 0 : regulier;
      let c = cout(i, q, bc - p) + p;
      if (c < bc) {
        bc = c;
        bi = i;
        bm = false;
      }
      c = cout(i, qm, bc - p) + p;
      if (c < bc) {
        bc = c;
        bi = i;
        bm = true;
      }
    };
    /* une image sur trois, puis les voisines de la meilleure */
    for (let i = 0; i < n; i += 3) {
      if (B.fin[i] - i < 7) {
        i = B.fin[i] - 2;
        continue;
      }
      vois(i);
    }
    if (bi >= 0) {
      const b = bi;
      for (const k of [-2, -1, 1, 2]) if (b + k >= B.deb[b] && B.fin[b] - b - k >= 7) vois(b + k);
    }
    this.c = bc;
    if (bi < 0 || (!force && bm === this.m && B.cd[bi] === B.cd[i0] && Math.abs(bi - i0) < 7 && this.i >= 0)) return;
    if (ici >= 0 && B.cd[bi] !== ici) {
      this.quitte = ici;
      this.tq = 1;
    }
    this.saut(bi, bm);
  }
  saut(i, m) {
    this.ech(this.P);
    const p = this.b.slice(),
      a = this.i < 0; /* décalage affiché actuel + nouvelle pose */
    const Q = this.Q,
      O = this.O;
    this.i = i;
    this.u = 0;
    this.m = m;
    this.nt++;
    this.lib = 0;
    this.ech(Q);
    if (!a) {
      const P = this.P;
      for (let k = 0; k < Q.length; k += 4) {
        /* ancien affiché (O*P) puis O' = affiché * inverse(Q) */ const x = this.A ? this.A[k] : P[k],
          y = this.A ? this.A[k + 1] : P[k + 1],
          z = this.A ? this.A[k + 2] : P[k + 2],
          v = this.A ? this.A[k + 3] : P[k + 3],
          a = -Q[k],
          b = -Q[k + 1],
          c = -Q[k + 2],
          d = Q[k + 3];
        let e = v * a + x * d + y * c - z * b,
          f = v * b - x * c + y * d + z * a,
          g = v * c + x * b - y * a + z * d,
          h = v * d - x * a - y * b - z * c;
        if (h < 0) {
          e = -e;
          f = -f;
          g = -g;
          h = -h;
        }
        O[k] = e;
        O[k + 1] = f;
        O[k + 2] = g;
        O[k + 3] = h;
      }
      for (let k = 0; k < 3; k++) this.ob[k] = (this.ab ? this.ab[k] : p[k]) - this.b[k];
      this.w = 1;
    }
  }
  /* pose brute de la base à l'instant courant, miroir compris */
  ech(Q) {
    const B = this.B,
      { q, r, nb, ord, mir } = B,
      i = Math.max(0, this.i),
      j = Math.min(B.fin[i], i + 1),
      u = j > i ? this.u : 0,
      s = 1 / 32767;
    for (let k = 0; k < nb; k++) {
      const g = ord[k],
        b = this.m ? mir[g] : g,
        o = (i * nb + b) * 4,
        p = (j * nb + b) * 4,
        d = k * 4;
      let x = q[o] + (q[p] - q[o]) * u,
        y = q[o + 1] + (q[p + 1] - q[o + 1]) * u,
        z = q[o + 2] + (q[p + 2] - q[o + 2]) * u,
        w = q[o + 3] + (q[p + 3] - q[o + 3]) * u;
      const l = 1 / Math.hypot(x, y, z, w);
      if (this.m) {
        y = -y;
        z = -z;
      }
      Q[d] = x * l;
      Q[d + 1] = y * l;
      Q[d + 2] = z * l;
      Q[d + 3] = w * l;
    }
    for (let k = 0; k < 3; k++) this.b[k] = (r[i * 6 + k] + (r[j * 6 + k] - r[i * 6 + k]) * u) / 1000;
    if (this.m) this.b[0] = -this.b[0];
  }
  /* nom de la capture jouée */
  prise() {
    return this.i < 0 ? '' : this.B.clips[this.B.cd[this.i]].f;
  }
  /* avance de dt ; rend la pose A (quaternions) et ab (bassin). d.lon : longueur de jambe relative */
  pas(d, dt) {
    const B = this.B;
    this.trajet(d);
    this.lib += dt;
    this.tq = Math.max(0, (this.tq || 0) - dt);
    this.stable = Math.hypot(d.wx - d.vx, d.wz - d.vz) < 0.5 && Math.abs(d.dy) < 0.2;
    this.cote = Math.abs(d.vx) > 0.8 && Math.abs(d.vx) > Math.abs(d.vz);
    if (this.i < 0) this.cherche(true);
    else {
      const i = this.i,
        vc = Math.hypot(B.v[i * 2], B.v[i * 2 + 1]),
        vd = Math.hypot(d.vx, d.vz),
        r = vc > 0.5 && vd > 0.4 ? cl(vd / vc, B.cyc[i] ? 0.55 : 0.72, 1.35) : vd < 0.4 && vc > 0.6 ? 0.8 : 1;
      this.rate += (r - this.rate) * (1 - Math.exp(-10 * dt));
      this.u += dt * 30 * this.rate * (d.cad || 1);
      while (this.u >= 1) {
        if (this.i < B.fin[this.i]) {
          this.i++;
          this.u--;
        } else {
          this.u = 1;
          break;
        }
      }
      const reste = B.fin[this.i] - this.i - this.u,
        ch = Math.abs(d.wx - (this.dx || 0)) + Math.abs(d.wz - (this.dz || 0)) + Math.abs(d.dy - (this.dd || 0)) * 2;
      this.t -= dt;
      if (reste < 2.5 || this.t <= 0 || (ch > 2.2 && this.lib > 0.12)) {
        if ((reste < 2.5 && this.lib > 0.05) || this.lib > 0.14) this.cherche(reste < 2.5);
        this.t = 0.15 + Math.random() * 0.04;
        this.dx = d.wx;
        this.dz = d.wz;
        this.dd = d.dy;
      }
    }
    this.ech(this.Q);
    const Q = this.Q,
      O = this.O,
      A = (this.A = this.A || new Float32Array(Q.length));
    this.w *= Math.exp(-dt / 0.085);
    const w = this.w < 0.004 ? 0 : this.w;
    if (!w) A.set(Q);
    else
      for (let k = 0; k < Q.length; k += 4) {
        let x = O[k] * w,
          y = O[k + 1] * w,
          z = O[k + 2] * w,
          v = 1 - w + O[k + 3] * w;
        const l = 1 / Math.hypot(x, y, z, v);
        x *= l;
        y *= l;
        z *= l;
        v *= l;
        const a = Q[k],
          b = Q[k + 1],
          c = Q[k + 2],
          e = Q[k + 3];
        A[k] = v * a + x * e + y * c - z * b;
        A[k + 1] = v * b - x * c + y * e + z * a;
        A[k + 2] = v * c + x * b - y * a + z * e;
        A[k + 3] = v * e - x * a - y * b - z * c;
      }
    const ab = (this.ab = this.ab || [0, 0, 0]);
    for (let k = 0; k < 3; k++) ab[k] = this.b[k] + this.ob[k] * w;
    return A;
  }
}
