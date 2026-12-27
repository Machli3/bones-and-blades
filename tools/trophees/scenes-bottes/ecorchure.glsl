// Écorchure : la grande lame glisse sur la cuirasse et y laisse une entaille brûlante.
#define CAM vec3(.1, .2, 4.8)
#define CIBLE vec3(0., .02, 0.)
#define FOCALE 2.7
#define SOLEIL vec3(-.6, .75, .6)
#define SOLEILC vec3(1.6, 1.45, 1.35)
#define CIEL vec3(.26, .3, .46)
#define SOL vec3(.36, .13, .07)
#define CONTRE vec3(1.6, .6, .25)
#define EXPO .95
#define CERCLE vec3(.8, .42, .3)
#define SORT ((m > 1.5 && m < 4.5) && p.y > .2)
float cuir(vec3 p) { vec3 q = p - vec3(-.05, -.32, -.55); float b = ell(q, vec3(.92, 1.02, .62)); b = smin(b, ell(vec3(abs(q.x) - .3, q.y - .22, q.z - .2), vec3(.42, .4, .42)), .22); b = smax(b, -(length(vec2(q.x, q.y - 1.12)) - .4), .06); b = smax(b, -(length(vec2(abs(q.x) - 1.08, q.y - .62)) - .34), .06); return b; }
float ent(vec3 p) { float e = 9.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 q = p.xy - vec2(-.16 + .05 * f, -.4 - .17 * f); q *= rot(.55); float l = .5 - .11 * f; e = min(e, abs(q.y + .012 * sin(q.x * 17. + f)) + .055 * smoothstep(.0, 1., abs(q.x) / l) + 2. * max(abs(q.x) - l, 0.)); } return e; }
vec3 ep(vec3 p) { vec3 q = p - vec3(.1, .02, .42); q.xy *= rot(-1.02); q.yz *= rot(.1); q.xz *= rot(.45); return q; }
vec2 map(vec3 p) { float e = ent(p); vec2 r = vec2((cuir(p) + .05 * smoothstep(.06, 0., e) ) * .75, 1.); vec3 q = ep(p); float t = clamp((q.y + .62) / .3, 0., 1.), l = max(abs(q.x) * .3 + abs(q.z) - .052 * sqrt(t), max(-q.y - .62, q.y - 1.)); r = U(r, vec2(l * .8, 2.)); r = U(r, vec2(min(cap(q, vec3(-.34, 1.02, 0), vec3(.34, 1.02, 0), .058), min(sph(q - vec3(.35, 1.02, 0), .085), sph(q - vec3(-.35, 1.02, 0), .085))), 3.)); r = U(r, vec2(cyl(q - vec3(0, 1.32, 0), .06 + .008 * sin(q.y * 60.), .28, .02), 4.)); return U(r, vec2(sph(q - vec3(0, 1.66, 0), .1), 3.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float k = smoothstep(.05, .012, ent(p)); return Mat(mix(vec3(.42, .4, .44), vec3(.7, .42, .2), smoothstep(.03, .0, abs(abs(p.x + .05) - .012) ) * .6) * (.5 + .9 * fbm(p * 6.)), .34, .75, vec3(8., 2.6, .5) * k, 0., 0.); } if (m < 2.5) return Mat(vec3(.72, .77, .86) * (.7 + .5 * fbm(p * 8.)), .2, .85, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.95, .6, .22) * (.75 + .4 * fbm(p * 10.)), .3, .9, vec3(0), 0., 0.); return Mat(vec3(.32, .12, .08), .8, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy; float n = fbm(vec3(q * 5. + fbm(vec3(q * 4., 2.)), 5.)); return mix(vec3(.07, .05, .1), vec3(.42, .16, .1), smoothstep(.3, .75, n)) + vec3(.5, .2, .07) * exp(-7. * length(q - vec2(.1, .0))); }
vec3 lueur(vec3 p) { vec3 c = p - vec3(-.05, -.62, .2), s = p * 5.5, i = floor(s), g = fract(s) - .5, a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; float d = length(c * vec3(.8, .8, 1.)); return vec3(2.4, .85, .18) * exp(-9. * d) + step(.62, h3(i + 2.)) * vec3(9., 3.4, .8) * smoothstep(.1, 0., length(g - a * .7)) * smoothstep(1.15, .1, d); }
