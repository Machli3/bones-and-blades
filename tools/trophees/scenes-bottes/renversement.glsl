// Renversement : le roi de l'échiquier bascule et tombe.
#define CAM vec3(.0, .75, 5.)
#define CIBLE vec3(0., -.02, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.65, .8, .5)
#define SOLEILC vec3(1.75, 1.5, 1.2)
#define CIEL vec3(.3, .3, .5)
#define SOL vec3(.3, .16, .1)
#define CONTRE vec3(1.3, .7, .4)
#define EXPO .95
#define CERCLE vec3(.86, .6, .24)
#define SORT (m < 2.5 && p.y > .4)
vec3 roi(vec3 p) { vec3 q = p - vec3(-.42, -.62, .05); q.xy *= rot(.82); return q - vec3(.12, .02, 0); }
vec2 map(vec3 p) { vec3 q = roi(p); float d = cyl(q - vec3(0, .07, 0), .4, .08, .04); d = min(d, cyl(q - vec3(0, .2, 0), .32, .06, .04)); d = smin(d, cone(q - vec3(0, .62, 0), .42, .26, .125), .1); d = min(d, cyl(q - vec3(0, 1.03, 0), .235, .035, .03)); d = min(d, cyl(q - vec3(0, 1.12, 0), .185, .03, .025)); d = smin(d, cone(q - vec3(0, 1.31, 0), .17, .14, .245), .03); vec2 r = vec2(d * .9, 1.); r = U(r, vec2(tore(q - vec3(0, 1.48, 0), .225, .04), 2.)); r = U(r, vec2(ell(q - vec3(0, 1.5, 0), vec3(.2, .11, .2)), 1.)); r = U(r, vec2(min(bte(q - vec3(0, 1.74, 0), vec3(.035, .16, .035), .015), bte(q - vec3(0, 1.77, 0), vec3(.115, .035, .035), .015)), 2.)); r = U(r, vec2(bte(p - vec3(0, -1.02, -.6), vec3(3., .2, 2.4), .02), 3.)); vec3 g = p - vec3(1.05, -.82, -1.1); float pi = min(cyl(g - vec3(0, .06, 0), .26, .06, .03), min(cone(g - vec3(0, .36, 0), .28, .19, .09), sph(g - vec3(0, .74, 0), .17))); r = U(r, vec2(pi, 4.)); g = p - vec3(-1.25, -.82, -1.5); pi = min(cyl(g - vec3(0, .06, 0), .26, .06, .03), min(cone(g - vec3(0, .36, 0), .28, .19, .09), sph(g - vec3(0, .74, 0), .17))); return U(r, vec2(pi, 4.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { vec3 q = roi(p); return Mat(vec3(.86, .74, .54) * (.62 + .55 * fbm(q * vec3(4, 12, 4))), .3, 0., vec3(0), .35, 0.); } if (m < 2.5) return Mat(vec3(.95, .6, .2), .28, .9, vec3(0), 0., 0.); if (m < 3.5) { vec2 c = floor(p.xz * 1.7 + vec2(.3, .2)); float k = mod(c.x + c.y, 2.); return Mat(mix(vec3(.17, .07, .05), vec3(.68, .5, .3), k) * (.6 + .7 * fbm(p * vec3(3, 3, 14))), .3, 0., vec3(0), 0., .25); } return Mat(vec3(.13, .07, .07) * (.7 + .6 * fbm(p * 8.)), .3, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float n = fbm(vec3(u * 2.4, 2.)); return mix(vec3(.55, .2, .1), vec3(.1, .05, .1), smoothstep(-.3, .9, length(u - vec2(-.3, .5)))) * (.5 + .9 * n); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(-.42, -.62, .05); float r = length(q.xy), a = atan(q.x, q.y); return vec3(.95, .6, .25) * (exp(-pow((r - 1.62) * 22., 2.)) + .7 * exp(-pow((r - 1.42) * 26., 2.))) * exp(-pow(q.z * 7., 2.)) * smoothstep(-.35, .1, a) * smoothstep(.75, .55, a) * 1.3 + vec3(.24, .15, .08) * smoothstep(.45, .8, fbm(p * 2.6)) * exp(-5. * max(p.y + .78, 0.)); }
