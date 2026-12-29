/* L'effort ressenti : balancement de la caméra en sprint, flou de vitesse, vue brouillée du joueur à bout de souffle. */
import * as THREE from 'three';

const FOULEE_HZ = 3.1; // pas par seconde en sprint
const SOUFFLE_HZ = 0.55; // respirations par seconde, épuisé
const BALANCE_SPRINT = 0.0085; // rad, pour un champ de 45° : la secousse garde la même taille à l'écran avec un zoom
const ROULIS_SPRINT = 0.006; // rad
const BALANCE_FATIGUE = 0.011; // rad
const CHAMP_REF = 45; // degrés
const SEUIL_VISIBLE = 0.04; // au-dessous, aucun flou n'est dessiné

/* Balancement appliqué après la visée de la caméra. sprint, fatigue : 0 à 1. */
export function balance(camera, t, sprint, fatigue) {
  const zoom = camera.fov / CHAMP_REF;
  const pas = t * FOULEE_HZ * Math.PI;
  const souffle = t * SOUFFLE_HZ * 2 * Math.PI;
  const haut = BALANCE_SPRINT * sprint * Math.abs(Math.sin(pas)) + BALANCE_FATIGUE * fatigue * Math.sin(souffle);
  const cote =
    BALANCE_SPRINT * 0.7 * sprint * Math.cos(pas) + BALANCE_FATIGUE * 0.6 * fatigue * Math.sin(souffle * 0.5);
  camera.rotateX(haut * zoom);
  camera.rotateY(cote * zoom);
  camera.rotateZ((ROULIS_SPRINT * sprint * Math.cos(pas) + 0.006 * fatigue * Math.sin(souffle * 0.5)) * zoom);
}

/* L'image précédente revient par-dessus la nouvelle. En sprint : sur les bords, étirée depuis le centre, qui reste net.
   Épuisé : sur toute l'image, légèrement étalée, plus forte à chaque respiration. */
const IMAGE = `
  uniform sampler2D p;
  uniform float k, f;
  uniform vec2 px;
  varying vec2 u;
  void main() {
    vec2 c = u - .5;
    float r = length(c) * 2.;
    vec2 q = .5 + c * (1. - .034 * k);
    vec2 e = px * (1. + 2.5 * f) * step(.001, f);
    vec3 i = texture2D(p, q).rgb * .28;
    i += (texture2D(p, q + e).rgb + texture2D(p, q - e).rgb) * .18;
    i += (texture2D(p, q + vec2(e.x, -e.y)).rgb + texture2D(p, q - vec2(e.x, -e.y)).rgb) * .18;
    float bord = smoothstep(.4, 1.15, r) * k * .86;
    float voile = f * mix(.5, .8, smoothstep(.15, 1., r));
    gl_FragColor = vec4(i, max(bord, voile));
  }`;

export function creerFlou(R) {
  let copie = null;
  let prete = false;
  const taille = new THREE.Vector2();
  const matiere = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { p: { value: null }, k: { value: 0 }, f: { value: 0 }, px: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: IMAGE,
  });
  const scene = new THREE.Scene();
  const oeil = new THREE.Camera();
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matiere);
  plan.frustumCulled = false;
  scene.add(plan);

  function prepare() {
    R.getDrawingBufferSize(taille);
    if (copie && copie.image.width === taille.x && copie.image.height === taille.y) return;
    if (copie) copie.dispose();
    copie = new THREE.FramebufferTexture(taille.x, taille.y);
    copie.minFilter = copie.magFilter = THREE.LinearFilter;
    matiere.uniforms.px.value.set(1.5 / taille.x, 1.5 / taille.y);
    prete = false;
  }

  /* permis : faux si le téléphone peine ou si les effets sont coupés */
  return (sprint, fatigue, permis) => {
    if (!permis || Math.max(sprint, fatigue) < SEUIL_VISIBLE) {
      prete = false;
      return;
    }
    prepare();
    if (prete) {
      matiere.uniforms.p.value = copie;
      matiere.uniforms.k.value = sprint;
      matiere.uniforms.f.value = fatigue;
      const efface = R.autoClear;
      R.autoClear = false;
      R.render(scene, oeil);
      R.autoClear = efface;
    }
    R.copyFramebufferToTexture(copie);
    prete = true;
  };
}
