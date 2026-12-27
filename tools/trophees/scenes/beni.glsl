// Béni : un dé d'or au-dessus des nuages, au soleil levant.
#define CAM vec3(0., .15, 4.4)
#define CIBLE vec3(0., .0, 0.)
#define FOCALE 3.0
#define SOLEIL vec3(-.55, .8, .6)
#define SOLEILC vec3(2.6, 1.9, 1.1)
#define CIEL vec3(.4, .5, .85)
#define SOL vec3(.75, .35, .25)
#define CONTRE vec3(2.2, 1.3, .6)
#define EXPO .62
#define SORT (m < 1.5 && p.y > .1)
float nuage(vec3 p) { vec2 id = floor(p.xz / .62); float d = p.y + 1.15; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = id + vec2(i, j); float h = h3(vec3(k, 1.)); vec3 c = vec3((k.x + .5 + .5 * (h - .5)) * .62, -1.12 + .2 * h3(vec3(k, 6.)) + .05 * max(-p.z, 0.), (k.y + .5 + .5 * (h3(vec3(k, 3.)) - .5)) * .62); d = smin(d, sph(p - c, .24 + .22 * h), .07); } return d - .05 * (fbm(p * 6.) - .4); }
vec3 dep(vec3 p) { return poseDe(p - vec3(0, .28, 0), vec3(.16, .1, 1.), -.12); }
vec2 map(vec3 p) { return U(vec2(d20(dep(p), .8), 1.), vec2(nuage(p) * .7, 2.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { vec2 f = faceDe(dep(p), .8, 20.); vec3 c = mix(vec3(1., .64, .2), vec3(1., .86, .5), f.y); c *= .85 + .3 * fbm(p * 7.); return Mat(mix(c, vec3(.28, .07, .02), f.x), .3 + .25 * fbm(p * 12.), mix(.85, .1, f.x), vec3(0), 0., 0.); } return Mat(mix(vec3(.95, .5, .42), vec3(1., .95, .9), smoothstep(-1.1, -.65, p.y)), .95, 0., vec3(.05, .02, .03), .4, 0.); }
vec3 fond(vec3 r, vec2 u) { float y = r.y; vec3 c = mix(vec3(1.3, .62, .28), vec3(.06, .2, .5), smoothstep(-.1, .3, y)); vec2 q = vec2(atan(r.x, -r.z), r.y) - vec2(0., .06); float a = atan(q.x, q.y), d = length(q); float ra = pow(.5 + .5 * sin(a * 18. + 3. * bruit(vec3(a * 3., 1., 1.))), 2.); c += vec3(1.1, .75, .3) * (.55 * ra + .5) * exp(-d * 4.2); c += vec3(.5, .3, .25) * smoothstep(.5, .75, fbm(vec3(q * vec2(5., 14.), 3.))) * smoothstep(.45, .1, d); return c; }
vec3 lueur(vec3 p) { return vec3(.05, .032, .012) * exp(-2. * abs(length(p - vec3(0, .28, 0)) - 1.05)); }
