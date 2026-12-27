// Coup double : deux dagues qui se croisent dans une gerbe d'étincelles.
#define CAM vec3(.0, .1, 5.)
#define CIBLE vec3(0., .02, 0.)
#define FOCALE 3.3
#define SOLEIL vec3(-.55, .8, .6)
#define SOLEILC vec3(1.7, 1.55, 1.4)
#define CIEL vec3(.3, .36, .55)
#define SOL vec3(.3, .14, .08)
#define CONTRE vec3(1.4, .7, .3)
#define EXPO .95
#define POINT vec3(0., .3, .45)
#define POINTC vec3(2.2, 1.1, .35)
#define SORT (m < 4.5 && (p.y > .55 || p.y < -.7))
vec2 dague(vec3 p) { float t = clamp((1.12 - p.y) / .75, 0., 1.), l = max((abs(p.x) * .34 + abs(p.z)) - .062 * sqrt(t), max(-p.y - .1, p.y - 1.12)); l = max(l, -(length(vec2(p.x, (p.y - .35) * .16)) - .022)); vec2 r = vec2(l * .8, 1.); float g = min(cap2(p, vec3(0, -.14, 0), vec3(.3, -.06, 0), .07, .045), cap2(p, vec3(0, -.14, 0), vec3(-.3, -.06, 0), .07, .045)); g = min(g, min(sph(p - vec3(.31, -.05, 0), .062), sph(p - vec3(-.31, -.05, 0), .062))); r = U(r, vec2(g, 2.)); r = U(r, vec2(cyl(p + vec3(0, .43, 0), .07 + .01 * sin(p.y * 58. + atan(p.z, p.x)), .24, .02), 3.)); return U(r, vec2(sph(p + vec3(0, .73, 0), .105), 2.)); }
vec2 map(vec3 p) { vec3 a = p - vec3(.02, -.2, .11), b = p - vec3(-.02, -.2, -.11); a.xy *= rot(.62); b.xy *= rot(-.62); a.y += .02; b.y += .02; a.xz *= rot(.35); b.xz *= rot(-.35); vec2 r = dague(a), s = dague(b); s.y += s.y == 3. ? 1. : 0.; return U(r, s); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.68, .74, .84) * (.72 + .5 * fbm(p * 9.)), .22, .85, vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.95, .62, .22) * (.75 + .4 * fbm(p * 11.)), .3, .9, vec3(0), 0., 0.); vec3 c = m < 3.5 ? vec3(.55, .09, .07) : vec3(.08, .24, .42); return Mat(c * (.7 + .6 * fbm(p * 14.)), .75, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { vec2 q = r.xy - vec2(0., .055); float d = length(q), a = atan(q.y, q.x), n = fbm(vec3(q * 7., 3.)); vec3 c = mix(vec3(.36, .13, .1), vec3(.05, .06, .13), smoothstep(.02, .36, d + .14 * (n - .5))); return c * (.6 + .9 * n) + vec3(1.2, .55, .16) * exp(-13. * d) + vec3(.7, .3, .08) * smoothstep(.66, .9, bruit(vec3(a * 6., 1., 4.))) * exp(-5. * d); }
vec3 lueur(vec3 p) { vec3 c = p - vec3(0, .28, .2), s = p * 5., i = floor(s), g = fract(s) - .5, a = vec3(h3(i), h3(i + 5.), h3(i + 9.)) - .5; float d = length(c); return vec3(2.4, 1.1, .3) * exp(-16. * d) + step(.7, h3(i + 2.)) * vec3(9., 4., 1.) * smoothstep(.1, 0., length(g - a * .7)) * smoothstep(1.1, .15, d); }
