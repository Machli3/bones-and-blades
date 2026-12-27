// Trois fois béni : trois dés d'or se lèvent sur un lac, comme trois lunes.
#define CAM vec3(0., .25, 5.4)
#define CIBLE vec3(0., .12, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.4, .8, .7)
#define SOLEILC vec3(1.9, 1.35, .85)
#define CIEL vec3(.35, .3, .65)
#define SOL vec3(.7, .3, .35)
#define CONTRE vec3(1.9, .9, .8)
#define EXPO .85
#define SORT (m < 3.5 && p.y > .9)
const vec3 P[3] = vec3[3](vec3(-.88, .12, .3), vec3(.02, .86, 0.), vec3(.9, .16, .3)); const float T[3] = float[3](.4, .52, .4);
vec3 dep(vec3 p, int i) { return poseDe(p - P[i], vec3(-P[i].x * .28, .1, 1.), (float(i) - 1.) * .2); }
float eau(vec3 p) { return p.y + .82 - .008 * sin(p.x * 5. + 4. * bruit(vec3(p.xz * 1.5, 1.))) * sin(p.z * 9.) - .006 * bruit(vec3(p.xz * vec2(4, 9), 2.)); }
vec2 map(vec3 p) { vec2 r = vec2(eau(p) * .9, 5.); for (int i = 0; i < 3; i++) r = U(r, vec2(d20(dep(p, i), T[i]), 1. + float(i))); for (int i = 0; i < 9; i++) { float f = float(i), x = i < 5 ? -1.75 + .13 * f : 1.35 + .13 * f - .6; r = U(r, vec2(cap2(p, vec3(x, -.9, .8 + .3 * h1(f)), vec3(x + .16 * (h1(f + 4.) - .4), -.35 + .5 * h1(f + 7.), .8), .018, .008) * .9, 6.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m > 5.5) return Mat(vec3(.1, .09, .14), .8, 0., vec3(0), 0., 0.); if (m > 4.5) return Mat(vec3(.05, .07, .16), .1, 0., vec3(0), 0., 1.); int i = int(m - .5); vec2 f = faceDe(dep(p, i), T[i], 20.); vec3 c = mix(vec3(1., .6, .18), vec3(1., .86, .5), f.y); return Mat(mix(c, vec3(.32, .07, .03), f.x), .35, .6, c * .28 * (1. - f.x), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float y = r.y; vec3 c = mix(vec3(1.25, .5, .32), vec3(.46, .2, .5), smoothstep(-.06, .1, y)); c = mix(c, vec3(.06, .08, .28), smoothstep(.06, .36, y)); float a = atan(r.x, -r.z); c = mix(c, vec3(1.1, .5, .5), smoothstep(.48, .75, fbm(vec3(a * 4., y * 22., 2.))) * .6 * smoothstep(.3, .05, y)); float mo = .03 + .075 * fbm(vec3(a * 5. + 3., 0., 1.)) ; c = mix(c, vec3(.2, .11, .3), smoothstep(.004, -.004, y - mo)); vec2 g = vec2(a, y) * 55.; c += smoothstep(.12, .3, y) * step(.95, h3(vec3(floor(g), 2.))) * smoothstep(.3, 0., length(fract(g) - .5)) * vec3(1.3); return c; }
vec3 lueur(vec3 p) { vec3 c = vec3(0); for (int i = 0; i < 3; i++) c += vec3(.16, .085, .025) * exp(-4.5 * max(length(p - P[i]) - T[i] * 1.1, 0.)); return c * 1.5; }
