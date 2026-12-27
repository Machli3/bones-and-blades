// Légende : la couronne posée au sommet du monde, sous l'aurore.
#define CAM vec3(0., .75, 5.)
#define CIBLE vec3(0., .0, 0.)
#define FOCALE 3.35
#define SOLEIL vec3(-.6, .7, .6)
#define SOLEILC vec3(1.7, 1.6, 1.5)
#define CIEL vec3(.2, .5, .5)
#define SOL vec3(.2, .22, .45)
#define CONTRE vec3(.5, 1.9, 1.5)
#define EXPO .88
#define CERCLE vec3(.42, .72, .5)
#define SORT (m < 4.5 && p.y > .3)
vec3 cou(vec3 p) { vec3 q = p - vec3(0, .02, 0); q.xy *= rot(-.09); q.yz *= rot(-.08); return q; }
vec2 map(vec3 p) { vec3 q = cou(p); float a = atan(q.z, q.x), n = 8., s = 6.28318 / n, k = (floor(a / s) + .5) * s; vec3 e = q; e.xz *= rot(-k); float R0 = .68 + .16 * max(q.y, 0.), l = abs(e.z) / (.29), haut = mix(.62, .12, clamp(l * 1.1, 0., 1.)); haut = mix(haut, .12 + .5 * pow(1. - clamp(l, 0., 1.), 1.7), .8); float d = max(abs(length(q.xz) - R0) - .03, max(q.y - haut, -q.y - .3)); vec2 r = vec2(d * .65, 1.); r = U(r, vec2(tore(q + vec3(0, .27, 0), .7, .05), 1.)); r = U(r, vec2(tore(q - vec3(0, .02, 0), .71, .032), 1.)); r = U(r, vec2(sph(e - vec3(.68 + .1, .66, 0), .072), 2.)); vec3 g = e - vec3(.72, -.12, 0); r = U(r, vec2(ell(g, vec3(.06, .085, .1)), mod(floor(a / s), 2.) < .5 ? 3. : 4.)); r = U(r, vec2(ell(q - vec3(0, -.02, 0), vec3(.62, .36, .62)), 5.));
  float so = p.y + .42 + .85 * length(p.xz) * .75 - .55 * fbm(p * vec3(1.6, .8, 1.6)) + .14 - .12 * abs(fbm(p * 5.) - .5); r = U(r, vec2(so * .55, 6.)); return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(1., .68, .22) * (.7 + .5 * fbm(p * 7.)), .22, .85, vec3(.05, .025, 0), 0., 0.); if (m < 2.5) return Mat(vec3(.95, .92, .95), .15, 0., vec3(.1, .12, .14), .5, 0.); if (m < 3.5) return Mat(vec3(.8, .03, .1), .08, 0., vec3(.45, .01, .05), .4, 0.); if (m < 4.5) return Mat(vec3(.05, .3, .85), .08, 0., vec3(.02, .16, .5), .4, 0.); if (m < 5.5) return Mat(vec3(.4, .04, .12) * (.7 + .5 * fbm(p * 5.)), .9, 0., vec3(0), .3, 0.); float ne = smoothstep(.25, .6, n.y + .35 * (fbm(p * 4.) - .5)); return Mat(mix(vec3(.16, .17, .26), vec3(.88, .94, 1.), ne), .8, 0., vec3(0), .3 * ne, 0.); }
vec3 fond(vec3 r, vec2 u) { float a = atan(r.x, -r.z), y = r.y + .12; vec3 c = mix(vec3(.1, .2, .36), vec3(.012, .02, .1), smoothstep(-.1, .35, y)); vec2 g = vec2(a, y) * 58.; c += step(.93, h3(vec3(floor(g), 2.))) * smoothstep(.3, 0., length(fract(g) - .5)) * vec3(1.3); for (int i = 0; i < 3; i++) { float f = float(i), b = .02 + .1 * f + .07 * sin(a * (5. + f) + f * 2.) + .05 * fbm(vec3(a * 5., f, 1.)), h = y - b; float v = smoothstep(-.006, .02, h) * exp(-max(h, 0.) * (9. - 1.5 * f)) * (.45 + .8 * bruit(vec3(a * 45., f, 3.))); c += mix(vec3(.12, 1.1, .6), vec3(.6, .22, 1.), clamp(h * 4.5 + .12 * f, 0., 1.)) * v * .85; } for (int i = 0; i < 2; i++) { float f = float(i), h = -.02 - .08 * f + .12 * (1. - abs(2. * fbm(vec3(a * (4. + 2. * f) + 9. * f, 1., f)) - 1.) * 2.) - .06; c = mix(c, mix(vec3(.14, .24, .4), vec3(.07, .11, .24), f), smoothstep(.003, -.003, y - h)); } return c; }
vec3 lueur(vec3 p) { vec3 s = p * 3., i = floor(s), g = fract(s) - .5, a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return step(.75, h3(i + 2.)) * vec3(1., 1.3, 1.5) * smoothstep(.055, 0., length(g - a * .8)); }
