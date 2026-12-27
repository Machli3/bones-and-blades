// Le destin hésite : un dé d'or et un dé d'ombre sur la même balance, entre le jour et la nuit.
#define CAM vec3(0., .25, 5.4)
#define CIBLE vec3(0., .05, 0.)
#define FOCALE 2.85
#define SOLEIL vec3(-.7, .7, .55)
#define SOLEILC vec3(2.1, 1.65, 1.1)
#define CIEL vec3(.35, .42, .65)
#define SOL vec3(.3, .2, .18)
#define CONTRE vec3(.7, .8, 1.7)
#define EXPO .85
#define SORT (m < 1.5 && p.y > .9)
const float I = .13;
vec3 plat(vec3 p, float s) { return p - vec3(s * 1.08 * cos(I), .72 - s * 1.08 * sin(I), 0); }
vec2 map(vec3 p) { float d = cyl(p - vec3(0, .0, 0), .05, .95, .02); d = smin(d, cyl(p - vec3(0, -.98, 0), .5 - .25 * smoothstep(-1., -.8, p.y), .1, .05), .1); d = smin(d, sph(p - vec3(0, -.62, 0), .1), .08); d = smin(d, sph(p - vec3(0, .1, 0), .085), .08); d = min(d, sph(p - vec3(0, 1.05, 0), .1)); vec3 b = p - vec3(0, .74, 0); b.xy *= rot(-I); d = min(d, cap2(vec3(abs(b.x), b.y - .06 * cos(b.x * 2.6), b.z), vec3(0), vec3(1.1, 0, 0), .065, .03)); d = min(d, tore(vec3(p.x, p.z, p.y - .74), .11, .028)); vec2 r = vec2(d, 1.);
  for (int i = 0; i < 2; i++) { float s = float(i) * 2. - 1.; vec3 q = plat(p, s); float a = atan(q.z, q.x), k = floor(a / 2.0944 + .5) * 2.0944; vec3 e = q; e.xz *= rot(-k); r = U(r, vec2(cap(e, vec3(0), vec3(.47, -.95, 0), .011), 1.)); vec3 c = q - vec3(0, -.72, 0); float bol = max(abs(length(c) - .5) - .018, c.y + .22); r = U(r, vec2(bol, 1.)); r = U(r, vec2(tore(c + vec3(0, .22, 0), .45, .028), 1.)); r = U(r, vec2(d20(poseDe(q - vec3(0, -.78, 0), vec3(-s * .2, .12, 1.), s * .15), .31), s < 0. ? 2. : 3.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.92, .62, .26) * (.65 + .6 * fbm(p * 8.)), .32, .85, vec3(0), 0., 0.); float s = m < 2.5 ? -1. : 1.; vec2 f = faceDe(poseDe(plat(p, s) - vec3(0, -.78, 0), vec3(-s * .2, .12, 1.), s * .15), .31, s < 0. ? 20. : 1.); if (s < 0.) return Mat(mix(mix(vec3(1., .66, .2), vec3(1., .88, .55), f.y), vec3(.3, .08, .02), f.x), .35, .5, vec3(.16, .09, .02), 0., 0.); return Mat(mix(mix(vec3(.07, .06, .13), vec3(.32, .28, .5), f.y), vec3(.9, .85, 1.), f.x), .3, .2, vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float x = r.x + .07 * (fbm(vec3(r.xy * 7., 1.)) - .5) * 2. - .05 * sin(r.y * 9.), k = smoothstep(-.035, .035, x); vec3 j = mix(vec3(1.25, .8, .42), vec3(.38, .66, .92), smoothstep(-.2, .3, r.y)), n = mix(vec3(.16, .13, .34), vec3(.02, .03, .12), smoothstep(-.2, .3, r.y)); vec2 so = r.xy - vec2(-.2, .2); float a = atan(so.y, so.x), d = length(so); j += vec3(1.3, .95, .4) * smoothstep(.052, .045, d) + vec3(.8, .5, .15) * exp(-8. * d) * (.7 + .5 * sin(a * 14.)); j = mix(j, vec3(1.25, 1.1, .95), smoothstep(.5, .75, fbm(vec3(r.xy * vec2(6, 16), 3.))) * .7); vec2 l = r.xy - vec2(.2, .2); float cr = smoothstep(.054, .048, length(l)) * smoothstep(.044, .05, length(l - vec2(.024, .012))); n += vec3(1.3, 1.25, 1.05) * cr + vec3(.12, .14, .3) * exp(-9. * length(l)); vec2 g = r.xy * 52.; n += step(.93, h3(vec3(floor(g), 2.))) * smoothstep(.3, 0., length(fract(g) - .5)) * vec3(1.4); return mix(j, n, k); }
vec3 lueur(vec3 p) { return vec3(0); }
