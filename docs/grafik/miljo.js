/* Miljön i grafik-HTML:en: himmel (fysikalisk), moln, sol efter datum/tid/latitud, dis och mark.
   Himmel och moln följer kameran, så att de alltid ligger "oändligt" långt bort. */
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { buildMaterial } from "./material.js";

export const VADER = {
  klart: { name: "Klart", clouds: 0.08, turb: 2, sun: 1, haze: 0.15 },
  latt: { name: "Lätt molnigt", clouds: 0.35, turb: 3, sun: 0.95, haze: 0.25 },
  halv: { name: "Halvklart", clouds: 0.55, turb: 5, sun: 0.75, haze: 0.35 },
  mulet: { name: "Mulet", clouds: 0.85, turb: 9, sun: 0.25, haze: 0.55 },
  dis: { name: "Dis", clouds: 0.4, turb: 12, sun: 0.55, haze: 0.9 },
};

/* Solens riktning: latitud (grader), dag på året (1–365), tid (h, soltid), norrvridning (grader).
   three.js: X = öster, Y = upp, Z = söder (-Z = norr). */
export function sunDir(lat, day, hour, north = 0) {
  const r = Math.PI / 180, dec = 23.44 * r * Math.sin(2 * Math.PI * (284 + day) / 365), H = (hour - 12) * 15 * r, f = lat * r;
  const el = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H));
  let az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)); // från söder, positivt mot väster
  const A = Math.PI + az + north * r; // från norr medurs
  return { el, A, v: new THREE.Vector3(Math.sin(A) * Math.cos(el), Math.sin(el), -Math.cos(A) * Math.cos(el)) };
}

