/* Vol du ballon, montants et filets. */
import { P, clamp, ev } from './base.js';
import { _b } from './passes.js';
import { sol } from './sol.js';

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
        e = clamp(0.66 - 0.011 * n, 0.5, 0.64) * sol.REBOND,
        k =
          h > 0.1
            ? Math.max(
                0,
                1 -
                  (Math.min(0.55 * (1 + e) * n, h * 0.27 * (1 - 0.6 * Math.min(1, (b.top || 0) / 60))) *
                    sol.FREIN_REBOND) /
                    h,
              )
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
        const n = Math.max(0, h - (sol.ROULEMENT + 0.02 * h) * dt) / h;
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
  const a = sol.ROULEMENT_PREVU,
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

export { _h, _o, brake, filetDehors, intercept, montants, predict, stepBall };
