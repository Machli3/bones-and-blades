// À sec : la coupe d'arcane renversée, sa dernière goutte, et la terre qui se fend.
#define CAM vec3(0., .85, 5.)
#define CIBLE vec3(-.1, -.06, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(.6, .7, .4)
#define SOLEILC vec3(2., 1.45, .9)
#define CIEL vec3(.4, .42, .55)
#define SOL vec3(.4, .22, .12)
#define CONTRE vec3(.6, 1., 1.8)
#define EXPO .85
#define POINT vec3(-.85, -.5, .4)
#define POINTC vec3(.2, .75, 1.7)
#define CERCLE vec3(.62, .6, .62)
#define BRUME .003
vec3 co(vec3 p) { vec3 q = p - vec3(.15, -.05, 0); q.xy *= rot(-1.92); q.xz *= rot(.2); return q; }
float terre(vec2 x) { return -.72 + .05 * fbm(vec3(x * 3., 1.)) - .14 * smoothstep(.09, .02, craque(x * 1.45)) - .25 * exp(-3. * dot(x - vec2(-.93, .35), x - vec2(-.93, .35))); }
vec2 map(vec3 p) { vec3 q = co(p); float y = q.y, r0 = length(q.xz); float pr = .56 * sqrt(clamp((y - .02) / .72, 0., 1.)); float bol = max(abs(r0 - pr) * .7 - .025, max(-y + .02, y - .74)); bol = min(bol, tore(q - vec3(0, .74, 0), .56, .035)); float pied = cyl(q - vec3(0, -.3, 0), .055, .36, .02); pied = smin(pied, sph(q - vec3(0, -.22, 0), .11), .08); pied = smin(pied, cyl(q - vec3(0, -.66, 0), .33 - .2 * smoothstep(-.7, -.55, y), .05, .03), .08); vec2 r = vec2(min(bol, pied) * .8, 1.); float a = atan(q.z, q.x); vec3 e = q; float k = floor(a / .7854 + .5) * .7854; e.xz *= rot(-k); r = U(r, vec2(ell(e - vec3(.5, .52, 0), vec3(.05, .075, .06)), 2.)); r = U(r, vec2((p.y - terre(p.xz)) * .6, 3.));
  vec3 g = p - vec3(-.62, -.28, .1); float go = smin(sph(g, .085), cap2(g, vec3(0), vec3(.03, .22, 0), .06, .004), .05); r = U(r, vec2(go * .8, 4.)); r = U(r, vec2(ell(p - vec3(-.93, -.9, .35), vec3(.36, .06, .28)) * .8, 5.)); r = U(r, vec2(sph(p - vec3(-.62, -.52, .1), .03), 4.)); return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.78, .76, .8) * (.45 + .8 * fbm(p * 7.)), .25, .85, vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.06, .16, .22), .15, 0., vec3(.0, .03, .06), 0., 0.); if (m < 3.5) { float k = craque(p.xz * 1.45); return Mat(mix(vec3(.12, .06, .04), vec3(.72, .46, .27), smoothstep(.02, .12, k)) * (.7 + .5 * fbm(p * 7.)), .95, 0., vec3(0), 0., 0.); } return Mat(vec3(.2, .7, 1.), .05, 0., vec3(.04, .42, 1.15) * (m < 4.5 ? 1. : .5), 1., m < 4.5 ? 0. : .5); }
vec3 fond(vec3 r, vec2 u) { vec3 c = mix(vec3(1.05, .66, .4), vec3(.36, .5, .66), smoothstep(-.18, .16, r.y)); float a = atan(r.x, -r.z); float h = -.035 + .045 * smoothstep(.45, .55, bruit(vec3(a * 7., 1., 1.))) + .01 * fbm(vec3(a * 20.)); c = mix(c, vec3(.7, .42, .32), smoothstep(.004, -.004, r.y - h)); vec2 s = r.xy - vec2(.2, .09); return c + vec3(1.2, .9, .5) * smoothstep(.055, .05, length(s)) + vec3(.6, .35, .12) * exp(-7. * length(s)); }
vec3 lueur(vec3 p) { return vec3(.04, .2, .42) * (exp(-7. * length(p - vec3(-.62, -.28, .1))) + exp(-5. * length(p - vec3(-.93, -.6, .35)))) * 1.6; }
