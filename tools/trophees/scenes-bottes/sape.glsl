// Sape : le heaume a sonné, la masse l'a cabossé, il voit des étoiles.
#define CAM vec3(.35, .3, 4.9)
#define CIBLE vec3(0., .03, 0.)
#define FOCALE 2.7
#define SOLEIL vec3(-.6, .75, .65)
#define SOLEILC vec3(1.6, 1.5, 1.4)
#define CIEL vec3(.36, .3, .56)
#define SOL vec3(.24, .13, .2)
#define CONTRE vec3(1.3, .7, 1.2)
#define EXPO .97
#define CERCLE vec3(.66, .5, .78)
#define SORT (m > 2.5 && m < 5.5 && p.y > .35)
vec3 he(vec3 p) { vec3 q = p - vec3(-.12, -.3, 0); q.xy *= rot(-.2); q.xz *= rot(-.25); return q; }
vec3 mas(vec3 p) { vec3 q = p - vec3(.46, .5, .22); q.xy *= rot(.85); return q; }
vec2 map(vec3 p) { vec3 q = he(p); float R = .52 + .06 * q.y, a = atan(q.x, q.z); float d = max(length(q.xz * vec2(1.05, .95)) - R, abs(q.y) - .56); d = smin(d, ell(q - vec3(0, .5, 0), vec3(.55, .26, .56)), .08); d = smax(d, -sph(mas(p), .32), .14); float f = q.z > 0. ? max(abs(q.y - .16) - .045, abs(abs(q.x) - .23) - .17) : 9.; d = max(d, -max(f, .3 - q.z)); for (int i = 0; i < 6; i++) { vec2 c = vec2(.14 + .1 * float(i % 3), -.18 - .13 * float(i / 3)); if (q.z > 0.) d = max(d, -(length(vec2(abs(q.x), q.y) - c) - .026)); } vec2 r = vec2(d * .8, 1.); float b = q.z > 0. ? min(max(abs(q.x) - .05, abs(q.y) - .58), max(abs(q.y - .16) - .1, max(abs(q.x) - .5, .065 - abs(q.y - .16)))) : 9.; r = U(r, vec2(max(b, length(q.xz * vec2(1.05, .95)) - R - .03) * .7, 2.)); r = U(r, vec2(length(vec2(length(q.xz) - .49, q.y + .55)) - .05, 2.));
  vec3 m = mas(p); float s = sph(m, .2); for (int i = 0; i < 7; i++) { vec3 w = m; w.xz *= rot(float(i) * .8976); s = min(s, max(abs(w.z) - .022, max(length(w.xy - vec2(.12, 0)) - .23, -w.x))); } r = U(r, vec2(s * .9, 3.)); r = U(r, vec2(cone(m + vec3(0, .27, 0), .07, .02, .08), 3.)); r = U(r, vec2(cyl(m - vec3(0, .72, 0), .05, .56, .02), 4.));
  for (int i = 0; i < 5; i++) { float f = float(i) * 1.2566 + .5; vec3 c = p - vec3(-.18 + cos(f) * .86, .5 + sin(f) * .16 + .1 * cos(f), sin(f) * .55 + .1); c.xy *= rot(f * 2.); float an = mod(atan(c.x, c.y) + .6283, 1.2566) - .6283, l = length(c.xy); vec2 e = l * vec2(cos(an), abs(sin(an))); float st = max(dot(e - vec2(.13, 0), normalize(vec2(.5, .72))), abs(c.z) - .035 + l * .16); r = U(r, vec2(st * .7, 5.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { vec3 q = he(p); if (m < 1.5) return Mat(vec3(.5, .52, .6) * (.5 + .85 * fbm(q * 6.)), .3, .8, vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.9, .58, .24) * (.7 + .5 * fbm(q * 9.)), .3, .9, vec3(0), 0., 0.); if (m < 3.5) return Mat(vec3(.3, .29, .34) * (.6 + .8 * fbm(p * 9.)), .3, .85, vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.42, .2, .1), .7, 0., vec3(0), 0., 0.); return Mat(vec3(1., .74, .25), .3, .5, vec3(1.3, .75, .16), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = u - vec2(.2, .3); float n = fbm(vec3(u * 2.2 + 1.5 * fbm(vec3(u * 2., 3.)), 1.)); return mix(vec3(.62, .36, .55), vec3(.09, .06, .18), smoothstep(.0, 1.1, length(q))) * (.5 + .9 * n); }
vec3 lueur(vec3 p) { vec3 q = p - vec3(-.18, .5, .1); q.y -= .1 * q.x; float r = length(q.xz / vec2(.86, .55)); return vec3(.8, .5, .2) * exp(-pow((r - 1.) * 14., 2.)) * exp(-pow((q.y - .16 * q.z / .55) * 16., 2.)) * .8 + vec3(1.6, 1., .5) * exp(-13. * length(p - vec3(.3, .3, .35))); }
