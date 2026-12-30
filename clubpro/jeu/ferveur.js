/* Couleurs des supporters : bâches au pied des tribunes, drapeaux agités et grand voile déployé avant le match. */
import * as THREE from 'three';
import { canvas, tirage } from './atelier.js';
import { peindreBlason } from './blasons.js';
import { VIRAGE, VISITEUR } from './tribunes.js';
import { MARCHE, PIED, PROFONDEUR } from './toits.js';

const POLICE = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
const DRAPEAUX = { [VIRAGE]: 30, [VISITEUR]: 8 };
const DRAPEAU = [1.9, 1.25]; // m
const BACHE = [12, 1.15]; // m
const VOILE_LARGEUR = 34; // m
const VOILE_S = 9; // s, durée du voile, montée et descente comprises
const VOILE_MONTE_S = 1.6;
const AU_DESSUS = 1.75; // m entre la marche et le voile, tenu à bout de bras
const LUMIERE = 0.62; // la nuit, un tissu n'est jamais blanc pur

const clair = (hex) => {
  const c = new THREE.Color(hex);
  return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
};
const lisible = (fond, a, b) => (Math.abs(clair(fond) - clair(a)) > Math.abs(clair(fond) - clair(b)) ? a : b);
const encre = ({ shirt, mot }) => lisible(shirt, mot, clair(shirt) > 0.3 ? '#17181f' : '#f4f5f7');

