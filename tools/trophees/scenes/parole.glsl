// Parole tenue : le contrat roulé, son ruban et son sceau de cire, sur la table du soir.
#define CAM vec3(0., 1.7, 4.4)
#define CIBLE vec3(-.05, -.14, 0.)
#define FOCALE 2.85
#define SOLEIL vec3(-.65, .75, .25)
#define SOLEILC vec3(2.1, 1.45, .85)
#define CIEL vec3(.25, .22, .3)
#define SOL vec3(.3, .14, .08)
#define CONTRE vec3(.5, .6, 1.1)
#define EXPO .92
#define CERCLE vec3(.42, .72, .5)
#define POINT vec3(-1.15, .55, -.55)
#define POINTC vec3(2.6, 1.3, .4)
vec3 ro2(vec3 p) { vec3 q = p - vec3(.02, -.18, .1); q.xz *= rot(.42); return q; }
vec2 map(vec3 p) { vec2 r = vec2(p.y + .5 + .012 * smoothstep(.04, 0., abs(fract(p.z * 1.1) - .5) * .9), 1.); vec3 q = ro2(p); float a = atan(q.z, q.y), l = length(q.yz), sp = abs(mod(l - .035 * a / 6.283 - .012, .035) - .0175) - .012, en = .025 * bruit(vec3(a * 2., q.x > 0. ? 1. : 5., 3.)); float co = max(l - .3 - .014 * sin(q.x * 3.), abs(q.x) - 1.02 - en); co = max(co, -max(-(l - .27), 0.) * 0. ); float cre = max(sp, abs(q.x) - 1.03 - en); r = U(r, vec2(abs(q.x) > .98 ? max(max(l - .3, abs(q.x) - 1.03 - en), min(sp, .3 - l + .0) ) * .7 : co * .9, 2.)); r = U(r, vec2(max(abs(l - .31) - .02, abs(q.x - .05) - .1) * .9, 3.));
  vec3 s = (q - vec3(.05, .2, .27)) / 1.2; s.yz *= rot(.64); float an = atan(s.y, s.x); s.z -= .0; float ci = length(s.xy) - .25 - .025 * sin(an * 5. + 1.) - .015 * sin(an * 9.); float se = max(ci, abs(s.z) - .055) - .02; se = max(se, -max(length(s.xy) - .185, .03 - s.z)); vec3 h = s; h.z = max(h.z, 0.); se = min(se, max(coeur(vec3(h.xy * 5.2, 0)) / 5.2, abs(s.z - .035) - .03)); r = U(r, vec2(se * .9, 4.));
  for (int i = 0; i < 2; i++) { float f = float(i) * 2. - 1.; vec3 w = p - vec3(.12 + f * .09, -.42, .55); w.x -= f * .22 * w.z + .03 * sin(w.z * 9.); r = U(r, vec2(bte(w - vec3(0, -.03 + .025 * sin(w.z * 7. + f), .22), vec3(.075, .012, .32), .008) * .8, 3.)); }
  vec3 k = p - vec3(-1.15, -.5, -.55); r = U(r, vec2(cyl(k - vec3(0, .35, 0), .13 + .015 * sin(atan(k.z, k.x) * 5.), .36, .04), 5.)); r = U(r, vec2(cyl(k - vec3(0, .02, 0), .27, .03, .02), 6.)); r = U(r, vec2(cap(k, vec3(0, .7, 0), vec3(.01, .8, 0), .012), 7.));
  vec3 z = p - vec3(.72, .06, -.62); z.xy *= rot(-.5); z.yz *= rot(.25); float pl = max(ell(z - vec3(.05 * z.y * z.y, .3, 0), vec3(.17 - .02 * sin(z.y * 9. + 1.) - .012 * abs(sin(z.y * 34. - 9. * abs(z.x))), .66, .02)), -9.); r = U(r, vec2(pl * .6, 8.)); r = U(r, vec2(cap2(z, vec3(0, -.75, 0), vec3(.03, .85, 0), .016, .006), 9.)); vec3 b = p - vec3(.98, -.35, -.72); r = U(r, vec2(max(smin(ell(b, vec3(.24, .19, .24)), cyl(b - vec3(0, .18, 0), .1, .07, .02), .05), -cyl(b - vec3(0, .2, 0), .07, .1, .0)), 10.)); return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.36, .18, .09) * (.5 + .8 * fbm(vec3(p.x * 1.5, floor(p.z * 1.1 + .5) * 5., p.z * 14.))), .55, 0., vec3(0), 0., 0.); if (m < 2.5) return Mat(mix(vec3(.93, .79, .53), vec3(.66, .46, .25), smoothstep(.4, .8, fbm(ro2(p) * vec3(3, 6, 6)))), .85, 0., vec3(0), .5, 0.); if (m < 3.5) return Mat(vec3(.12, .22, .5), .5, 0., vec3(0), .2, 0.); if (m < 4.5) return Mat(vec3(.68, .04, .05), .2, 0., vec3(.05, 0, 0), .5, 0.); if (m < 5.5) return Mat(vec3(.95, .82, .6), .4, 0., vec3(.6, .25, .06) * smoothstep(-.2, .25, p.y), 1., 0.); if (m < 6.5) return Mat(vec3(.85, .55, .22), .3, .9, vec3(0), 0., 0.); if (m < 7.5) return Mat(vec3(.05), .9, 0., vec3(1, .3, .05), 0., 0.); if (m < 8.5) return Mat(mix(vec3(.93, .93, .97), vec3(.35, .42, .6), smoothstep(.3, .75, p.y + .3 * fbm(p * 7.))) * (.72 + .28 * abs(sin(p.y * 40. - 20. * abs(p.x - .72)))), .9, 0., vec3(0), .4, 0.); if (m < 9.5) return Mat(vec3(.9, .82, .65), .6, 0., vec3(0), 0., 0.); return Mat(vec3(.1, .13, .22), .12, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { return mix(vec3(.22, .11, .07), vec3(.06, .04, .07), smoothstep(-.5, .2, r.y + .2 * fbm(r * 4.))); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(-1.14, .3, -.55); float y = q.y, w = .07 * sqrt(max(y * 5., 0.)) * smoothstep(.42, .05, y) + .002, r = length(q.xz) / w; float f = y > 0. && y < .42 ? exp(-r * r * 1.4) : 0.; return mix(vec3(3., .8, .1), vec3(6., 4., 1.6), exp(-r * r * 2.)) * f * 4. + vec3(.22, .09, .02) * exp(-4. * length(q - vec3(0, .15, 0))); }
