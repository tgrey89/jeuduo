/* Repérage du visage. Entrée : image, canvas ou vidéo. Sortie : 478 points [x,y,z] en pixels de l'image (z vers le fond), et la pose de la tête.
   Moteur : MediaPipe Face Landmarker 0.10.14 (Google, Apache 2.0), exécuté dans la page : aucune image ne sort de l'appareil. */
const ici = new URL('.', import.meta.url).href;
let pret = null;
/* Fichier compressé, rangé en texte ; `suivi` reçoit les octets lus. */
export async function charge(nom, suivi) {
  const r = await fetch(ici + nom);
  if (!r.ok) throw Error('téléchargement');
  const l = r.body.getReader(),
    m = [];
  for (;;) {
    const { done, value } = await l.read();
    if (done) break;
    m.push(value);
    suivi(value.length);
  }
  const t = atob(JSON.parse(await new Blob(m).text()).base64),
    u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
  return new Uint8Array(
    await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  );
}
/* Rend la mémoire du moteur (plus de 100 Mo). À appeler avant de fabriquer le visage : un téléphone n'a pas la place
   pour les deux, il relance la page. Le prochain scan le rouvre. */
export async function fermer() {
  const ouvert = pret;
  pret = null;
  if (ouvert) (await ouvert.catch(() => null))?.fermer();
}
export const POIDS = 7.8e6;
export function ouvrir(suivi = () => {}) {
  return (pret =
    pret ||
    (async () => {
      let n = 0;
      const s = (k) => suivi(Math.min(1, (n += k) / POIDS));
      const [V, wasm, modele] = await Promise.all([
        import('./vision.js'),
        charge('moteur.json', s),
        charge('modele.json', s),
      ]);
      self.Module = { wasmBinary: wasm.buffer };
      const dessin = document.createElement('canvas');
      const f = await V.FaceLandmarker.createFromOptions(
        { wasmLoaderPath: ici + 'moteur.js', wasmBinaryPath: ici + 'moteur.wasm' },
        {
          baseOptions: { modelAssetBuffer: modele, delegate: 'CPU' },
          canvas: dessin,
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.5,
        },
      );
      return {
        fermer() {
          f.close();
          /* son contexte graphique aussi : Safari en permet peu, et finit par couper celui du jeu */
          const g = dessin.getContext('webgl2') || dessin.getContext('webgl');
          g?.getExtension('WEBGL_lose_context')?.loseContext();
          dessin.width = dessin.height = 1;
        },
        voir(img) {
          const w = img.videoWidth || img.naturalWidth || img.width,
            h = img.videoHeight || img.naturalHeight || img.height,
            r = f.detect(img).faceLandmarks[0];
          if (!r) return null;
          const p = new Float32Array(478 * 3);
          r.forEach((q, i) => {
            p[i * 3] = q.x * w;
            p[i * 3 + 1] = q.y * h;
            p[i * 3 + 2] = q.z * w;
          });
          return { p, w, h, ...pose(p) };
        },
      };
    })().catch((e) => {
      pret = null;
      throw e;
    }));
}
/* Orientation : axes de la tête tirés des tempes (234, 454), du front (10) et du menton (152). Lacet positif : le visage part vers la droite de l'image. */
export function pose(p) {
  const v = (a, b) => [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]],
    n = (a) => {
      const l = Math.hypot(...a);
      return a.map((x) => x / l);
    },
    X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const x = n(v(234, 454)),
    y0 = n(v(10, 152)),
    z = n(X(x, y0)),
    y = X(z, x);
  return {
    lacet: Math.atan2(-z[0], z[2]) * 57.3,
    tangage: Math.atan2(z[1], z[2]) * 57.3,
    roulis: Math.atan2(x[1], x[0]) * 57.3,
    taille: Math.hypot(...v(10, 152)),
    axes: [x, y, z],
  };
}
