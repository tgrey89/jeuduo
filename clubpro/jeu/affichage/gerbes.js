/* Eau soulevée sur terrain mouillé : ballon qui roule, frappe ou rebondit, pieds en pleine course, tacles glissés.
   Tout se déduit des positions affichées : le ralenti en profite sans rien enregistrer de plus. */
import * as THREE from 'three';
import { GERBES } from '../reglages/meteo.js';

const G = GERBES;
const entre = (a, b) => a + Math.random() * (b - a);
const PAS_MAX_M = 2; // au-delà, le ballon a été replacé : ce n'est pas un mouvement

const VS = `
attribute float vie,grosseur;uniform float taille;varying float vA;
void main(){
  vec4 q=viewMatrix*vec4(position,1.);
  vA=vie;
  gl_PointSize=vie>0.?clamp(taille*grosseur/-q.z,1.2,12.):0.;
  gl_Position=vie>0.?projectionMatrix*q:vec4(0.,0.,2.,1.);
}`;
const FS = `
uniform vec3 clarte;varying float vA;
void main(){
  float a=smoothstep(.5,.15,length(gl_PointCoord-.5));
  gl_FragColor=vec4(clarte,a*min(1.,vA*2.5)*.55);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function creerGerbes(scene) {
  const n = G.GOUTTES;
  const places = new Float32Array(n * 3);
  const vitesses = new Float32Array(n * 3);
  const vies = new Float32Array(n); // part de vie restante, 0 : libre
  const forme = new THREE.BufferGeometry();
  forme.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  forme.setAttribute('vie', new THREE.BufferAttribute(vies, 1).setUsage(THREE.DynamicDrawUsage));
  /* surtout des petites gouttes, quelques grosses */
  const grosseurs = Float32Array.from({ length: n }, () => 0.25 + 0.75 * Math.random() ** 3);
  forme.setAttribute('grosseur', new THREE.BufferAttribute(grosseurs, 1));
  const uniforms = { taille: { value: 10 }, clarte: { value: new THREE.Color() } };
  const matiere = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(forme, matiere);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 4;
  scene.add(points);

  const avant = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  let mouille = false;
  let permis = true;
  let suivante = 0;

  /* vx, vz : élan donné à l'eau ; haut : force vers le haut, m/s */
  function lance(x, z, vx, vz, haut) {
    const i = suivante;
    suivante = (suivante + 1) % n;
    places.set([x + entre(-0.06, 0.06), 0.02, z + entre(-0.06, 0.06)], i * 3);
    vitesses.set([vx + entre(-0.9, 0.9), entre(0.4, 1) * haut, vz + entre(-0.9, 0.9)], i * 3);
    vies[i] = 1;
  }
  /* un nombre moyen, pas forcément entier, de gouttes */
  function gerbe(moyenne, ...depart) {
    let reste = moyenne;
    while (reste > Math.random()) {
      lance(...depart);
      reste--;
    }
  }

  function ballon(b, dt) {
    const d = Math.hypot(b.x - avant.x, b.z - avant.z);
    const [vx, vy, vz] = [(b.x - avant.x) / dt, (b.y - avant.y) / dt, (b.z - avant.z) / dt];
    const v = Math.hypot(vx, vz);
    if (d < PAS_MAX_M && b.y < G.RAS_M) {
      const choc = Math.hypot(vx - avant.vx, vy - avant.vy, vz - avant.vz);
      if (choc > G.CHOC_MS) gerbe(G.CHOC, b.x, b.z, vx * 0.18, vz * 0.18, 2.6);
      else if (v > G.BALLON_MS) gerbe(d * G.BALLON_PAR_M, b.x, b.z, vx * 0.25, vz * 0.25, 1.7);
    }
    Object.assign(avant, { x: b.x, y: b.y, z: b.z, vx, vy, vz });
  }

  function joueurs(liste, dt) {
    for (const p of liste) {
      const v = Math.hypot(p.vx || 0, p.vz || 0);
      if (p.slide && v > 1) gerbe(v * dt * G.GLISSADE_PAR_M, p.x, p.z, p.vx * 0.55, p.vz * 0.55, 1.8);
      else if (v > G.COURSE_MS) gerbe(v * dt * G.COURSE_PAR_M, p.x, p.z, -p.vx * 0.12, -p.vz * 0.12, 1.5);
    }
  }

  function tombe(dt) {
    for (let i = 0; i < n; i++) {
      if (vies[i] <= 0) continue;
      const k = i * 3;
      vitesses[k + 1] -= G.POIDS * dt;
      for (let c = 0; c < 3; c++) places[k + c] += vitesses[k + c] * dt;
      vies[i] = places[k + 1] < 0 ? 0 : Math.max(0, vies[i] - dt / G.VIE_S);
    }
    forme.attributes.position.needsUpdate = true;
    forme.attributes.vie.needsUpdate = true;
  }

  return {
    regler(oui, couleur) {
      mouille = oui;
      uniforms.clarte.value.setRGB(...couleur);
      points.visible = mouille && permis;
      vies.fill(0);
    },
    alleger(garde) {
      permis = garde > 0.5;
      points.visible = mouille && permis;
    },
    /* dt : 0 quand le jeu est arrêté ; hauteurImage : en points d'écran */
    image(dt, b, liste, camera, hauteurImage) {
      if (!points.visible || dt <= 0) return;
      uniforms.taille.value = (G.TAILLE_M * hauteurImage) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      ballon(b, dt);
      joueurs(liste, dt);
      tombe(dt);
    },
  };
}
