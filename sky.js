// The weather: the sky and hills behind everything, the storm itself, and the rain in front. Three shaders on flat quads.
import * as THREE from 'three';
import { BASE } from './sim.js';
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
const VERT = `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const U = { uTime: { value: 0 }, uFlash: { value: 0 }, uFlashX: { value: 0 }, uDawn: { value: 0 }, uGloom: { value: 0 }, uRain: { value: 1 }, uWind: { value: 0.16 }, uX: { value: 0 }, uCharge: { value: 0 }, uLean: { value: 0 }, uLook: { value: new THREE.Vector2(0, -1) }, uAwake: { value: 0 }, uBlink: { value: 0 }, uPx: { value: 0.03 } };
const quad = (frag, z, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: NOISE + frag + '\n', depthWrite: false, depthTest: false, transparent: true, ...o })); m.position.z = z; m.renderOrder = z; m.frustumCulled = false; return m; };

export const makeSky = () => quad(`uniform float uTime, uFlash, uFlashX, uDawn, uGloom; varying vec2 vP;
  vec3 ramp(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return t < .22 ? mix(a, b, t / .22) : t < .55 ? mix(b, c, (t - .22) / .33) : mix(c, d, clamp((t - .55) / .45, 0., 1.)); }
  float hill(float x, float s){ return noise(vec2(x * .11 * s + s * 17., s)) * .7 + noise(vec2(x * .31 * s + s * 5., s * 3.)) * .24; }
  void main(){
    float y = vP.y, x = vP.x; float t = clamp((y + .5) / 19., 0., 1.);
    float c = fbm(vec2(x * .12 + uTime * .03, y * .3)) * .9 + fbm(vec2(x * .3 - uTime * .05, y * .75 + 9.)) * .4; float bank = floor((t + (c - .62) * .34) * 11.) / 11.;
    vec3 storm = ramp(clamp(mix(t, bank, .8), 0., 1.), vec3(.98,.80,.33), vec3(.77,.66,.27), vec3(.20,.37,.31), vec3(.035,.105,.115));
    vec3 dawn = ramp(clamp(mix(t, bank, .35), 0., 1.), vec3(1.,.90,.66), vec3(1.,.78,.60), vec3(.62,.84,.83), vec3(.27,.62,.72));
    float d = length(vec2(x, y - 4.6)); if (uDawn > 0.) { dawn += vec3(1.,.8,.45) * smoothstep(9., 0., d) * .22; dawn = mix(dawn, vec3(1.,.97,.82), smoothstep(2.35, 2.3, d) * .9);
      float r = length(vec2(x * .92, y + 3.)); float q = (r - 14.2) / 1.7; if (q > 0. && q < 1.) { float k = floor(q * 5.); vec3 b = k < 1. ? vec3(.35,.62,.78) : k < 2. ? vec3(.42,.75,.55) : k < 3. ? vec3(1.,.85,.35) : k < 4. ? vec3(1.,.58,.32) : vec3(.95,.38,.40); dawn = mix(dawn, b, .55 * smoothstep(.55, 1., uDawn)); } }
    vec3 col = mix(storm, dawn, uDawn);
    float f = uFlash * (.35 + .65 * exp(-abs(x - uFlashX) * .16)); col = mix(col, vec3(1.,.97,.80), f * .72 * (1. - uDawn));
    for (int i = 0; i < 3; i++) { float s = 1. + float(i) * .55, h = hill(x + float(i) * 31., s) * (3.9 - float(i) * .95) + .7 - float(i) * .25; vec3 hc = mix(mix(vec3(.56,.53,.24), vec3(.10,.20,.18), float(i) / 2.), mix(vec3(.80,.74,.62), vec3(.30,.55,.42), float(i) / 2.), uDawn); hc = mix(hc, vec3(.08,.13,.13), f * .85 * (1. - uDawn)); col = mix(col, hc, smoothstep(.0, -.04, y - h)); }
    col = mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(.5,.62,.66), uGloom * .75);
    gl_FragColor = vec4(col, 1.);
  }`, -50, { transparent: false });

// The storm: a heap of puffs shaded as if each were a ball, cut into flat tones like a print. It has eyes.
const PUFFS = [[0, 1.2, 2.1], [-2.3, 1., 1.75], [2.4, 1.05, 1.8], [-3.9, .55, 1.2], [4., .6, 1.25], [-1.35, 2.7, 1.75], [1.5, 2.9, 1.85], [.05, 4.1, 1.6], [-3., 2.2, 1.15], [3.1, 2.3, 1.2], [-1.5, 4.5, 1.05], [1.7, 4.7, 1.1], [.3, 5.3, .95], [-5.1, .3, .75], [5.2, .35, .8], [.95, .4, 1.3], [-1.05, .35, 1.3]];
export const makeStorm = () => quad(`uniform float uTime, uCharge, uLean, uX, uFlash, uDawn, uGloom, uAwake, uBlink, uPx; uniform vec2 uLook; varying vec2 vP;
  const int N = ${PUFFS.length}; const vec3 P[${PUFFS.length}] = vec3[](${PUFFS.map(p => `vec3(${p.map(v => v.toFixed(2)).join(',')})`).join(',')});
  void main(){
    vec2 p = vP - vec2(uX, ${BASE.toFixed(1)}); p.x += uLean * p.y * .22; float swell = 1. + uCharge * .10; p.x /= swell; p.y = (p.y + .4) / (1. - uCharge * .05) - .4;
    vec2 q = p + (vec2(fbm(p * 1.15 + uTime * .13), fbm(p * 1.15 + 40. - uTime * .11)) - .47) * .5;
    float best = -1., edge = -9.; vec3 n = vec3(0,0,1);
    for (int i = 0; i < N; i++) { vec3 c = P[i]; float a = float(i); c.xy += vec2(sin(uTime * .7 + a * 2.1), cos(uTime * .6 + a * 1.7)) * .10; c.z *= 1. + .035 * sin(uTime * 1.1 + a); vec2 d = q - c.xy; d.y *= d.y < 0. ? 1.45 : 1.; float k = c.z * c.z - dot(d, d); edge = max(edge, k / (2. * c.z)); if (k > 0.) { float z = sqrt(k) + (1. - c.y * .12); if (z > best) { best = z; n = vec3(d, sqrt(k)) / c.z; } } }
    float a = smoothstep(-uPx, uPx, edge); if (a < .01) { float g = uCharge * exp(edge * 1.3) * .5; gl_FragColor = vec4(1., .93, .6, g * (1. - uDawn)); if (g < .004) discard; return; }
    float up = n.y * .75 + n.x * .32 + n.z * .28, lo = clamp(-n.y, 0., 1.), tone = up + (fbm(q * 1.7) - .5) * .32;
    vec3 c0 = vec3(.055,.125,.14), c1 = vec3(.115,.235,.24), c2 = vec3(.21,.365,.34), c3 = vec3(.39,.51,.42), w0 = vec3(.70,.80,.82), w1 = vec3(.86,.91,.89), w2 = vec3(.97,.97,.92), w3 = vec3(1.);
    float s1 = step(-.05, tone), s2 = step(.42, tone), s3 = step(.80, tone); vec3 col = mix(mix(mix(mix(c0, c1, s1), c2, s2), c3, s3), mix(mix(mix(w0, w1, s1), w2, s2), w3, s3), uDawn);
    col += vec3(.62,.50,.14) * step(.55, lo + (fbm(q * 3.) - .5) * .5) * (1. - uDawn) * smoothstep(1.4, -.6, p.y) * .55;       // the low sun, from below
    float veins = 1. - smoothstep(.0, .05 + .05 * uCharge, abs(fbm(q * .85 + floor(uTime * 9.) * 3.7) - .5)); float heart = exp(-dot(p - vec2(0., .9), p - vec2(0., .9)) * mix(.45, .085, uCharge));
    col += (vec3(1.,.86,.42) * heart * uCharge * (.55 + .2 * sin(uTime * 23.)) + vec3(1.,.97,.8) * veins * heart * smoothstep(.25, 1., uCharge) * .9) * (1. - uDawn);
    col = mix(col, vec3(1.,.97,.84), uFlash * .5 * (1. - uDawn));
    // the eyes
    for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1.; vec2 e = p - vec2(s * .78, 1.05) - uLook * vec2(.18, .10); e.x *= 1.05; float open = mix(.10, 1., uAwake) * (1. - uBlink), r = length(vec2(e.x, e.y / max(.08, open))) - .36; float brow = e.y - .16 + uCharge * .20 * (1. - uDawn) - s * e.x * -.0 - (s * e.x) * (.25 + .5 * uCharge) * (1. - uDawn);
      col = mix(col, vec3(.05,.12,.13), smoothstep(uPx, -uPx, r - .09) * uCharge * (1. - uDawn)); float eye = smoothstep(uPx, -uPx, r) * smoothstep(uPx, -uPx, uDawn > .5 ? -1. : brow); col = mix(col, mix(vec3(1.,.96,.74), vec3(.10,.26,.28), uDawn), eye); float pu = length(e - uLook * vec2(.13, .15)) - .15 + uCharge * .05; col = mix(col, vec3(.05,.12,.13), smoothstep(uPx, -uPx, pu) * eye * (1. - uDawn)); }
    if (uDawn > .5) { vec2 m = p - vec2(0., .62); float sm = abs(length(m) - .30) - .05; col = mix(col, vec3(.10,.26,.28), smoothstep(uPx, -uPx, sm) * step(m.y, -.06)); }
    col = mix(col, vec3(dot(col, vec3(.33))) * vec3(.8,.95,1.), uGloom * .6);
    gl_FragColor = vec4(col, a);
  }`, 20);

export const makeRain = () => quad(`uniform float uTime, uRain, uWind, uFlash, uX; varying vec2 vP;
  float layer(vec2 p, float s, float v){ p.x += p.y * uWind; p *= vec2(s * 2.2, s * .20); p.y += uTime * v; float col = floor(p.x); p.y += hash(vec2(col, s)) * 9.; float h = hash(vec2(col, floor(p.y))); vec2 f = fract(p); return step(1. - .34 * uRain, h) * smoothstep(.10, .0, abs(f.x - .5) - .02) * smoothstep(0., .5, f.y) * smoothstep(1., .75, f.y); }
  void main(){ float near = exp(-abs(vP.x - uX) * .22) * .8 + .5; float r = layer(vP, 1.3, 3.6) * .30 + layer(vP + 3., 2.3, 3.) * .20; r *= near * smoothstep(${(BASE + 2).toFixed(1)}, ${(BASE - 1).toFixed(1)}, vP.y); gl_FragColor = vec4(mix(vec3(.95,.93,.68), vec3(1.), uFlash), r * step(.01, uRain)); }`, 30);
