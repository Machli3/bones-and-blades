// Premier pas : le poteau, la lanterne, et la route qui part vers les montagnes.
#define CAM vec3(0., .9, 5.2)
#define CIBLE vec3(0., .35, 0.)
#define FOCALE 2.45
#define SOLEIL vec3(.55, .5, -.35)
#define SOLEILC vec3(2.2, 1.5, .8)
#define CIEL vec3(.45, .55, .75)
#define SOL vec3(.2, .24, .12)
#define CONTRE vec3(1.4, .9, .5)
#define EXPO .85
#define CERCLE vec3(.42, .72, .5)
#define BRUME .0035
#define LOIN 40.
#define PAS 220
float che(float z) { return .55 * sin(z * .55 + .5) + .1 * z * sin(z * .2); }
float rel(vec3 p) { float c = abs(p.x - che(p.z)), l = .34 + .02 * p.z; return .5 * fbm(vec3(p.xz * .45, 1.)) - .35 + .3 * smoothstep(1., 5., abs(p.x)) - .1 * smoothstep(l + .15, l, c) + .02 * fbm(vec3(p.xz * 6., 1.)); }
float arbre(vec3 p, float h) { float d = ell(p - vec3(0, h * .75, 0), vec3(h * .32, h * .36, h * .32)) - h * .16 * (fbm(p * 5. / h) - .4); return min(d * .7, cap2(p, vec3(0, -.1, 0), vec3(0, h * .6, 0), .05 * h, .03 * h)); }
vec2 map(vec3 p) { vec2 r = vec2((p.y - rel(p)) * .6, 1.); vec3 q = p - vec3(-.78, 0, 2.); r = U(r, vec2(cyl(q - vec3(0, .55, 0), .042 - .008 * q.y, .85, .02), 2.)); vec3 a = q - vec3(.2, 1.1, .05); a.xy *= rot(.06); r = U(r, vec2(max(bte(a, vec3(.36, .095, .025), .01), (abs(a.y) + a.x - .37) * .7), 2.)); a = q - vec3(-.05, .84, .05); a.xz *= rot(-.35); a.xy *= rot(-.08); r = U(r, vec2(max(bte(a, vec3(.3, .085, .025), .01), (abs(a.y) - a.x - .32) * .7), 2.)); r = U(r, vec2(cap(q, vec3(0, 1.32, 0), vec3(-.26, 1.36, .05), .016), 3.)); vec3 l = q - vec3(-.26, 1.14, .05); r = U(r, vec2(cyl(l, .06, .075, .01), 4.)); r = U(r, vec2(min(cone(l - vec3(0, .11, 0), .035, .085, .015), min(cyl(l + vec3(0, .09, 0), .078, .015, .005), cap(l, vec3(0, .12, 0), vec3(0, .22, 0), .007))), 3.));
  vec3 s = p - vec3(-.42, .19, 2.3); r = U(r, vec2(smin(ell(s, vec3(.15, .18, .12)), ell(s - vec3(0, .15, .02), vec3(.13, .07, .12)), .04), 5.)); r = U(r, vec2(cap(s, vec3(-.17, .23, 0), vec3(.17, .23, 0), .055), 6.));
  r = U(r, vec2(arbre(p - vec3(2.3, .15, -1.5), 1.7), 7.)); r = U(r, vec2(arbre(p - vec3(-2.6, .1, -2.5), 2.), 7.)); r = U(r, vec2(arbre(p - vec3(3.6, .2, -5.), 2.2), 7.)); return U(r, vec2(arbre(p - vec3(-2.4, .1, -7.), 1.8), 7.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float c = abs(p.x - che(p.z)), l = .34 + .02 * p.z, k = smoothstep(l + .12, l - .02, c + .12 * (fbm(p * 5.) - .5)); vec3 h = mix(vec3(.2, .33, .1), vec3(.52, .52, .18), fbm(p * 1.6 + 3.)); vec2 fg = p.xz * 9.; float f = step(.72, h3(floor(vec3(fg, 1.)))) * smoothstep(.34, .22, length(fract(fg) - .5)) * (1. - k) * step(p.z, 4.); h = mix(h, vec3(.95, .85, .5), f * .6); return Mat(mix(h, vec3(.74, .56, .36), k) * (.75 + .5 * fbm(p * 7.)), .95, 0., vec3(0), .3, 0.); } if (m < 2.5) return Mat(vec3(.46, .27, .14) * (.6 + .8 * fbm(p * vec3(3, 22, 22))), .85, 0., vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.2, .16, .14), .4, .7, vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(1., .7, .3), .4, 0., vec3(3.5, 1.7, .4), 0., 0.); if (m < 5.5) return Mat(vec3(.5, .24, .1) * (.7 + .5 * fbm(p * 14.)), .8, 0., vec3(0), 0., 0.); if (m < 6.5) return Mat(mix(vec3(.65, .12, .1), vec3(.85, .7, .45), step(.5, fract(p.x * 12.))), .9, 0., vec3(0), 0., 0.); return Mat(mix(vec3(.13, .25, .1), vec3(.62, .5, .14), smoothstep(-.2, .8, n.y + .5 * fbm(p * 5.) - .3)), .9, 0., vec3(0), .6, 0.); }
vec3 fond(vec3 r, vec2 u) { float a = atan(r.x, -r.z), y = r.y; vec3 c = mix(vec3(1.2, .72, .38), vec3(.1, .32, .64), smoothstep(-.02, .24, y)); vec2 s = vec2(a, y) - vec2(.2, .1); c += vec3(1.3, .9, .4) * smoothstep(.05, .044, length(s)) + vec3(.8, .42, .12) * exp(-7. * length(s)); c = mix(c, vec3(1.3, .95, .75), smoothstep(.5, .72, fbm(vec3(a * 4., y * 13., 2.))) * .75); for (int i = 0; i < 3; i++) { float f = float(i), z = a * (3.5 + 1.5 * f) + f * 11., h = -.1; for (int k = 0; k < 6; k++) { float g = float(k) + 9. * f, px = -.62 + .25 * float(k) + .12 * (h1(g) - .5), pt = i == 0 ? .08 + .16 * h1(g + 2.) + (k == 2 ? .1 : 0.) : .04 + .07 * h1(g + 5.) - .03 * f; h = max(h, pt - abs(a - px) * (i == 0 ? .95 : .5)); } h += .035 * (fbm(vec3(a * 22., f, 1.)) - .5); vec3 mo = mix(vec3(.55, .55, .7), vec3(.3, .4, .45), f * .5); float ne = smoothstep(.0, .03, y - .06 - .05 * bruit(vec3(a * 34., 1., 1.)) - .03 * bruit(vec3(a * 80., y * 30., 1.))) * step(f, .5); c = mix(c, mix(mo, vec3(1.1, .88, .78), ne), smoothstep(.003, -.003, y - h)); } return c; }
vec3 lueur(vec3 p) { return vec3(.35, .16, .04) * exp(-8. * length(p - vec3(-1.04, 1.14, 2.05))); }
