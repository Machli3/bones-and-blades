// Oiseau de nuit : une chouette veille devant la lune pleine.
#define CAM vec3(0., .1, 5.)
#define CIBLE vec3(0., -.02, 0.)
#define FOCALE 3.35
#define SOLEIL vec3(-.75, .5, .65)
#define SOLEILC vec3(1.1, 1.2, 1.7)
#define CIEL vec3(.2, .26, .5)
#define SOL vec3(.1, .08, .18)
#define CONTRE vec3(1.2, 1.2, 1.3)
#define CERCLE vec3(.5, .42, .72)
#define EXPO .95
#define SORT (m > 1.5 && m < 8.5 && p.y > .4)
float plume(vec3 p, float k) { return .022 * abs(sin(p.x * k + floor(p.y * 9.) * 1.6)) * (1. - fract(p.y * 9.)); }
vec2 map(vec3 p) { vec3 q = p; q.x = abs(q.x); float br = cap2(p, vec3(-2.2, -1., .1), vec3(2.2, -.72, -.1), .13, .08) - .03 * fbm(p * vec3(3, 12, 12)); br = smin(br, cap2(p, vec3(.9, -.82, 0), vec3(1.7, .1, -.3), .06, .02), .1); br = smin(br, cap2(p, vec3(-1., -.92, 0), vec3(-1.6, -.1, -.4), .06, .015), .1); vec2 d = vec2(br, 1.);
  float c = ell(p - vec3(0, -.16, 0), vec3(.5, .68, .44)); c = smin(c, ell(p - vec3(0, .55, .03), vec3(.5, .38, .4)), .22); c = smin(c, cap2(q, vec3(.3, .78, .02), vec3(.42, 1.08, -.02), .1, .015), .12); c -= plume(p, 16.); d = U(d, vec2(c * .75, 2.));
  float a = ell(q - vec3(.45, -.2, -.02), vec3(.13, .6, .34)) - plume(p.zyx, 14.); d = U(d, vec2(a * .75, 3.)); vec3 f = q - vec3(.2, .57, .37); f.yz *= rot(.12); float dis = ell(f, vec3(.215, .225, .08)); d = U(d, vec2(dis, 4.)); d = U(d, vec2(ell(q - vec3(.19, .57, .425), vec3(.115, .115, .06)), 5.)); vec3 b = p - vec3(0, .45, .47); d = U(d, vec2(cap2(b, vec3(0, .06, -.03), vec3(0, -.1, .04), .055, .012), 6.));
  d = U(d, vec2(cap2(q, vec3(.02, .7, .4), vec3(.36, .92, .3), .035, .012), 3.)); for (int i = 0; i < 3; i++) d = U(d, vec2(cap2(q, vec3(.12 + .07 * float(i), -.74, .1), vec3(.11 + .08 * float(i), -.9, .16), .035, .02), 6.)); d = U(d, vec2(cone((p - vec3(0, -1.05, -.2)) * vec3(1, 1, 2), .32, .1, .24) * .6, 3.));
  for (int i = 0; i < 12; i++) { float s = float(i), x = i < 6 ? 1. : -1.; vec3 l = p - vec3(x * (1. + .13 * mod(s, 6.)), (x > 0. ? -.72 : -.8) + .13 * mod(s, 6.) + .12 * (h1(s) - .5), -.05 * mod(s, 6.)); l.xy *= rot(h1(s + 2.) * 5.); d = U(d, vec2(ell(l, vec3(.13, .055, .025)), 9.)); } return d; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.17, .11, .1) * (.5 + fbm(p * vec3(4, 20, 20))), .9, 0., vec3(0), 0., 0.); if (m < 2.5) { float v = smoothstep(.42, .1, abs(p.x)) * smoothstep(.5, .2, p.y) * step(0., p.z), t = smoothstep(.45, .6, bruit(vec3(p.x * 13., p.y * 9., 3.))); return Mat(mix(vec3(.36, .22, .14), mix(vec3(.93, .8, .6), vec3(.42, .24, .14), t * .8), v) * (.75 + .5 * fbm(p * 8.)), .85, 0., vec3(0), .4, 0.); } if (m < 3.5) return Mat(mix(vec3(.2, .12, .1), vec3(.55, .38, .25), smoothstep(.55, .7, bruit(p * vec3(8, 9, 8)))), .85, 0., vec3(0), .3, 0.);
  if (m < 4.5) { vec2 q = vec2(abs(p.x) - .2, p.y - .57); float a = atan(q.y, q.x), r = length(q); return Mat(mix(vec3(.95, .82, .62), vec3(.55, .3, .16), smoothstep(.13, .22, r + .02 * sin(a * 26.))), .9, 0., vec3(0), .5, 0.); } if (m < 5.5) { float r = length(vec2(abs(p.x) - .185, p.y - .57)); vec3 c = mix(vec3(1., .38, .03), vec3(1., .8, .15), smoothstep(.1, .05, r)); float pu = smoothstep(.055, .048, r); return Mat(mix(c, vec3(.01), pu), .06, 0., c * .75 * (1. - pu) * smoothstep(.115, .09, r), 0., 0.); } if (m < 6.5) return Mat(vec3(.75, .5, .2), .35, 0., vec3(0), 0., 0.); return Mat(vec3(.1, .19, .13), .7, 0., vec3(0), .5, 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy; vec3 c = mix(vec3(.03, .055, .16), vec3(.005, .01, .05), smoothstep(-.1, .35, q.y)); vec2 g = q * 60.; float e = h3(vec3(floor(g), 5.)); c += step(.94, e) * smoothstep(.3, .0, length(fract(g) - .5)) * vec3(1.3); vec2 l = q - vec2(.03, .055); float d = length(l); vec3 lu = vec3(1., .8, .48) * (.62 + .55 * fbm(vec3(l * 11., 2.))) ; lu *= 1. - .3 * smoothstep(.5, .7, fbm(vec3(l * 7., 9.))); c = mix(c, lu, smoothstep(.212, .208, d)); c += vec3(.07, .1, .2) * exp(-9. * max(d - .21, 0.)); float nu = smoothstep(.5, .75, fbm(vec3(q * vec2(4., 13.), 4.))); return mix(c, vec3(.05, .07, .17), nu * .75); }
vec3 lueur(vec3 p) { return vec3(.004, .006, .014) * smoothstep(-.3, -1.5, p.y); }
