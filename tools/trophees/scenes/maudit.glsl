// Maudit : un dé noir fendu, où couve une braise.
#define CAM vec3(0., .5, 4.4)
#define CIBLE vec3(0., .08, 0.)
#define FOCALE 2.9
#define SOLEIL vec3(-.5, .9, .3)
#define SOLEILC vec3(.55, .6, 1.)
#define CIEL vec3(.14, .15, .3)
#define SOL vec3(.35, .06, .03)
#define CONTRE vec3(1.9, .35, .12)
#define EXPO 1.1
#define POINT vec3(.1, -.75, .75)
#define POINTC vec3(1.5, .25, .06)
#define SORT (m < 1.5 && p.y > .3)
vec3 dep(vec3 p) { return poseDe(p - vec3(0, .12, 0), vec3(-.18, .16, 1.), .16); }
float fente(vec3 q) { float a = abs(fbm(q * 1.9 + 4.) - .47); return a * 1.1 + .02 * smoothstep(.3, .9, length(q - vec3(.2, .3, .5))); }
float roche(vec2 x) { return -.82 + .3 * fbm(vec3(x * 1.7, 2.)) - .16 * smoothstep(.1, 0., craque(x * 1.6)); }
vec2 map(vec3 p) { vec3 q = dep(p); float d = d20(q, .82); if (d < .1) d += .06 * smoothstep(.022, .0, fente(q)); vec2 r = vec2(d * .85, 1.); r = U(r, vec2((p.y - roche(p.xz)) * .55, 2.)); for (int i = 0; i < 7; i++) { float f = float(i), a = f * .9 + .4; vec3 c = p - vec3(cos(a) * (1.25 + .3 * h1(f)), .1 + 1.1 * h1(f + 2.), sin(a) * .8); c.xy *= rot(f * 2.); c.yz *= rot(f); r = U(r, vec2(d20(c, .045 + .06 * h1(f + 5.)), 3.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { vec3 feu = vec3(5., .9, .12); if (m < 1.5) { vec3 q = dep(p); vec2 f = faceDe(q, .82, 1.); float k = smoothstep(.028, .004, fente(q)); vec3 c = mix(vec3(.05, .045, .075), vec3(.26, .2, .32), f.y * .8); return Mat(mix(c, vec3(.75, .1, .06), f.x), .28 + .3 * fbm(p * 9.), .2, feu * k + vec3(.9, .08, .03) * f.x, 0., 0.); } if (m < 2.5) { float k = smoothstep(.08, .0, craque(p.xz * 1.6)) * smoothstep(1.7, .3, length(p.xz - vec2(0, .3))); return Mat(vec3(.13, .1, .12) * (.5 + fbm(p * 6.)), .8, 0., feu * k * .8, 0., 0.); } return Mat(vec3(.08, .06, .09), .5, 0., vec3(.8, .1, .02) * smoothstep(.2, -.8, n.y), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float n = fbm(vec3(r.xy * vec2(3., 4.) + vec2(fbm(vec3(r.xy * 5., 1.))), 6.)); vec3 c = mix(vec3(.03, .02, .06), vec3(.3, .05, .09), smoothstep(.35, .8, n)); return c + vec3(.75, .12, .04) * exp(-7. * abs(r.y + .1)) * .6; }
vec3 lueur(vec3 p) { float f = fbm(p * vec3(2.2, 1.6, 2.2) + vec3(0, -1., 0)); vec3 c = vec3(.35, .05, .02) * smoothstep(.5, .75, f) * exp(-2. * max(p.y + .7, 0.)) * .5; vec3 s = p * 4.2, i = floor(s), g = fract(s) - .5, a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; return c + step(.8, h3(i + 2.)) * vec3(6., 1.7, .3) * smoothstep(.075, .0, length(g - a * .8)); }
