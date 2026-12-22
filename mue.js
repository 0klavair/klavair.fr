// La mue : la coque coule d'une forme (et d'une matière) à l'autre, à partir du bord de l'écran, qui ne bouge pas.
//
// Toutes les coques sont « étoilées » autour de l'écran : sur chaque rayon il n'y a qu'un bord extérieur. On mesure
// ce bord sur les deux photos (256 rayons), puis pour chaque pixel on va chercher la matière au même endroit
// relatif (0 = bord de l'écran, 1 = bord de la coque) dans l'ancienne et la nouvelle photo.
'use strict';
const Mue = (() => {
  const C = 900, CX = 450, CY = 520, D = 330;  // repère commun : centre et diamètre de l'écran
  const RAYON_ECRAN = D / 2 * 1.02, ANGLES = 720;

  const toile = document.createElement('canvas');
  toile.width = toile.height = C;
  toile.className = 'mue';
  toile.style.cssText = 'position:absolute; z-index:4; pointer-events:none; display:none;';
  const gl = toile.getContext('webgl', { antialias:false });

  const programme = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 p; void main(){ p = vec2(a.x * .5 + .5, .5 - a.y * .5) * 900.; gl_Position = vec4(a, 0., 1.); }'],
    [gl.FRAGMENT_SHADER, `precision highp float; varying vec2 p; uniform sampler2D avant, apres, bords; uniform float t, front;
      const vec2 c = vec2(450., 520.); const float rs = ${RAYON_ECRAN.toFixed(1)};
      vec2 bord(float i){
        vec4 b = texture2D(bords, vec2(fract((i + .5) / ${ANGLES}.), .5));
        return vec2(b.r * 255. * 256. + b.g * 255., b.b * 255. * 256. + b.a * 255.) / 64.;
      }
      void main(){
        vec2 d = p - c; float r = length(d);
        if (r <= rs) { gl_FragColor = texture2D(apres, p / 900.); return; }        // l'écran reste en place
        float x = (atan(d.y, d.x) / 6.2831853 + .5) * ${ANGLES}. - .5;   // entre deux rayons mesurés : pas de dents de scie
        vec2 bb = mix(bord(floor(x)), bord(floor(x) + 1.), fract(x));
        float ra = bb.x, rb = bb.y;
        float rt = mix(ra, rb, t), u = (r - rs) / max(rt - rs, 1.);
        if (u > 1.015) discard;
        vec2 n = d / r;
        vec4 va = texture2D(avant, (c + n * (rs + u * (ra - rs))) / 900.), vb = texture2D(apres, (c + n * (rs + u * (rb - rs))) / 900.);
        float k = 1. - smoothstep(front - .16, front + .16, u);                    // la nouvelle matière part de l'écran
        vec4 v = mix(va, vb, k);
        float e = u - front, bande = exp(-pow(e * 7., 2.));                        // des bandes de couleur accompagnent le front
        float n3 = mod(floor(e * 17.), 3.);
        vec3 teinte = n3 < .5 ? vec3(0., .9, 1.) : n3 < 1.5 ? vec3(1., .17, .84) : vec3(1., .82, .25);
        v.rgb = mix(v.rgb, teinte * v.a, bande * .72);
        gl_FragColor = v;
      }`]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(programme, shader);
  }
  gl.linkProgram(programme);
  gl.useProgram(programme);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(programme, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uT = gl.getUniformLocation(programme, 't'), uFront = gl.getUniformLocation(programme, 'front');
  const textures = ['avant', 'apres', 'bords'].map((nom, i) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, i === 2 ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, i === 2 ? gl.NEAREST : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(gl.getUniformLocation(programme, nom), i);
    return t;
  });

  // pose une photo de badge dans le repère commun ; ecran = [taille, hauteur du centre] en proportion de la photo
  function cadrer(dans, image, [taille, centre]) {
    const x = dans.getContext('2d'), k = D / (taille * image.height);
    x.clearRect(0, 0, C, C);
    x.drawImage(image, CX - image.width * k / 2, CY - image.height * (.5 + centre) * k, image.width * k, image.height * k);
  }
  // distance du bord extérieur sur chaque rayon
  function contour(calque) {
    const d = calque.getContext('2d').getImageData(0, 0, C, C).data, r = new Float32Array(ANGLES);
    for (let a = 0; a < ANGLES; a++) {
      const th = ((a + .5) / ANGLES - .5) * Math.PI * 2, cos = Math.cos(th), sin = Math.sin(th);
      let l = 600;
      for (; l > RAYON_ECRAN; l -= 1) {
        const x = CX + cos * l | 0, y = CY + sin * l | 0;
        if (x >= 0 && y >= 0 && x < C && y < C && d[(y * C + x) * 4 + 3] > 40) break;
      }
      r[a] = Math.max(l + 1.5, RAYON_ECRAN + 2);
    }
    return r;
  }
  function envoyer(i, source) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  const calques = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width:C, height:C }));
  let en = null;  // { ra, pret }

  // à appeler AVANT de changer le badge : garde l'ancienne coque
  function partir(image, ecran) {
    cadrer(calques[0], image, ecran);
    envoyer(0, calques[0]);
    en = { ra:contour(calques[0]), rb:null, debut:null };
  }
  // à chaque image, avec la nouvelle photo (écran compris) et le rectangle du badge à l'écran ; false quand c'est fini
  function dessiner(ms, image, ecran, rect) {
    if (!en) return false;
    cadrer(calques[1], image, ecran);
    envoyer(1, calques[1]);
    if (!en.rb) {
      en.rb = contour(calques[1]);
      en.debut = ms;
      const bords = new Uint8Array(ANGLES * 4);
      for (let a = 0; a < ANGLES; a++) {
        const x = Math.round(en.ra[a] * 64), y = Math.round(en.rb[a] * 64);
        bords.set([x >> 8, x & 255, y >> 8, y & 255], a * 4);
      }
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, textures[2]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ANGLES, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, bords);
    }
    const p = Math.min(1, (ms - en.debut) / 760);
    if (p >= 1) { arreter(); return false; }
    const doux = p * p * (3 - 2 * p), rebond = doux + Math.sin(Math.PI * p) * .1 * p;  // la forme dépasse un rien puis se pose
    gl.viewport(0, 0, C, C);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uT, rebond);
    gl.uniform1f(uFront, -.2 + 1.45 * doux);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const echelle = ecran[0] * rect.height / D;
    Object.assign(toile.style, { display:'block', width:C * echelle + 'px', height:C * echelle + 'px',
      left:rect.left + rect.width / 2 - CX * echelle + 'px', top:rect.top + rect.height * (.5 + ecran[1]) - CY * echelle + 'px' });
    return true;
  }
  function arreter() { en = null; toile.style.display = 'none'; }

  return { installer:scene => scene.appendChild(toile), partir, dessiner, arreter, actif:() => !!en };
})();
