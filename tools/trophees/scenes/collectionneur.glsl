// Collectionneur : l'anneau, l'orbe et l'amulette, liés par la même magie.
#define CAM vec3(0., .5, 5.)
#define CIBLE vec3(0., .15, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.55, .8, .6)
#define SOLEILC vec3(1.7, 1.4, 1.3)
#define CIEL vec3(.25, .22, .5)
#define SOL vec3(.15, .3, .42)
#define CONTRE vec3(.7, .9, 2.)
#define EXPO .92
#define CERCLE vec3(.5, .42, .72)
#define POINT vec3(0., .0, .3)
#define POINTC vec3(.5, .8, 1.9)
#define SORT (m < 7.5 && p.y > .5)
const vec3 A = vec3(-.78, .22, .15), B = vec3(0., .92, 0.), C = vec3(.8, .2, .15);
vec2 map(vec3 p) { vec3 q = p - A; q.xz *= rot(.5); q.xy *= rot(.25); vec2 r = vec2(length(vec2(length(q.xy) - .3, q.z * .6)) - .06, 1.); vec3 g = q - vec3(0, .38, 0); r = U(r, vec2(max(dot(abs(g), vec3(.577)) - .09, abs(g.y) - .1), 2.)); r = U(r, vec2(tore(q - vec3(0, .33, 0), .07, .025), 1.));
  q = p - B; r = U(r, vec2(sph(q, .3), 3.)); float a = atan(q.z, q.x), k = (floor(a / 1.5708) + .5) * 1.5708; vec3 e = q; e.xz *= rot(-k); float gr = max(abs(length(e.xy) - .33) - .022, max(abs(e.z) - .035, -e.x)); gr = max(gr, e.y - .12 ); r = U(r, vec2(gr * .8, 1.)); r = U(r, vec2(min(cone(q + vec3(0, .4, 0), .07, .13, .06), tore(q + vec3(0, .33, 0), .09, .03)), 1.));
  q = p - C; q.xz *= rot(-.4); vec3 m = q; float di = max(length(m.xy) - .3, abs(m.z) - .045) - .012; di = max(di, -max(length(m.xy) - .235, .03 - m.z)); r = U(r, vec2(di, 1.)); float an = atan(m.y, m.x), kk = (floor(an / .7854) + .5) * .7854; vec3 d = m; d.xy *= rot(-kk); r = U(r, vec2(sph(d - vec3(.3, 0, .02), .038), 4.)); r = U(r, vec2(ell(m - vec3(0, 0, .04), vec3(.15, .15, .085)), 5.)); for (int i = 0; i < 16; i++) { float f = float(i / 2); vec3 c = vec3((i % 2 == 0 ? 1. : -1.) * .25 * sin(f * .42 + .12), .36 + .075 * f, -.02 * f); r = U(r, vec2(tore(mod(f, 2.) < .5 ? (q - c).xzy : (q - c).yxz, .042, .013), 1.)); }
  vec3 s = p - vec3(0, -.88, 0); float n8 = max(max(abs(s.x), abs(s.z)), (abs(s.x) + abs(s.z)) * .7071); r = U(r, vec2(max(n8 - .72, abs(s.y) - .12) - .02, 6.)); r = U(r, vec2(max(n8 - .56, abs(s.y - .2) - .09) - .015, 6.)); r = U(r, vec2(max(abs(length(s.xz) - .4) - .02, abs(s.y - .305) - .012), 7.)); return U(r, vec2(p.y + 1.02 + .02 * smoothstep(.05, 0., craque(p.xz * 1.4)), 8.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(1., .68, .25) * (.75 + .4 * fbm(p * 9.)), .22, .85, vec3(.03, .015, 0), 0., 0.); if (m < 2.5) return Mat(vec3(1., .1, .15), .05, 0., vec3(1., .04, .07), .3, 0.); if (m < 3.5) { vec3 q = p - B; float v = fbm(q * 5. + 2. * fbm(q * 4.)); return Mat(vec3(.25, .2, .75), .04, 0., mix(vec3(.08, .05, .5), vec3(.7, .85, 2.6), smoothstep(.4, .7, v)) * .85, .4, 0.); } if (m < 4.5) return Mat(vec3(.9, .9, .95), .1, 0., vec3(.1), .3, 0.); if (m < 5.5) { vec2 q = (p - C).xy; return Mat(vec3(.1, .8, .5), .05, 0., vec3(.04, .85, .45) * (.4 + .8 * fbm(vec3(q * 9., 2.))), .3, 0.); } if (m < 6.5) return Mat(vec3(.36, .35, .45) * (.5 + .7 * fbm(p * 6.)), .8, 0., vec3(0), 0., 0.); if (m < 7.5) return Mat(vec3(.4, .7, 1.), .4, 0., vec3(.6, 1.5, 3.2), 0., 0.); return Mat(vec3(.17, .16, .24) * smoothstep(0., .06, craque(p.xz * 1.4)) * (.6 + .6 * fbm(p * 5.)), .7, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy; float d = length(q - vec2(0, .05)), n = fbm(vec3(q * 5. + 2. * fbm(vec3(q * 4., 3.)), 1.)); vec3 c = mix(vec3(.24, .2, .52), vec3(.035, .03, .11), smoothstep(.0, .42, d)); c += vec3(.2, .16, .45) * smoothstep(.45, .8, n) * .7; for (int i = 0; i < 2; i++) { float x = abs(q.x) - .3 - .09 * float(i); c = mix(c, vec3(.06, .055, .14) * (1. + smoothstep(.0, -.03, x)), smoothstep(.028, .024, abs(x))); } return c; }
float fil(vec3 p, vec3 a, vec3 b, float s) { vec3 l = b - a; float h = clamp(dot(p - a, l) / dot(l, l), 0., 1.); vec3 c = a + l * h; float e = sin(h * PI); c += normalize(c - vec3(0, .35, 0)) * .14 * e + .045 * e * vec3(sin(h * 17. + s), cos(h * 14. + s), sin(h * 11. + s)); return length(p - c); }
vec3 lueur(vec3 p) { float f = min(fil(p, A, B, 0.), min(fil(p, B, C, 2.), fil(p, C, A, 4.))); vec3 q = p - vec3(0, -.55, 0); float co = exp(-pow(length(q.xz) / (.3 + .12 * q.y), 2.) * 2.) * smoothstep(-.1, .05, q.y) * exp(-2. * max(q.y, 0.)); vec3 s = p * 3.6, i = floor(s), g = fract(s) - .5, b = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return vec3(1.1, 2.2, 4.8) * exp(-f * f * 300.) * 4. + vec3(.12, .25, .7) * exp(-f * 16.) * .6 + vec3(.05, .13, .34) * co + step(.86, h3(i + 2.)) * vec3(1.4, 2., 3.6) * smoothstep(.055, 0., length(g - b * .8)); }
