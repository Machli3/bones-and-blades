// Ouverture : la flèche a trouvé la faille du bouclier, et la lumière passe au travers.
#define CAM vec3(.75, .3, 4.8)
#define CIBLE vec3(0., .0, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.6, .8, .6)
#define SOLEILC vec3(1.6, 1.5, 1.35)
#define CIEL vec3(.26, .36, .5)
#define SOL vec3(.2, .16, .1)
#define CONTRE vec3(1.2, 1., .5)
#define EXPO .95
#define CERCLE vec3(.5, .68, .72)
#define POINT vec3(.05, .05, .35)
#define POINTC vec3(1.6, 1.3, .55)
#define SORT (m > 3.5 && p.z > .5)
float bo(vec3 p) { float d = length(p.xy); return max(abs(p.z + .35 * d * d) - .06, d - .93); }
float fail(vec2 p) { float a = atan(p.y, p.x), r = length(p), f = 9.; for (int i = 0; i < 6; i++) { float b = float(i) * 1.047 + .35 * h1(float(i) + 2.), w = abs(mod(a - b + .16 * sin(r * 15. + float(i) * 3.) + PI, 6.28318) - PI) * r; f = min(f, w + .06 * smoothstep(.25 + .4 * h1(float(i) + 6.), .7, r)); } return min(f, r - .03); }
vec3 fl(vec3 p) { vec3 q = p - vec3(.0, .0, 0.); q.xz *= rot(-.62); q.yz *= rot(.32); return q; }
vec2 map(vec3 p) { float f = fail(p.xy), b = bo(p); b = max(b, .028 - f); vec2 r = vec2(b * .6, 1.); float d = length(p.xy); r = U(r, vec2(length(vec2(d - .93, p.z + .3)) - .075, 2.)); for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .2; r = U(r, vec2(sph(p - vec3(cos(a) * .93, sin(a) * .93, -.23), .05), 2.)); } vec3 q = fl(p); r = U(r, vec2(length(q.xy) - .034 + step(q.z, -.6) * 2. , 4.)); r.x = r.y == 4. ? max(r.x, max(q.z - 1.75, -q.z - .5)) : r.x; for (int i = 0; i < 3; i++) { vec3 w = q; w.xy *= rot(float(i) * 2.094 + .5); float e = max(abs(w.x) - .011, max(abs(w.z - 1.42 - w.y * .5) - .25, max(-w.y, w.y - .19))); r = U(r, vec2(e * .8, 5.)); } return r; }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) { float pl = abs(fract(p.x * 3.2 + .5) - .5), k = smoothstep(.1, .025, fail(p.xy)) * smoothstep(.8, .1, length(p.xy)); vec3 c = (abs(atan(p.y, p.x)) < 9. && p.x * p.y > 0. ? vec3(.1, .26, .4) : vec3(.62, .52, .36)) * (.55 + .8 * fbm(p * vec3(12, 2, 4))); return Mat(c * smoothstep(.0, .035, pl), .7, 0., vec3(4.5, 3.2, 1.1) * k, 0., 0.); } if (m < 2.5) return Mat(vec3(.62, .6, .6) * (.55 + .8 * fbm(p * 8.)), .32, .85, vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.5, .29, .13) * (.7 + .5 * fbm(p * 14.)), .6, 0., vec3(0), 0., 0.); return Mat(mix(vec3(.75, .1, .08), vec3(.95, .85, .7), step(.75, fract(fl(p).z * 3.))), .8, 0., vec3(0), .4, 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy + vec2(.0, .06); float d = length(u), a = atan(u.y, u.x); float ra = smoothstep(.45, .85, bruit(vec3(a * 5., 1., 7.))); return mix(vec3(.75, .62, .3), vec3(.05, .13, .2), smoothstep(.2, 1., d)) * (.5 + .7 * ra) + vec3(.04, .06, .07) * fbm(vec3(u * 4., 2.)); }
vec3 lueur(vec3 p) { float d = length(p.xy); return vec3(1.9, 1.4, .5) * exp(-9. * d) * exp(-2.2 * abs(p.z)) * .7; }