function texture(toile) {
  const t = new THREE.CanvasTexture(toile);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ecris(g, texte, x, y, taille, largeurMax) {
  g.font = `800 ${taille}px ${POLICE}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texte, x, y, largeurMax);
}

/* ----- bâches ----- */
function toileBache(club, texte, inverse) {
  const [toile, g] = canvas(1024, 98);
  const { shirt, mot } = club.kit;
  const fond = inverse ? mot : shirt;
  g.fillStyle = fond;
  g.fillRect(0, 0, 1024, 98);
  g.fillStyle = inverse ? shirt : mot;
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 91, 1024, 7);
  peindreBlason(g, club, 62, 49, 74);
  peindreBlason(g, club, 962, 49, 74);
  g.fillStyle = inverse ? lisible(mot, shirt, clair(mot) > 0.3 ? '#17181f' : '#f4f5f7') : encre(club.kit);
  ecris(g, texte.toUpperCase(), 512, 52, 66, 780);
  return texture(toile);
}

function bache(groupe, club, texte, x, inverse) {
  const matiere = new THREE.MeshBasicMaterial({ map: toileBache(club, texte, inverse) });
  matiere.color.setScalar(LUMIERE);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(...BACHE), matiere);
  m.position.set(x, 1.32, 0.09);
  groupe.add(m);
}

function poserBaches(tribunes, hote, visiteur, partage) {
  const devise = hote.devise || 'Allez ' + hote.name;
  const { virage, visiteurs, gauche, droite } = tribunes;
  [hote.name, devise, 'Virage ' + hote.name, devise].forEach((t, i) =>
    bache(virage.groupe, hote, t, -20.4 + i * 13.6, i % 2 === 1),
  );
  const bout = partage ? visiteur : hote;
  bache(visiteurs.groupe, bout, bout.name, 6.8, false);
  bache(visiteurs.groupe, bout, bout.devise || 'Allez ' + bout.name, 20.4, true);
  bache(visiteurs.groupe, visiteur, visiteur.name, -20.4, false);
  for (const cote of [gauche, droite]) {
    const loin = cote === gauche ? 30 : -30; // côté virage
    bache(cote.groupe, hote, hote.name, loin, true);
    bache(cote.groupe, bout, bout.name, -loin, true);
  }
}

/* ----- drapeaux ----- */
function toileDrapeaux(clubs) {
  const [toile, g] = canvas(384, 128);
  clubs.forEach((club, i) => {
    const { shirt, mot } = club.kit;
    const x = i * 192;
    g.save();
    g.beginPath();
    g.rect(x, 0, 192, 128);
    g.clip();
    g.fillStyle = shirt;
    g.fillRect(x, 0, 192, 128);
    g.fillStyle = mot;
    g.fillRect(x, 0, 192, 26);
    g.fillRect(x, 102, 192, 26);
    peindreBlason(g, club, x + 96, 64, 72);
    g.restore();
  });
  return texture(toile);
}

const DRAPEAU_SOMMETS = `attribute vec4 place;attribute vec3 genre;uniform float t,ex,voile;varying vec2 vu;varying float vn;
void main(){
  float f=genre.y,s=t*(1.5+f*.6)+f*40.,bas=sin(s)*(.35+.5*ex);
  vec3 p=position;float l=p.x/${DRAPEAU[0].toFixed(2)};
  float onde=sin(l*7.-t*7.-f*30.)*.16*l;p.z+=onde;p.y+=.75+.12*onde;
  vn=.82+1.1*cos(l*7.-t*7.-f*30.)*.16;
  vec2 q=vec2(p.x*cos(bas)-p.y*sin(bas),p.x*sin(bas)+p.y*cos(bas));
  q*=1.-voile*step(genre.x,.5)*step(abs(place.x),${(VOILE_LARGEUR / 2 + DRAPEAU[0]).toFixed(1)});
  float a=place.w;vec3 w=vec3(q.x*cos(a)+p.z*sin(a),q.y,-q.x*sin(a)+p.z*cos(a))+place.xyz;
  vu=vec2((uv.x+genre.x)*.5,uv.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const DRAPEAU_POINTS = `uniform sampler2D map;varying vec2 vu;varying float vn;
void main(){
  gl_FragColor=vec4(texture2D(map,vu).rgb*vn*${LUMIERE},1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

/* `voile` (0 à 1) baisse les drapeaux qui seraient devant le grand voile. */
function drapeaux(arene, places, clubs, u, voile) {
  const hasard = tirage(57);
  const choisis = [];
  for (const camp of [VIRAGE, VISITEUR]) {
    const libres = places.filter((p) => p.camp === camp && p.y > PIED + 2 * MARCHE);
    for (let i = 0; i < DRAPEAUX[camp] && libres.length; i++)
      choisis.push(libres.splice((hasard() * libres.length) | 0, 1)[0]);
  }
  const plan = new THREE.PlaneGeometry(...DRAPEAU, 8, 1).translate(DRAPEAU[0] / 2, DRAPEAU[1] / 2, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plan.index;
  g.setAttribute('position', plan.attributes.position);
  g.setAttribute('uv', plan.attributes.uv);
  const place = choisis.flatMap((p) => [p.x, p.y + 0.7, p.z, p.tour]);
  const genre = choisis.flatMap((p) => [p.camp === VISITEUR ? 1 : 0, hasard(), 0]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('genre', new THREE.InstancedBufferAttribute(new Float32Array(genre), 3));
  g.instanceCount = choisis.length;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { map: { value: toileDrapeaux(clubs) }, voile, ...u },
      side: THREE.DoubleSide,
      vertexShader: DRAPEAU_SOMMETS,
      fragmentShader: DRAPEAU_POINTS,
    }),
  );
  m.frustumCulled = false;
  arene.add(m);
}

/* ----- grand voile ----- */
function toileVoile(club) {
  const [toile, g] = canvas(1024, 384);
  const { shirt, mot } = club.kit;
  g.fillStyle = shirt;
  g.fillRect(0, 0, 1024, 384);
  g.fillStyle = mot;
  for (const cote of [0, 1]) {
    g.save();
    if (cote) {
      g.translate(1024, 0);
      g.scale(-1, 1);
    }
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(i * 92, 384);
      g.lineTo(i * 92 + 46, 384);
      g.lineTo(i * 92 + 176, 0);
      g.lineTo(i * 92 + 130, 0);
      g.fill();
    }
    g.restore();
  }
  peindreBlason(g, club, 512, 140, 250);
  g.fillStyle = shirt;
  g.fillRect(212, 282, 600, 86);
  g.fillStyle = encre(club.kit);
  ecris(g, (club.devise || 'Allez ' + club.name).toUpperCase(), 512, 328, 76, 580);
  return texture(toile);
}

function grandVoile({ groupe, rangs }, club, deploye) {
  const couverts = Math.min(rangs - 1, 14);
  const longueur = couverts * Math.hypot(MARCHE, PROFONDEUR);
  const toile = new THREE.PlaneGeometry(VOILE_LARGEUR, longueur, 24, 8).translate(0, longueur / 2, 0);
  const matiere = new THREE.MeshBasicMaterial({ map: toileVoile(club), side: THREE.DoubleSide });
  matiere.color.setScalar(LUMIERE);
  const voile = new THREE.Mesh(toile, matiere);
  voile.position.set(0, PIED + AU_DESSUS, -0.3);
  voile.rotation.x = -(Math.PI / 2 - Math.atan2(MARCHE, PROFONDEUR));
  voile.visible = false;
  groupe.add(voile);
  const repos = toile.attributes.position.array.slice();
  let reste = 0;
  return {
    deployer() {
      reste = VOILE_S;
    },
    anime(dt, t) {
      reste = Math.max(0, reste - dt);
      voile.visible = reste > 0;
      deploye.value = 0;
      if (!voile.visible) return;
      const k = Math.min(1, reste / VOILE_MONTE_S, (VOILE_S - reste + dt) / VOILE_MONTE_S);
      deploye.value = k * k * (3 - 2 * k);
      voile.scale.y = Math.max(0.001, deploye.value);
      const p = toile.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.array[i * 3 + 2] = 0.16 * Math.sin(repos[i * 3] * 0.7 + t * 2.4) * Math.sin(repos[i * 3 + 1] * 0.6 + t * 1.7);
      p.needsUpdate = true;
    },
  };
}

/* hote, visiteur : { name, devise, kit, ab, id }. Rend { deployer, anime } pour le voile. */
export function poserCouleurs(arene, { tribunes, places }, hote, visiteur, u, partage) {
  poserBaches(tribunes, hote, visiteur, partage);
  const deploye = { value: 0 };
  drapeaux(arene, places, [hote, visiteur], u, deploye);
  return grandVoile(tribunes.virage, hote, deploye);
}
