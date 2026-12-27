// Enchaînement : la grande hache tourne, et sa traînée de feu passe d'un ennemi à l'autre.
#define CAM vec3(.0, .35, 5.)
#define CIBLE vec3(0., .02, 0.)
#define FOCALE 2.7
#define SOLEIL vec3(-.5, .85, .55)
#define SOLEILC vec3(1.6, 1.5, 1.45)
#define CIEL vec3(.26, .32, .5)
#define SOL vec3(.4, .16, .05)
#define CONTRE vec3(1.7, .7, .2)
#define EXPO .95
#define POINT vec3(.55, .1, .8)
#define POINTC vec3(2.6, 1., .22)
#define SORT (m < 4.5 && p.y > .35)
vec3 ha(vec3 p) { vec3 q = p - vec3(-.02, .1, .05); q.xy *= rot(-.5); q.xz *= rot(.3); return q; }
vec2 map(vec3 p) { vec3 q = ha(p); vec3 h = q - vec3(0, .52, 0); float x = abs(h.x), ta = mix(.1, .012, smoothstep(.08, .72, x)); float l = max(abs(h.z) - ta, max(length(vec2(x - .1, h.y)) - .64, -(length(vec2(x - .2, abs(h.y) - .62)) - .42))); l = max(l, .07 - x); vec2 r = vec2(l * .7, 1.); r = U(r, vec2(bte(h, vec3(.13, .2, .13), .03), 2.)); r = U(r, vec2(cone(h - vec3(0, .34, 0), .16, .07, .005), 2.)); r = U(r, vec2(cyl(q + vec3(0, .42, 0), .058, .95, .02), 3.)); r = U(r, vec2(cyl(q + vec3(0, .92, 0), .072 + .009 * sin(q.y * 52. + atan(q.z, q.x)), .28, .02), 4.)); return U(r, vec2(sph(q + vec3(0, 1.38, 0), .1), 2.)); }
Mat matiere(float m, vec3 p, vec3 n) { vec3 q = ha(p); if (m < 1.5) { float x = length(vec2(abs(q.x) - .1, q.y - .52)); return Mat(mix(vec3(.34, .36, .42), vec3(.85, .88, .95), smoothstep(.5, .56, x)) * (.6 + .7 * fbm(q * 7.)), .28, .8, vec3(0), 0., 0.); } if (m < 2.5) return Mat(vec3(.92, .58, .2) * (.7 + .5 * fbm(q * 10.)), .3, .9, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.4, .21, .1) * (.6 + .8 * fbm(q * vec3(16, 2, 16))), .7, 0., vec3(0), 0., 0.); return Mat(vec3(.13, .33, .22) * (.7 + .5 * fbm(q * 12.)), .8, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy - vec2(0., -.05); float d = length(q), a = atan(q.y, q.x), n = fbm(vec3(d * 12., a * 2.2, 3.)); vec3 c = mix(vec3(.42, .17, .08), vec3(.06, .06, .14), smoothstep(.05, .4, d)); return c * (.5 + n); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(0, -.12, 0); q.yz *= rot(-.42); float a = atan(q.z, q.x), r = length(q.xz), n = fbm(vec3(a * 3., r * 5., q.y * 7.)), k = smoothstep(-.6, 1.3, sin(a * .5 + .9)); return (vec3(2.6, .95, .16) * exp(-pow((r - 1.02) * 6., 2.)) + vec3(4.5, 2.6, .9) * exp(-pow((r - 1.1) * 17., 2.))) * exp(-pow(q.y * 9., 2.)) * (.25 + 1.5 * n) * k * 1.25; }
