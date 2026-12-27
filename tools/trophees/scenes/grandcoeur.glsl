// Grand cœur : un coffre ouvert, et le rubis en forme de cœur posé sur l'or.
#define CAM vec3(1.1, 1.35, 5.)
#define CIBLE vec3(0., .16, 0.)
#define FOCALE 2.85
#define SOLEIL vec3(-.6, .8, .55)
#define SOLEILC vec3(1.3, 1.1, .95)
#define CIEL vec3(.2, .18, .34)
#define SOL vec3(.2, .1, .08)
#define CONTRE vec3(1.2, .4, .45)
#define EXPO .95
#define CERCLE vec3(.9, .5, .3)
#define POINT vec3(0., .35, .15)
#define POINTC vec3(2.1, .95, .4)
#define SORT (m > 4.5 && m < 5.5 && p.y > .4)
float tas(vec2 x) { return .0 + .26 * exp(-2.2 * dot(x, x)) + .02 * bruit(vec3(x * 7., 1.)); }
float pieces(vec3 p, float s) { vec3 q = p / s; vec2 id = floor(q.xz); float d = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = id + vec2(i, j), c = k + .5 + .5 * (vec2(h3(vec3(k, 1.)), h3(vec3(k, 2.))) - .5); vec3 w = q - vec3(c.x, tas(c * s) / s + .15 * h3(vec3(k, 5.)), c.y); w.xy *= rot((h3(vec3(k, 3.)) - .5) * 1.3); w.yz *= rot((h3(vec3(k, 4.)) - .5) * 1.3); d = min(d, cyl(w, .6, .07, .02)); } return min(d, (q.y - tas(p.xz) / s + .12) * .8) * s; }
vec2 map(vec3 p) { vec3 q = p - vec3(0, -.38, 0); float c = max(bte(q, vec3(.95, .42, .6), .03), -bte(q - vec3(0, .25, 0), vec3(.86, .5, .51), .02)); vec2 r = vec2(c, 1.); vec3 b = q; b.x = abs(b.x); float fe = max(bte(q, vec3(.985, .45, .635), .03), -bte(q - vec3(0, .25, 0), vec3(.86, .55, .51), .02)); float ba = min(abs(b.x - .52) - .075, min(abs(b.x - .94) - .07, min(abs(q.y - .4) - .055, abs(q.y + .4) - .06))); r = U(r, vec2(max(fe, ba), 2.));
  vec3 l = p - vec3(0, .06, -.62); l.yz *= rot(1.08); l -= vec3(0, 0, .6); float cy = length(vec2(l.y * 1.15, l.z)) - .62; float co = max(max(abs(cy + .03) - .035, -l.y), abs(l.x) - .95); r = U(r, vec2(co * .8, 1.)); float cb = max(max(abs(cy) - .045, -l.y), abs(l.x) - .985); vec3 bl = vec3(abs(l.x), l.yz); r = U(r, vec2(max(cb, min(abs(bl.x - .52) - .075, min(abs(bl.x - .94) - .07, l.y - .07))) * .8, 2.)); r = U(r, vec2(max(max(cy + .02, -l.y), abs(bl.x - .92) - .035) * .8, 1.));
  if (abs(p.x) < 1. && abs(p.z) < .7) { float g = max(pieces(p - vec3(0, .02, 0), .15), bte(p - vec3(0, .15, 0), vec3(.86, .6, .51), 0.)); r = U(r, vec2(g * .6, 3.)); } for (int i = 0; i < 9; i++) { float f = float(i); vec3 w = p - vec3(-1.2 + .3 * f + .1 * h1(f), -.79 + .02 * h1(f), .82 + .32 * h1(f + 3.)); w.xy *= rot((h1(f + 6.) - .5) * .7); r = U(r, vec2(cyl(w, .1, .013, .004), 3.)); }
  vec3 h = p - vec3(0, .72, .2); h.xz *= rot(.18); h.xy *= rot(-.1); float he = coeur(h / .72) * .72; he = max(he, dot(abs(h), normalize(vec3(.55, .3, 1.))) - .23); r = U(r, vec2(he, 5.)); r = U(r, vec2(bte(q - vec3(0, .3, .65), vec3(.11, .14, .04), .02), 4.)); return U(r, vec2(p.y + .82, 6.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.42, .2, .1) * (.45 + .9 * fbm(p * vec3(2, 14, 14))) * (.6 + .4 * smoothstep(.0, .06, abs(fract(p.y * 5.) - .5))), .7, 0., vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.42, .42, .48) * (.5 + .8 * fbm(p * 8.)), .4, .75, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(1., .67, .2) * (.75 + .4 * fbm(p * 9.)), .28, .8, vec3(.08, .04, 0), 0., 0.); if (m < 4.5) return Mat(vec3(.95, .62, .22), .3, .9, vec3(0), 0., 0.); if (m < 5.5) return Mat(vec3(.92, .04, .12), .07, 0., vec3(.3, .0, .03) * (.2 + 1.2 * fbm(p * 5.)), .25, 0.); return Mat(vec3(.3, .24, .26) * (.55 + .6 * fbm(p * 5.)) * smoothstep(0., .07, craque(p.xz * 1.3)), .8, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy - vec2(-.02, -.1); float a = atan(q.x, q.y), d = length(q); vec3 c = mix(vec3(.5, .16, .2), vec3(.06, .045, .11), smoothstep(0., .42, d)); return c + vec3(1., .5, .25) * pow(.5 + .5 * sin(a * 11. + 4. * bruit(vec3(a * 2., 1., 1.))), 3.) * exp(-5. * d) * .8; }
vec3 lueur(vec3 p) { vec3 s = p * 3.6, i = floor(s), g = fract(s) - .5, b = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return vec3(.16, .04, .035) * exp(-3.5 * max(length(p - vec3(0, .62, .12)) - .35, 0.)) + vec3(.12, .06, .015) * exp(-4. * length(p - vec3(0, .15, 0))) + step(.85, h3(i + 2.)) * step(0., p.y) * vec3(4., 2.2, .8) * smoothstep(.055, 0., length(g - b * .8)); }
