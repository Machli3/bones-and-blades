// Un souffle : la dernière flamme d'une bougie presque fondue, couchée par le vent.
#define CAM vec3(0., .55, 4.2)
#define CERCLE vec3(.62, .6, .62)
#define CIBLE vec3(0., .12, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(.6, .7, -.4)
#define SOLEILC vec3(.12, .2, .42)
#define CIEL vec3(.05, .09, .2)
#define SOL vec3(.05, .03, .05)
#define CONTRE vec3(.15, .35, .8)
#define EXPO 1.15
#define POINT vec3(.12, .52, .12)
#define POINTC vec3(3.4, 1.55, .5)
#define BRUME .004
float cire(vec3 p) { float a = atan(p.z, p.x), r = .36 + .03 * sin(a * 5.) + .02 * sin(a * 9. + 1.); float d = cyl(p + vec3(0, .42, 0), r, .45, .1); d = smax(d, -ell(p - vec3(.03, .08, .03), vec3(.25, .13, .25)), .08); for (int i = 0; i < 9; i++) { float f = float(i), b = f * .7 + h1(f), l = .1 + .6 * h1(f + 3.); vec3 q = vec3(cos(b), 0, sin(b)) * r; d = smin(d, cap2(p, q + vec3(0, -.02, 0), q * 1.06 - vec3(0, l, 0), .045, .085), .09); } d = smin(d, ell(p + vec3(0, .87, 0), vec3(.78, .1, .7)) - .05 * fbm(p * 5.), .16); return d; }
vec2 map(vec3 p) { vec2 d = vec2(p.y + .93 + .02 * fbm(vec3(p.x * 2., 1., p.z * 14.)), 1.); d = U(d, vec2(cire(p) * .8, 2.)); d = U(d, vec2(cap(p, vec3(0, -.05, 0), vec3(.035, .19, .02), .016), 3.));
  float a = atan(p.z, p.x); vec3 q = p + vec3(0, .9, 0); d = U(d, vec2(cone(q - vec3(0, .03, 0), .05, .95, 1.1) , 4.)); d.x = d.y == 4. ? max(d.x, -cone(q - vec3(0, .1, 0), .06, .9, 1.06)) : d.x; vec3 k = p - vec3(1.16, -.8, .1); return U(d, vec2(tore(k.xzy, .16, .035), 4.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float v = fbm(vec3(p.x * 1.5, 2., p.z * 12.)); return Mat(mix(vec3(.12, .055, .03), vec3(.34, .17, .08), v), .6, 0., vec3(0), 0., 0.); } if (m < 2.5) { float g = exp(-2.6 * length(p - vec3(.03, .12, .03))); return Mat(vec3(.93, .78, .55), .35, 0., vec3(1.5, .5, .1) * g * 1.5, 1., 0.); } if (m < 3.5) return Mat(vec3(.03), .9, 0., vec3(1.6, .35, .05) * smoothstep(.1, .19, p.y), 0., 0.); return Mat(vec3(.75, .47, .2) * (.6 + .6 * fbm(p * 6.)), .35, .9, vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float n = fbm(vec3(r.xy * 4., 2.)); return mix(vec3(.012, .022, .05), vec3(.05, .09, .16), smoothstep(.3, .8, n)) + vec3(.16, .06, .015) * exp(-5. * length(r.xy - vec2(.02, .02))); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(.05, .2, .02); float y = q.y; q.x -= .34 * y * y + .1 * sin(y * 7.) * y; float w = .125 * sqrt(max(y * 5., 0.)) * smoothstep(.78, .1, y) + .002, r = length(q.xz) / w; float f = y > -.03 && y < .8 ? exp(-r * r * 1.3) : 0.; vec3 c = mix(vec3(3., .75, .08), vec3(6.5, 4.2, 1.7), exp(-r * r * 2.5) * smoothstep(.75, .2, y)); c = mix(vec3(.2, .5, 2.4), c, smoothstep(-.02, .13, y)); vec3 s = vec3(0); float fy = p.y - .85; if (fy > 0. && fy < 1.) { vec2 e = vec2(p.x - .3 - .22 * fy - .1 * sin(fy * 8.), p.z); s = vec3(.05, .08, .13) * exp(-dot(e, e) * 160.) * (1. - fy); } return c * f * 3.2 + vec3(.13, .05, .013) * exp(-3.2 * length(p - vec3(.1, .45, .02))) + s * 6.; }
