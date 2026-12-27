// Fidèle : la taverne allumée au bout du chemin, un soir de neige.
#define CAM vec3(3.6, 1.75, 7.4)
#define CERCLE vec3(.9, .5, .3)
#define CIBLE vec3(.0, .95, 0.)
#define FOCALE 3.25
#define SOLEIL vec3(-.6, .6, .35)
#define SOLEILC vec3(.55, .72, 1.25)
#define CIEL vec3(.2, .3, .6)
#define SOL vec3(.12, .13, .25)
#define CONTRE vec3(.35, .5, .9)
#define EXPO .84
#define POINT vec3(.62, .55, 1.55)
#define POINTC vec3(3.6, 1.7, .5)
#define BRUME .0012
float sapin(vec3 p, float h) { float d = 9.; for (int i = 0; i < 4; i++) { float f = float(i); vec3 q = p - vec3(0, h * (.28 + .2 * f), 0); q.y += .12 * length(q.xz); d = min(d, cone(q, h * .15, h * (.3 - .06 * f), .01)); } return min(d, cyl(p - vec3(0, -.1, 0), .05, .5, .01)); }
float neige(vec3 p) { return p.y - .22 * fbm(vec3(p.xz * .7, 1.)) - .25 * smoothstep(2., 6., -p.z) + .1 * smoothstep(.45, .1, abs(p.x - .55 - .25 * sin(p.z * 1.1))) * smoothstep(.7, 1.2, p.z); }
vec2 map(vec3 p) { vec2 d = vec2(neige(p) * .8, 1.); vec3 q = p - vec3(0, .55, 0); d = U(d, vec2(bte(q, vec3(.95, .55, .7), .02), 2.));
  for (int i = 0; i < 5; i++) d = U(d, vec2(bte(q - vec3(-.95 + .475 * float(i), 0, .7), vec3(.045, .56, .04), .01), 3.)); d = U(d, vec2(min(bte(q - vec3(0, .5, .7), vec3(1., .05, .05), .01), bte(q - vec3(0, -.08, .71), vec3(1., .035, .035), .01)), 3.)); d = U(d, vec2(min(bte(q - vec3(.95, .5, 0), vec3(.05, .05, .72), .01), min(bte(q - vec3(.95, 0, .7), vec3(.05, .55, .05), .01), bte(q - vec3(.95, 0, -.05), vec3(.04, .55, .045), .01))), 3.));
  vec3 t = p - vec3(0, 1.1, 0); float pig = max(max(abs(t.z) * .75 + t.y * .66 - .56, -t.y), abs(t.x) - .92); d = U(d, vec2(pig, 2.)); float toit = max(abs(abs(t.z) * .75 + t.y * .66 - .62) - .05, max(abs(t.x) - 1.12, -t.y - .16)); d = U(d, vec2(toit, 4.)); float n = max(abs(abs(t.z) * .75 + t.y * .66 - .71 - .04 * fbm(p * 5.)) - .055, max(abs(t.x) - 1.15, -t.y - .19 - .05 * sin(p.x * 9.))); d = U(d, vec2(n, 1.));
  d = U(d, vec2(bte(p - vec3(-.5, 1.75, -.12), vec3(.15, .48, .15), .02), 5.)); d = U(d, vec2(ell(p - vec3(-.5, 2.24, -.12), vec3(.2, .07, .2)), 1.));
  d = U(d, vec2(min(bte(p - vec3(.5, .4, .71), vec3(.2, .38, .04), .02), 9.), 6.)); vec3 f = p - vec3(-.45, .62, .7); d = U(d, vec2(bte(f, vec3(.24, .2, .04), .01), 7.)); vec3 f2 = p - vec3(.95, .62, -.4); d = U(d, vec2(bte(f2, vec3(.04, .2, .18), .01), 7.)); vec3 f3 = p - vec3(.93, 1.3, 0); d = U(d, vec2(bte(f3, vec3(.03, .13, .12), .01), 7.));
  d = U(d, vec2(min(cap(p, vec3(.98, .98, .72), vec3(.98, .98, 1.3), .025), bte(p - vec3(.98, .72, 1.08), vec3(.025, .17, .17), .02)), 3.)); d = U(d, vec2(sph(p - vec3(.62, .75, .85), .065), 8.));
  d = U(d, vec2(sapin(p - vec3(-1.75, .1, .1), 2.), 9.)); d = U(d, vec2(sapin(p - vec3(-1.35, .1, -1.6), 2.9), 9.)); d = U(d, vec2(sapin(p - vec3(1.4, .2, -2.1), 2.6), 9.)); d = U(d, vec2(sapin(p - vec3(-2.3, .2, -1.4), 2.4), 9.)); return d; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.85, .9, 1.), .8, 0., vec3(0), .5, 0.); if (m < 2.5) return Mat(vec3(.72, .58, .42) * (.7 + .5 * fbm(p * 5.)), .9, 0., vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.2, .1, .055) * (.7 + .8 * fbm(p * vec3(20, 4, 4))), .8, 0., vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.32, .15, .1), .85, 0., vec3(0), 0., 0.); if (m < 5.5) return Mat(vec3(.4, .36, .36) * smoothstep(.0, .1, craque(p.xy * 6. + p.z * 6.) + .03), .9, 0., vec3(0), 0., 0.); if (m < 6.5) return Mat(vec3(.42, .16, .07) * (.5 + .7 * step(.12, fract(p.x * 9.))), .7, 0., vec3(.25, .08, .02), 0., 0.);
  if (m < 7.5) { vec2 g = abs(n.z) > .5 ? p.xy * vec2(8.4, 7.) + vec2(.0, .3) : p.zy * vec2(8.4, 7.) + vec2(.3, .3); vec2 k = abs(fract(g) - .5); float b = smoothstep(.5, .4, max(k.x, k.y)); return Mat(vec3(.2, .1, .05), .5, 0., mix(vec3(.08, .03, .01), vec3(4.2, 2.1, .55) * (.6 + .7 * fbm(p * 4.)), b), 0., 0.); } if (m < 8.5) return Mat(vec3(1), .5, 0., vec3(7., 3.6, 1.1), 0., 0.); return Mat(mix(vec3(.05, .13, .12), vec3(.8, .88, 1.), smoothstep(.25, .75, n.y + .5 * fbm(p * 7.) - .1)), .9, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec3 c = mix(vec3(.3, .32, .5), vec3(.025, .055, .16), smoothstep(-.12, .3, r.y)); vec2 q = vec2(atan(r.x, -r.z), r.y); float e = h3(vec3(floor(q * 95.), 3.)); vec2 f = fract(q * 95.) - .5; c += step(.968, e) * smoothstep(.36, .0, length(f)) * vec3(1.5, 1.4, 1.2); vec2 l = q - vec2(-.72, .1); c += vec3(1.7, 1.6, 1.3) * smoothstep(.062, .054, length(l)) * (.75 + .4 * fbm(vec3(l * 30., 1.))) + vec3(.25, .3, .42) * exp(-9. * length(l)); return c; }
vec3 lueur(vec3 p) { vec3 c = vec3(.5, .22, .06) * exp(-5. * length(p - vec3(.62, .75, .95))) + vec3(.1, .045, .012) * exp(-3. * length(p - vec3(-.45, .6, .95))); vec3 k = p - vec3(-.5, 2.25, -.12); if (k.y > 0. && k.y < 2.) { vec2 e = k.xz - vec2(.35 * k.y + .1 * sin(k.y * 6.), 0.); c += vec3(.2, .22, .32) * exp(-dot(e, e) / (.006 + .05 * k.y * k.y)) * exp(-k.y * 1.1); } vec3 s = p * 3.2 + vec3(.3, 0, .1), i = floor(s), f = fract(s) - .5; vec3 a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; c += step(.45, h3(i + 2.)) * vec3(1.3, 1.5, 1.9) * smoothstep(.1, .05, length(f - a * .75)); return c; }