const cloudVS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`;
const cloudFS = `
uniform float cover; uniform float time; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vW - cameraPosition);
  if (d.y <= 0.0) discard;
  vec2 p = d.xz / (d.y + 0.08) * 1.6 + vec2(time*0.004, time*0.0015);
  float f = fbm(p);
  float c = smoothstep(1.0 - cover - 0.08, 1.0 - cover + 0.32, f);
  float th = fbm(p * 1.9 + 3.1);
  float lit = clamp(dot(normalize(vec3(d.x, 0.0, d.z) + 0.0001), normalize(vec3(sunDir.x, 0.0, sunDir.z))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 base = mix(skyCol * 0.9, vec3(1.0), 0.65);
  vec3 col = mix(base * (0.55 + 0.25 * cover), sunCol, (0.35 + 0.45 * lit) * (1.0 - th * 0.6) * (1.0 - cover * 0.6));
  float fade = smoothstep(0.0, 0.18, d.y);
  gl_FragColor = vec4(col, c * fade * 0.97);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Miljo {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.sky = new Sky(); this.sky.scale.setScalar(9000); this.sky.frustumCulled = false; this.sky.renderOrder = -2;
    this.sky.material.depthWrite = false;
    // Himlens ljusstyrka för sig (annars bränns den ut till vitt när marken är rätt exponerad)
    this.sky.material.uniforms.skyGain = { value: 0.3 };
    this.sky.material.fragmentShader = "uniform float skyGain;\n" + this.sky.material.fragmentShader.replace("gl_FragColor = vec4( retColor, 1.0 );", "gl_FragColor = vec4( retColor * skyGain, 1.0 );");
    scene.add(this.sky);
    this.cloudMat = new THREE.ShaderMaterial({
      vertexShader: cloudVS, fragmentShader: cloudFS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { cover: { value: 0.3 }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, skyCol: { value: new THREE.Color(0.5, 0.65, 0.9) } },
    });
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), this.cloudMat); this.clouds.frustumCulled = false; this.clouds.renderOrder = -1;
    scene.add(this.clouds);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 2.5;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6b5f50, 0.15); scene.add(this.hemi);
    this.groundSet = { mat: "grus" };
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(6000, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial());
    { const g = this.ground.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
    this.ground.receiveShadow = true; this.ground.userData.ground = true;
    scene.add(this.ground);
    this.envScene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.s = { lat: 67.2, day: 135, hour: 14, north: 0, vader: "latt", haze: null, groundMat: "grus", groundOn: true, groundY: 0, exposure: 1, cloudAnim: false };
    this.setGround("grus");
  }
  setGround(id, extra = {}) {
    this.s.groundMat = id; this.groundSet = { mat: id, ...extra };
    const m = buildMaterial(this.groundSet, "#888888", THREE.FrontSide);
    // Mot upprepning: texturen blandas med en 7 gånger större kopia och en mjuk fläckighet
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
        #ifdef USE_MAP
          vec2 uvB = mat2(0.80, -0.6, 0.6, 0.80) * vMapUv * 0.143 + 0.37;
          vec4 ta = texture2D(map, vMapUv), tb = texture2D(map, uvB);
          float mk = texture2D(map, vMapUv * 0.021 + 0.11).g;
          vec4 sampledDiffuseColor = mix(ta, tb, 0.45) * (0.82 + 0.36 * mk);
          diffuseColor *= sampledDiffuseColor;
        #endif`);
    };
    m.customProgramCacheKey = () => "markmix";
    this.ground.material.dispose(); this.ground.material = m;
  }
  /* Sätter allt från this.s och uppdaterar miljöbelysningen (env map). focus = {center, radius} för skuggorna. */
  update(focus) {
    const s = this.s, w = VADER[s.vader] || VADER.latt, sd = sunDir(s.lat, s.day, s.hour, s.north);
    this.sunInfo = sd;
    const elev = sd.el, up = Math.max(elev, -0.3), day = THREE.MathUtils.smoothstep(up, -0.12, 0.08);
    const u = this.sky.material.uniforms;
    u.turbidity.value = w.turb; u.rayleigh.value = 1.2 + w.clouds * 1.2 + (1 - day) * 1.5; u.mieCoefficient.value = 0.004 + w.clouds * 0.006; u.mieDirectionalG.value = 0.8;
    const sp = sd.v.clone(); if (elev < -0.02) sp.y = Math.max(sp.y, -0.02);
    u.sunPosition.value.copy(sp);
    // Solljus: varmare och svagare nära horisonten, svagare i moln
    const low = THREE.MathUtils.clamp(elev / 0.5, 0, 1);
    const col = new THREE.Color().setRGB(1, 0.72 + 0.26 * low, 0.48 + 0.48 * low);
    this.sun.color.copy(col);
    this.sun.intensity = 5 * w.sun * THREE.MathUtils.smoothstep(elev, -0.02, 0.12);
    this.hemi.intensity = 0.05 + 0.25 * w.clouds * day;
    this.scene.environmentIntensity = 0.4 + 0.5 * w.clouds;
    this.cloudMat.uniforms.cover.value = w.clouds; this.cloudMat.uniforms.sunDir.value.copy(sd.v);
    this.cloudMat.uniforms.sunCol.value.copy(col).multiplyScalar(0.6 + 0.6 * day);
    this.cloudMat.uniforms.skyCol.value.setRGB(0.45 + 0.4 * w.clouds, 0.6 + 0.3 * w.clouds, 0.85).multiplyScalar(0.15 + 0.85 * day);
    // Dis: färg från horisonten
    const haze = s.haze ?? w.haze, fogCol = new THREE.Color().setRGB(0.66 + 0.16 * w.clouds, 0.74 + 0.1 * w.clouds, 0.84).lerp(col, 0.25 * (1 - low)).multiplyScalar(0.1 + 0.9 * day);
    this.scene.fog = haze > 0.01 ? new THREE.FogExp2(fogCol, 0.0003 + haze * haze * 0.0015) : null;
    this.fogCol = fogCol;
    this.renderer.toneMappingExposure = s.exposure * 0.72 * (0.5 + 0.5 * day) * (day < 0.3 ? 1.6 : 1);
    this.ground.visible = s.groundOn; this.ground.position.y = s.groundY;
    if (focus) this.fitShadow(focus);
    this.updateEnv();
  }
  fitShadow(focus) {
    this.focus = focus;
    const r = Math.max(10, focus.radius), d = this.sunInfo ? this.sunInfo.v : new THREE.Vector3(0, 1, 0);
    this.sun.position.copy(focus.center).addScaledVector(d, r * 3); this.sun.target.position.copy(focus.center);
    const c = this.sun.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = r * 0.5; c.far = r * 6; c.updateProjectionMatrix();
    this.sun.shadow.needsUpdate = true;
  }
  setShadowSize(n) {
    if (this.sun.shadow.mapSize.x === n) return;
    this.sun.shadow.mapSize.set(n, n); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
  }
  /* Miljöbelysningen (reflektioner + diffust ljus från himlen) ur himmel + moln. */
  updateEnv() {
    const sky2 = this.sky.clone(); sky2.material = this.sky.material; sky2.position.set(0, 0, 0); sky2.scale.setScalar(900);
    const cl2 = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), this.cloudMat);
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(500, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5a554c).multiplyScalar(0.15 + 0.6 * (this.sun.intensity / 5) + 0.2) }));
    gnd.position.y = -2;
    this.envScene.clear(); this.envScene.add(sky2, cl2, gnd);
    const fog = this.scene.fog; this.envScene.fog = null;
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 2000);
    this.scene.environment = this.envRT.texture;
    if (old) old.dispose();
    // Diset får himlens färg vid horisonten (annars syns en grå rand där marken möter himlen)
    try {
      const N = 16, rt = this.fogRT || (this.fogRT = new THREE.WebGLCubeRenderTarget(N, { type: THREE.FloatType })), cam = new THREE.CubeCamera(0.1, 2000, rt);
      this.envScene.add(cam); cam.update(this.renderer, this.envScene); this.envScene.remove(cam);
      const px = new Float32Array(N * N * 4), acc = [0, 0, 0];
      for (const f of [0, 1, 4, 5]) {
        this.renderer.readRenderTargetPixels(rt, 0, 0, N, N, px, f);
        let best = null, bl = -1; // ljusaste raden nära mitten = himlen strax över horisonten
        for (let y = N / 2 - 3; y <= N / 2 + 2; y++) { let r = 0, g = 0, b = 0; for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; } const l = r + g + b; if (l > bl) { bl = l; best = [r, g, b]; } }
        acc[0] += best[0]; acc[1] += best[1]; acc[2] += best[2];
      }
      const n = 4 * N; if (this.scene.fog && acc[0] > 0) { this.scene.fog.color.setRGB(acc[0] / n, acc[1] / n, acc[2] / n, THREE.LinearSRGBColorSpace); this.fogCol = this.scene.fog.color.clone(); }
    } catch (e) { /* utan float-mål: behåll den räknade färgen */ }
    cl2.geometry.dispose(); gnd.geometry.dispose(); gnd.material.dispose();
    this.scene.fog = fog;
  }
  follow(camera) { this.sky.position.copy(camera.position); this.clouds.position.copy(camera.position); }
  /* Ekvirektangulär himmel (för path tracing): kub -> 1024×512 float-textur. */
  equirect(W = 1024) {
    const r = this.renderer, cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.1, 2000, cubeRT); this.envScene.add(cam); cam.update(r, this.envScene); this.envScene.remove(cam);
    const H = W / 2, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
    const mat = new THREE.ShaderMaterial({
      uniforms: { cube: { value: cubeRT.texture } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform samplerCube cube; varying vec2 vUv; void main(){ float phi = (vUv.x - 0.5) * 6.2831853; float th = (vUv.y - 0.5) * 3.1415926; vec3 d = vec3(cos(phi) * cos(th), sin(th), sin(phi) * cos(th)); gl_FragColor = vec4(textureCube(cube, d).rgb, 1.0); }",
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), sc = new THREE.Scene(); sc.add(q);
    const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), prevT = r.getRenderTarget(), prevTM = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(sc, oc); r.setRenderTarget(prevT); r.toneMapping = prevTM;
    const data = new Float32Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, data);
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    tex.mapping = THREE.EquirectangularReflectionMapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    cubeRT.dispose(); rt.dispose(); mat.dispose(); q.geometry.dispose();
    return tex;
  }
}
