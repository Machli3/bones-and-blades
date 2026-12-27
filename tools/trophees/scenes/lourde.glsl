// Main lourde : le marteau de guerre s'abat, la roche éclate.
#define CAM vec3(.3, .75, 5.)
#define CIBLE vec3(0., .12, 0.)
#define FOCALE 2.7
#define SOLEIL vec3(-.6, .85, .5)
#define SOLEILC vec3(1.4, 1.35, 1.4)
#define CIEL vec3(.25, .27, .42)
#define SOL vec3(.45, .16, .05)
#define CONTRE vec3(1.8, .75, .2)
#define EXPO .95
#define POINT vec3(-.15, -.62, .75)
#define POINTC vec3(3., 1.1, .2)
#define SORT (m < 4.5 && p.y > .2 && p.x > 0.)
vec3 mar(vec3 p) { vec3 q = p - vec3(-.2, -.14, 0); q.xy *= rot(.55); q.xz *= rot(.18); return q; }
float sol(vec2 x) { float r = length(x - vec2(-.35, .1)); return -.72 - .2 * exp(-r * r * 3.) + .22 * exp(-pow(r - .95, 2.) * 14.) * (.3 + fbm(vec3(x * 3., 2.))) - .1 * smoothstep(.09, 0., craque(x * 1.5 + 3.)); }
vec2 map(vec3 p) { vec3 q = mar(p); float t = bte(q, vec3(.62, .3, .3), .05); t = max(t, (abs(q.y) + abs(q.z) - .5) * .7); t = smin(t, bte(vec3(abs(q.x) - .58, q.yz), vec3(.1, .37, .37), .04), .04); vec2 r = vec2(t, 1.); r = U(r, vec2(bte(q, vec3(.17, .345, .345), .03), 2.)); r = U(r, vec2(cyl(q - vec3(0, 1.05, 0), .068, 1.0, .02), 3.)); r = U(r, vec2(cyl(q - vec3(0, 1.62, 0), .083 + .008 * sin(q.y * 60. + atan(q.z, q.x)), .33, .02), 4.)); r = U(r, vec2(sph(q - vec3(0, 2.07, 0), .12), 2.)); r = U(r, vec2((p.y - sol(p.xz)) * .55, 5.));
  for (int i = 0; i < 16; i++) { float f = float(i), a = f * .53 + .2, e = .75 + .75 * h1(f); vec3 c = p - vec3(-.3 + cos(a) * e, -.5 + 1.15 * h1(f + 3.) * (1.3 - .5 * e), sin(a) * e * .5 + .2 - .5 * step(h1(f + 1.), .4)); c.xy *= rot(f); c.yz *= rot(f * 2.); r = U(r, vec2(bte(c, vec3(.06, .05, .045) * (.5 + 1.5 * h1(f + 8.)), .008), 6.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { vec3 q = mar(p); if (m < 1.5) { float u = fbm(q * 7.); return Mat(vec3(.42, .45, .52) * (.5 + .8 * u), .35, .8, vec3(0), 0., 0.); } if (m < 2.5) return Mat(vec3(.95, .6, .2) * (.7 + .4 * fbm(q * 9.)), .3, .9, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.38, .19, .09) * (.6 + .8 * fbm(q * vec3(16, 2, 16))), .7, 0., vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.5, .1, .07) * (.7 + .5 * sin(q.y * 60. + atan(q.z, q.x))), .8, 0., vec3(0), 0., 0.); if (m < 5.5) { float k = smoothstep(.07, 0., craque(p.xz * 1.5 + 3.)) * smoothstep(1.7, .3, length(p.xz - vec2(-.3, .1))); return Mat(vec3(.3, .25, .25) * (.45 + fbm(p * 5.)), .9, 0., vec3(5., 1.5, .2) * k, 0., 0.); } return Mat(vec3(.34, .28, .28), .9, 0., vec3(.5, .13, .02) * smoothstep(0., -1., n.y), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy - vec2(-.05, -.12); float a = atan(q.y, q.x), d = length(q); float ra = smoothstep(.35, .8, bruit(vec3(a * 7., 1., 2.))); vec3 c = mix(vec3(.85, .4, .16), vec3(.12, .1, .2), smoothstep(.0, .42, d)); return c * (.6 + .65 * ra) + vec3(.1, .05, .03) * fbm(vec3(q * 6., 2.)); }
vec3 lueur(vec3 p) { float r = length(p.xz - vec2(-.35, .1)); return vec3(.32, .16, .08) * smoothstep(.42, .75, fbm(p * 2.3)) * exp(-pow(r - 1., 2.) * 4.) * exp(-3. * max(p.y + .55, 0.)) * 1.6 + vec3(.3, .1, .015) * exp(-6. * length(p - vec3(-.45, -.6, .3))); }
