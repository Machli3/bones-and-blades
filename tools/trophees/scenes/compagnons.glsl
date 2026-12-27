// Compagnons : le feu de camp, quatre sacs autour, la forêt derrière.
#define CAM vec3(0., 1.25, 5.6)
#define CIBLE vec3(0., .28, 0.)
#define FOCALE 2.6
#define SOLEIL vec3(-.5, .8, -.2)
#define SOLEILC vec3(.22, .32, .6)
#define CIEL vec3(.08, .12, .26)
#define SOL vec3(.06, .05, .05)
#define CONTRE vec3(.2, .3, .6)
#define EXPO 1.35
#define CERCLE vec3(.9, .5, .3)
#define POINT vec3(0., .05, .15)
#define POINTC vec3(5., 2., .5)
#define BRUME .002
float tente(vec3 p, float s) { p /= s; float t = max(abs(p.x) * .82 + p.y * .57 - .56, abs(p.z) - .75); t = max(t, -p.y); float v = max(abs(p.x) * .82 + (p.y + .04) * .57 - .5, -(p.z - .1)); v = max(v, abs(p.x) - .04 - .42 * (1. - p.y / .95)); return max(t, -v) * s; }
float pin(vec3 p, float h) { float d = cap(p, vec3(0), vec3(0, h * .4, 0), .06); for (int i = 0; i < 4; i++) d = min(d, cone(p - vec3(0, h * (.35 + .18 * float(i)), 0), h * .16, h * (.24 - .045 * float(i)), .01)); return d; }
vec2 map(vec3 p) { vec2 r = vec2((p.y + .5 - .1 * fbm(vec3(p.xz * 1.6, 1.))) * .9, 1.); vec3 q = p - vec3(0, -.42, .15); for (int i = 0; i < 5; i++) { vec3 w = q; w.xz *= rot(float(i) * 1.257 + .3); r = U(r, vec2(cap2(w, vec3(.42, .02, 0), vec3(.02, .3, 0), .06, .045), 2.)); } float a = atan(q.z, q.x), k = (floor(a / .571) + .5) * .571; vec3 e = q; e.xz *= rot(-k); r = U(r, vec2(ell(e - vec3(.58, 0, 0), vec3(.1, .1, .14)) - .02 * bruit(p * 9.), 3.));
  vec3 t = p - vec3(-1.25, -.45, -.95); t.xz *= rot(-.62); r = U(r, vec2(tente(t, 1.15), 4.)); t = p - vec3(1.3, -.45, -1.05); t.xz *= rot(.6); r = U(r, vec2(tente(t, 1.2), 5.));
  vec3 l = p - vec3(-.95, -.34, .75); l.xz *= rot(-.75); r = U(r, vec2(cyl(l.yxz, .13, .42, .03), 2.)); l = p - vec3(1., -.34, .72); l.xz *= rot(.75); r = U(r, vec2(cyl(l.yxz, .13, .42, .03), 2.)); vec3 c = p - vec3(-.72, -.13, .82); r = U(r, vec2(min(max(cyl(c, .07, .08, .01), -cyl(c - vec3(0, .05, 0), .055, .08, .0)), tore((c - vec3(-.085, 0, 0)).xzy, .04, .012)), 6.)); c = p - vec3(.82, -.13, .85); r = U(r, vec2(min(max(cyl(c, .07, .08, .01), -cyl(c - vec3(0, .05, 0), .055, .08, .0)), tore((c - vec3(.085, 0, 0)).xzy, .04, .012)), 6.));
  vec3 s = p - vec3(.38, .1, .95); s.xy *= rot(-.38); s.yz *= rot(-.2); r = U(r, vec2(max(abs(s.x) - .04, abs(s.z) - .012) < .1 && abs(s.y) < .6 ? max(max(abs(s.x) - .04, abs(s.z) - .012), abs(s.y) - .55) : max(length(s) - .6, .05), 6.)); r = U(r, vec2(min(bte(s - vec3(0, .3, 0), vec3(.16, .025, .03), .01), cap(s, vec3(0, .32, 0), vec3(0, .55, 0), .028)), 7.));
  for (int i = 0; i < 9; i++) { float f = float(i); r = U(r, vec2(pin(p - vec3(-3.4 + .85 * f + .3 * h1(f), -.5, -2.6 - 1.4 * h1(f + 3.)), 2.4 + 1.2 * h1(f + 6.)), 8.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.3, .28, .15) * (.5 + .9 * fbm(p * 5.)), .95, 0., vec3(0), 0., 0.); if (m < 2.5) { float b = smoothstep(.45, .1, length(p - vec3(0, -.2, .15))); return Mat(vec3(.34, .19, .1) * (.6 + .7 * fbm(p * vec3(7, 18, 18))), .9, 0., vec3(3., .7, .08) * b * smoothstep(.4, .7, fbm(p * 11.)), 0., 0.); } if (m < 3.5) return Mat(vec3(.36, .34, .36), .9, 0., vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.72, .5, .27) * (.75 + .5 * fbm(p * 5.)), .95, 0., vec3(0), .8, 0.); if (m < 5.5) return Mat(vec3(.5, .2, .16) * (.75 + .5 * fbm(p * 5.)), .95, 0., vec3(0), .8, 0.); if (m < 6.5) return Mat(vec3(.6, .6, .64), .3, .8, vec3(0), 0., 0.); if (m < 7.5) return Mat(vec3(.8, .5, .2), .35, .8, vec3(0), 0., 0.); return Mat(vec3(.07, .14, .13) * (.6 + .8 * fbm(p * 5.)), .95, 0., vec3(0), .2, 0.); }
vec3 fond(vec3 r, vec2 u) { float a = atan(r.x, -r.z), y = r.y + .16; vec3 c = mix(vec3(.12, .2, .36), vec3(.012, .02, .08), smoothstep(-.05, .4, y)); vec2 v = rot(.7) * vec2(a, y - .15); c += vec3(.2, .22, .38) * exp(-v.y * v.y * 90.) * smoothstep(.3, .8, fbm(vec3(v * vec2(6, 12), 2.))); vec2 g = vec2(a, y) * 56.; return c + step(.9, h3(vec3(floor(g), 2.))) * smoothstep(.3, 0., length(fract(g) - .5)) * vec3(1.4, 1.35, 1.2); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(0, -.4, .15); float y = q.y; q.x += .06 * sin(y * 9.) * y; float w = .36 * smoothstep(-.1, .15, y) * smoothstep(1.05, .1, y) + .01, n = fbm(p * vec3(6, 3.2, 6) + vec3(0, 4., 0)), r = length(q.xz) / w + (n - .45) * 2.2; float f = y > -.1 && y < 1.1 ? exp(-max(r, 0.) * max(r, 0.) * 1.8) : 0.; vec3 c = mix(vec3(2.4, .42, .04), vec3(4.6, 2.5, .6), exp(-r * r * 2.) * smoothstep(.8, .05, y)); vec3 s = p * 4.4, i = floor(s), g = fract(s) - .5, b = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return c * f * 4.2 + vec3(.24, .08, .016) * exp(-2.6 * length(p - vec3(0, .1, .15))) + step(.8, h3(i + 2.)) * step(length(p.xz), .8) * step(.2, p.y) * vec3(6., 2.2, .4) * smoothstep(.07, 0., length(g - b * .8)); }
