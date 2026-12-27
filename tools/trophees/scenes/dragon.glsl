// Dragon : derrière le tas d'or, un œil s'ouvre.
#define CAM vec3(0., .45, 5.)
#define CIBLE vec3(0., .04, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.55, .85, .5)
#define SOLEILC vec3(1.35, 1.05, .75)
#define CIEL vec3(.13, .14, .24)
#define SOL vec3(.5, .26, .07)
#define CONTRE vec3(.9, .5, .2)
#define EXPO .98
#define CERCLE vec3(.5, .42, .72)
#define SORT (m > 3.5 && m < 4.5)
#define POINT vec3(.05, .42, .75)
#define POINTC vec3(1.4, .75, .1)
const vec3 O = vec3(.05, .42, -.35);
float tas(vec2 x) { return -.98 + .5 * exp(-1.1 * (x.x + .75) * (x.x + .75) - .8 * (x.y - .5) * (x.y - .5)) + .42 * exp(-1.4 * (x.x - .95) * (x.x - .95) - .8 * (x.y - .4) * (x.y - .4)) + .05 * bruit(vec3(x * 4., 1.)); }
float pieces(vec3 p, float s) { vec3 q = p / s; vec2 id = floor(q.xz); float d = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = id + vec2(i, j), c = k + .5 + .5 * (vec2(h3(vec3(k, 1.)), h3(vec3(k, 2.))) - .5); vec3 w = q - vec3(c.x, tas(c * s) / s + .15 * h3(vec3(k, 5.)), c.y); w.xy *= rot((h3(vec3(k, 3.)) - .5) * 1.4); w.yz *= rot((h3(vec3(k, 4.)) - .5) * 1.4); d = min(d, cyl(w, .6, .07, .02)); } return min(d, (q.y - tas(p.xz) / s + .12) * .7) * s; }
vec2 map(vec3 p) { vec3 q = p - O; float t = ell(p - vec3(-.1, .25, -1.5), vec3(2.3, 1.35, 1.45)); vec2 uv = vec2(atan(q.x, 2.2), q.y) * vec2(9., 5.2) + vec2(0, q.x * .4); uv.x += .5 * mod(floor(uv.y), 2.); float ec = craque(p.xy * 4.2 + p.z * .6), gros = smoothstep(.35, 1.2, length(q.xy)); t -= .075 * sqrt(clamp(ec * 2., 0., 1.)) * mix(.55, 1.2, gros) + .05 * fbm(p * 3.); vec2 e = q.xy; e *= rot(.12); float am = abs(e.y) - .3 * (1. - pow(abs(e.x) / .62, 2.)); float pau = length(vec2(max(abs(am), 0.), q.z - .32 + .5 * e.x * e.x)) - .075; t = smin(t, pau * .7, .09); float ar = cap2(p, O + vec3(-.75, .3, .28), O + vec3(.62, .58, .3), .12, .16); t = smin(t, ar, .16); t = smax(t, -max(am + .02, -(q.z - .02)), .05); vec2 r = vec2(t * .55, 1.); r = U(r, vec2(ell(q - vec3(0, 0, -.1), vec3(.66, .42, .42)), 2.));
  for (int i = 0; i < 4; i++) { float f = float(i); vec3 c = O + vec3(-.55 + .42 * f, .55 + .09 * f, .15); r = U(r, vec2(cap2(p, c, c + vec3(.1 + .05 * f, .34 + .06 * f, -.1), .085, .008) * .85, 4.)); } r = U(r, vec2(pieces(p, .19) * .6, 3.)); vec3 c = p - vec3(-.95, -.32, .72); c.xy *= rot(.45); r = U(r, vec2(min(max(abs(length(c.xz) - .17 * sqrt(clamp(c.y / .25, 0., 1.))) - .015, max(-c.y, c.y - .27)), min(cap(c, vec3(0), vec3(0, -.2, 0), .028), cyl(c + vec3(0, .22, 0), .11, .02, .01))) * .7, 5.)); vec3 g = p - vec3(1., -.42, .82); g.xy *= rot(.5); r = U(r, vec2(max(dot(abs(g), vec3(.577)) - .1, abs(g.y) - .1), 6.)); return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float ec = craque(p.xy * 4.2 + p.z * .6); vec3 c = mix(vec3(.05, .03, .06), mix(vec3(.4, .07, .06), vec3(.62, .2, .08), fbm(p * 2.5)), smoothstep(.0, .16, ec)); return Mat(c, .4, 0., vec3(0), 0., 0.); } if (m < 2.5) { vec2 q = (p - O).xy; q *= rot(.12); float r = length(q * vec2(1., .95)), a = atan(q.y, q.x), fe = smoothstep(.055, .035, abs(q.x) / (1. - pow(min(abs(q.y) / .33, 1.), 2.) + .001) * .9), ir = .5 + .5 * sin(a * 34. + 9. * fbm(vec3(q * 5., 1.))); vec3 c = mix(vec3(1., .85, .15), vec3(.95, .25, .02), smoothstep(.05, .36, r)); c *= .65 + .6 * ir; return Mat(mix(c, vec3(.01), fe), .04, 0., c * (1. - fe) * 1.25 * smoothstep(.55, .3, r), 0., 0.); } if (m < 3.5) return Mat(vec3(1., .66, .19) * (.7 + .5 * fbm(p * 9.)), .27, .8, vec3(.03, .015, 0), 0., 0.); if (m < 4.5) return Mat(vec3(.75, .62, .42) * (.5 + .7 * fbm(p * vec3(9, 3, 9))), .5, 0., vec3(0), .2, 0.); if (m < 5.5) return Mat(vec3(.8, .8, .86), .2, .9, vec3(0), 0., 0.); return Mat(vec3(.1, .4, 1.), .05, 0., vec3(.05, .3, .9), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { return mix(vec3(.09, .05, .05), vec3(.03, .025, .05), smoothstep(-.1, .3, r.y)) + vec3(.1, .05, .03) * fbm(r * 5.); }
vec3 lueur(vec3 p) { vec3 s = p * 3.4, i = floor(s), g = fract(s) - .5, b = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return vec3(.1, .05, .008) * exp(-3. * length(p - vec3(.05, .42, .3))) + vec3(.05, .04, .045) * smoothstep(.5, .8, fbm(p * 2.2)) * smoothstep(0., -.6, p.y) + step(.88, h3(i + 2.)) * vec3(3., 1.7, .5) * smoothstep(.05, 0., length(g - b * .8)); }
