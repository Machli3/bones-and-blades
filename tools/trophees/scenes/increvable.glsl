// Increvable : un cœur rafistolé, cerclé de fer, qui bat encore.
#define CAM vec3(.0, .2, 4.4)
#define CIBLE vec3(0., .1, 0.)
#define FOCALE 3.1
#define SOLEIL vec3(-.6, .75, .6)
#define SOLEILC vec3(2., 1.7, 1.5)
#define CIEL vec3(.28, .22, .36)
#define SOL vec3(.35, .07, .05)
#define CONTRE vec3(1.7, .6, .3)
#define EXPO .9
#define CERCLE vec3(.62, .6, .62)
#define SORT (m < 4.5 && (p.y > .5 || p.y < -.7))
float corps(vec3 p) { vec3 q = p - vec3(0, .02, 0); q.xy *= rot(-.08); return coeur(q / 1.32) * 1.32 - .03 * fbm(p * 3.); }
float couture(vec3 p) { return abs(p.x + .28 + .12 * sin(p.y * 7.) + .15 * p.y); }
vec2 map(vec3 p) { float c = corps(p); float k = c + .045 * smoothstep(.05, 0., couture(p)) * step(-.5, p.y); vec2 r = vec2(k * .85, 1.); vec3 a = p; a.xy *= rot(.5); float b1 = max(c - .05, abs(a.y + .12) - .085), b2; a = p; a.xy *= rot(-.62); b2 = max(c - .066, abs(a.y + .2) - .075); r = U(r, vec2(smax(b1, b1, .02) * .85, 2.)); r = U(r, vec2(b2 * .85, 2.));
  for (int i = 0; i < 6; i++) { float x = -.66 + .26 * float(i); vec3 q = vec3(x, -.12, 0); q.xy = rot(-.5) * q.xy; vec3 w = p - q; if (p.z > 0.) r = U(r, vec2(max(length(w.xy) - .035, c - .085) * .8, 3.)); } for (int i = 0; i < 5; i++) { float y = -.2 + .17 * float(i), x = -.28 - .12 * sin(y * 7.) - .15 * y; vec3 w = p - vec3(x, y, 0); w.xy *= rot(.25 * (h1(float(i)) - .5) * 3.); r = U(r, vec2(p.z > 0. ? max(max(abs(w.x) - .12, abs(w.y) - .018), abs(c - .02) - .025) * .8 : 9., 4.)); }
  vec3 t = p - vec3(.1, .62, -.05); r = U(r, vec2(cap2(t, vec3(0), vec3(.12, .42, 0), .15, .12), 1.)); r = U(r, vec2(cap2(t, vec3(-.18, 0, 0), vec3(-.38, .3, 0), .1, .075), 1.)); r = U(r, vec2(tore((t - vec3(.12, .42, 0)), .125, .03), 2.)); return U(r, vec2(tore(t - vec3(-.38, .3, 0), .08, .025), 2.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float k = smoothstep(.055, .01, couture(p)) * step(-.5, p.y) * step(p.y, .62), v = smoothstep(.05, 0., abs(fbm(p * 2.6) - .5)); return Mat(mix(vec3(.72, .06, .07), vec3(.36, .02, .08), v) * (.75 + .5 * fbm(p * 5.)), .3, 0., vec3(5., 1.3, .25) * k, .5, 0.); } if (m < 2.5) return Mat(vec3(.36, .36, .4) * (.5 + .9 * fbm(p * 9.)), .4, .75, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.95, .62, .25), .3, .9, vec3(0), 0., 0.); return Mat(vec3(.8, .7, .5), .8, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy; float n = fbm(vec3(q * 4. + fbm(vec3(q * 5., 2.)), 1.)); vec3 c = mix(vec3(.06, .045, .1), vec3(.34, .12, .15), smoothstep(.3, .75, n)); float d = length(q); return c + vec3(1.1, .34, .1) * (exp(-pow((d - .34) * 24., 2.)) * .45 + exp(-6. * d) * .8); }
vec3 lueur(vec3 p) { vec3 s = p * 3.6, i = floor(s), g = fract(s) - .5, a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return vec3(.1, .02, .01) * exp(-3. * max(length(p) - .8, 0.)) * .5 + step(.72, h3(i + 2.)) * vec3(5., 1.7, .4) * smoothstep(.07, 0., length(g - a * .8)); }
