/* Mains. */
import * as THREE from 'three';
import { BI } from './donnees.js';

/* Mains détendues : le modèle arrive les doigts à demi fermés, on les rouvre un peu. Trois articulations, rotation progressive autour de l'axe des phalanges. */
/* Main gauche : copie en miroir de la droite, sommet à sommet (l'originale avait les doigts pliés à l'envers). */
const MIROIR =
  't3.8k,t4.jc,t5.ja,t6.8l,t7.j9,t8.8o,t9.j8,ta.8q,tb.8s,tc.j6,td.8u,te.8x,tf.8w,tg.8v,th.8y,ti.8z,tj.90,tk.91,tl.92,tm.93,tn.94,to.95,tp.96,tq.97,tr.98,ts.hc,tt.9a,tu.a4,tv.9c,tw.a2,tx.9e,ty.9f,tz.9g,u0.9n,u1.9o,u2.9j,u3.9s,u4.9l,u5.9m,u6.9p,u7.9o,u8.9n,u9.9r,ua.9j,ub.9t,uc.9s,ud.9v,ue.9l,uf.9w,ug.9x,uh.9y,ui.9z,uj.a0,uk.a2,ul.9e,um.9c,un.a4,uo.9a,up.a6,uq.a9,ur.a8,us.a7,ut.aa,uu.ab,uv.ac,uw.ad,ux.ae,uy.af,uz.ag,v0.ah,v1.ai,v2.aj,v3.ak,v4.al,v5.am,v6.an,v7.ao,v8.b2,v9.b4,va.ar,vb.ak,vc.al,vd.as,ve.am,vf.av,vg.an,vh.ax,vi.ao,vj.az,vk.b2,vl.b1,vm.b4,vn.b3,vo.b5,vp.b6,vq.b7,vr.b8,vs.b9,vt.ba,vu.bb,vv.bp,vw.bd,vx.be,vy.bf,vz.bg,w0.bh,w1.bi,w2.bh,w3.bi,w4.bg,w5.bf,w6.be,w7.bd,w8.bp,w9.bq,wa.bt,wb.bs,wc.br,wd.bv,we.bu,wf.bw,wg.bx,wh.bz,wi.by,wj.c0,wk.c1,wl.c2,wm.c3,wn.c4,wo.c5,wp.c6,wq.cp,wr.c8,ws.ct,wt.cv,wu.cb,wv.cc,ww.cd,wx.ce,wy.d7,wz.d8,x0.ch,x1.ci,x2.cl,x3.c5,x4.c4,x5.cm,x6.c6,x7.co,x8.cp,x9.cq,xa.c8,xb.cs,xc.ct,xd.cu,xe.cv,xf.cw,xg.cx,xh.cy,xi.cz,xj.d0,xk.d1,xl.d2,xm.cc,xn.cb,xo.cd,xp.ce,xq.d7,xr.d8,xs.ch,xt.da,xu.dd,xv.dc,xw.db,xx.de,xy.df,xz.dg,y0.dh,y1.di,y2.dj,y3.dk,y4.dl,y5.dm,y6.dn,y7.do,y8.dr,y9.dq,ya.dp,yb.ds,yc.dt,yd.du,ye.dv,yf.dw,yg.dx,yh.dy,yi.dz,yj.e0,yk.e1,yl.e2,ym.e3,yn.f3,yo.f4,yp.e6,yq.e7,yr.f7,ys.ej,yt.ea,yu.eb,yv.en,yw.ed,yx.ee,yy.et,yz.eg,z0.ej,z1.ea,z2.eh,z3.ek,z4.eb,z5.em,z6.en,z7.eo,z8.ed,z9.eq,za.ee,zb.es,zc.et,zd.eu,ze.ev,zf.ew,zg.ex,zh.ey,zi.ez,zj.f0,zk.e2,zl.e3,zm.f3,zn.f4,zo.e6,zp.e7,zq.f7,zr.f8,zs.f9,zt.fa,zu.fb,zv.fc,zw.fd,zx.fe,zy.ff,zz.fg,100.g2,101.fi,102.g4,103.g5,104.fl,105.fm,106.fn,107.fo,108.fp,109.fq,10a.fr,10b.fs,10c.ft,10d.fu,10e.fv,10f.fw,10g.fx,10h.fy,10i.fz,10j.g2,10k.fi,10l.g4,10m.g5,10n.fl,10o.g7,10p.j4,10q.g8,10r.ga,10s.gb,111.gk,112.gu,113.gm,114.gs,115.go,116.gq,117.gq,118.gr,119.gs,11a.gt,11b.gu,11c.gv,11d.gw,11e.gx,11f.hd,11g.gz,11h.h0,11i.h1,11j.h2,11k.h3,11l.h4,11m.h5,11n.h6,11o.h7,11p.gw,11q.h8,11r.ha,11s.hd,11t.hc,11u.98,11v.he,11w.9g,11x.9f,11y.hf,11z.hi,120.hj,121.hf,122.hl,123.jb,124.hn,125.hv,126.hp,127.hq,128.hr,129.hs,12a.ht,12b.hu,12c.hv,12d.hw,12e.hx,12f.hy,12g.hz,12h.i0,12i.i1,12j.i2,12k.i3,12l.i4,12m.i5,12n.i6,12o.i8,12p.i8,12q.ic,12r.ia,12s.i5,12t.ic,13k.jb,13l.j4,13m.hj,13n.j6,13p.j8,13q.j9,13r.ja,13s.jb,13t.jc,13u.ja,13v.h6'
    .split(',')
    .map((x) => x.split('.').map((y) => parseInt(y, 36)));

