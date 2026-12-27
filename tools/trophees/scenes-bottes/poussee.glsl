// Poussée : le marteau part droit devant, l'air se froisse en anneaux.
#define CAM vec3(-.9, .45, 4.8)
#define CIBLE vec3(0., .0, 0.)
#define FOCALE 2.7
#define SOLEIL vec3(-.6, .8, .55)
#define SOLEILC vec3(1.55, 1.5, 1.45)
#define CIEL vec3(.3, .42, .62)
#define SOL vec3(.2, .18, .18)
#define CONTRE vec3(.6, 1.1, 1.5)
#define EXPO .98
#define CERCLE vec3(.46, .62, .82)
#define SORT (m < 4.5 && p.x < -.6)
vec3 ma(vec3 p) { vec3 q = p - vec3(-.22, .12, .1); q.xy *= rot(-.1); return q; }
vec2 map(vec3 p) { vec3 q = ma(p); float t = bte(q, vec3(.5, .27, .27), .05); t = max(t, (abs(q.y) + abs(q.z) - .45) * .7); t = smin(t, bte(q - vec3(.47, 0, 0), vec3(.1, .35, .35), .04), .04); t = min(t, cone((q + vec3(.68, 0, 0)).yxz * vec3(1, -1, 1), .24, .2, .01)); vec2 r = vec2(t, 1.); r = U(r, vec2(bte(q, vec3(.15, .32, .32), .03), 2.)); vec3 h = q; h.xy *= rot(-.22); r = U(r, vec2(cyl(h + vec3(0, .85, 0), .062, .85, .02), 3.)); r = U(r, vec2(cyl(h + vec3(0, 1.25, 0), .078 + .008 * sin(q.y * 60.), .32, .02), 4.)); r = U(r, vec2((p.y + .98 + .1 * fbm(p * 3.)) * .7, 5.));
  for (int i = 0; i < 12; i++) { float f = float(i), a = f * 2.4; vec3 c = p - vec3(.62 + .6 * h1(f), .1 + sin(a) * (.3 + .45 * h1(f + 4.)), cos(a) * .55); c.xy *= rot(f); c.yz *= rot(f * 2.); r = U(r, vec2(bte(c, vec3(.075, .05, .05) * (.5 + h1(f + 8.)), .01), 6.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { vec3 q = ma(p); if (m < 1.5) return Mat(vec3(.45, .5, .6) * (.5 + .85 * fbm(q * 7.)), .32, .8, vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.92, .6, .22) * (.7 + .5 * fbm(q * 9.)), .3, .9, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.4, .21, .1) * (.6 + .8 * fbm(q * vec3(16, 2, 16))), .7, 0., vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.1, .22, .45), .8, 0., vec3(0), 0., 0.); if (m < 5.5) return Mat(vec3(.27, .29, .33) * (.5 + .9 * fbm(p * 5.)), .9, 0., vec3(0), 0., 0.); return Mat(vec3(.42, .42, .46), .85, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = u - vec2(.35, .1); float s = fbm(vec3(u.x * 1.3, u.y * 9., 2.)); vec3 c = mix(vec3(.55, .72, .85), vec3(.07, .12, .25), smoothstep(.1, 1.15, length(q))); return c * (.55 + .8 * s); }
vec3 lueur(vec3 p) { vec3 q = ma(p); float r = length(q.yz), s = 0.; for (int i = 0; i < 3; i++) { float f = float(i); s += exp(-pow((r - (.42 + .2 * f)) * 17., 2.) - pow((q.x - (.72 + .24 * f)) * 15., 2.)) * (1. - .22 * f); } return vec3(1.7, 2.7, 3.4) * s * 1.7 + vec3(.5, .8, 1.) * exp(-8. * length(q - vec3(.62, 0, 0))); }