function miroir(g, J) {
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    I = g.attributes.skinIndex.array,
    W = g.attributes.skinWeight.array,
    l = J[BI('LeftHand')],
    r = J[BI('RightHand')],
    H = BI('RightHand');
  for (const [a, b] of MIROIR) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (I[b * 4 + k] === H) w += W[b * 4 + k] / 255;
    const q = [l[0] - (P[b * 3] - r[0]), l[1] + P[b * 3 + 1] - r[1], l[2] + P[b * 3 + 2] - r[2]],
      m = [-N[b * 3], N[b * 3 + 1], N[b * 3 + 2]];
    for (let k = 0; k < 3; k++) {
      P[a * 3 + k] += (q[k] - P[a * 3 + k]) * w;
      N[a * 3 + k] += (m[k] - N[a * 3 + k]) * w;
    }
  }
}

function mains(g, J) {
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    ji = g.attributes.skinIndex.array,
    v = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    o = new THREE.Vector3();
  for (const S of ['Right']) {
    const b = BI(S + 'Hand'),
      w = new THREE.Vector3().fromArray(J[b]),
      l = [];
    for (let i = 0; i < P.length / 3; i++) if (ji[i * 4] === b) l.push(i);
    const d = w
        .clone()
        .sub(new THREE.Vector3().fromArray(J[BI(S + 'ForeArm')]))
        .normalize(),
      a = new THREE.Vector3();
    let n = 0,
      L = 0;
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      L = Math.max(L, v.dot(d));
    }
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      if (v.dot(d) > L * 0.72) {
        a.add(v);
        n++;
      }
    }
    a.normalize();
    /* pouce : partie large et proche du poignet ; paume = doigts x pouce (main gauche), l'inverse à droite */
    const t = new THREE.Vector3();
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      const s = v.dot(a);
      v.addScaledVector(a, -s);
      if (s > L * 0.3 && s < L * 0.6 && v.length() > L * 0.3) t.add(v);
    }
    t.normalize();
    const p = a
      .clone()
      .cross(t)
      .multiplyScalar(S === 'Left' ? 1 : -1)
      .normalize();
    J.paume = p;
    t.crossVectors(p, a)
      .multiplyScalar(S === 'Left' ? 1 : -1)
      .normalize();
    const ax = a.clone().cross(p).normalize(),
      J3 = [
        [0.5, -0.1],
        [0.69, -0.3],
        [0.84, -0.25],
      ];
    for (const i of l) {
      v.fromArray(P, i * 3).sub(w);
      const s = v.dot(a) / L,
        e = v.dot(t) / L;
      o.fromArray(N, i * 3);
      if ((e > 0.24 && s < 0.68) || e > 0.3) {
        const k = Math.min(1, Math.max(0, (e - 0.22) / 0.14));
        q.setFromAxisAngle(a, (S === 'Left' ? 1 : -1) * 0.3 * k);
        v.applyQuaternion(q);
        o.applyQuaternion(q);
      } else
        for (let k = 2; k >= 0; k--) {
          const [c, g0] = J3[k],
            c1 = c - Math.max(0, -e - 0.05) * 0.3,
            f = Math.min(1, Math.max(0, (s - c1 + 0.05) / 0.1));
          if (!f) continue;
          q.setFromAxisAngle(ax, g0 * f * f * (3 - 2 * f));
          v.addScaledVector(a, -c1 * L);
          v.applyQuaternion(q);
          v.addScaledVector(a, c1 * L);
          o.applyQuaternion(q);
        }
      v.add(w).toArray(P, i * 3);
      o.toArray(N, i * 3);
    }
  }
}

export { mains, miroir };
