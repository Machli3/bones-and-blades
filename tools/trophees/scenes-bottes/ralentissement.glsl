// Ralentissement : le fouet s'enroule autour de la botte, plus moyen de courir.
#define CAM vec3(.5, .5, 4.9)
#define CIBLE vec3(0., -.03, 0.)
#define FOCALE 2.75
#define SOLEIL vec3(-.6, .8, .6)
#define SOLEILC vec3(1.6, 1.45, 1.2)
#define CIEL vec3(.34, .36, .5)
#define SOL vec3(.24, .2, .1)
#define CONTRE vec3(1.1, .8, .4)
#define EXPO .98
#define CERCLE vec3(.6, .66, .36)
#define SORT (m < 4.5 && p.y > .55)
float sol(vec2 x) { return -.82 + .1 * fbm(vec3(x * 2.5, 1.)) - .07 * exp(-dot(x - vec2(.1, .1), x - vec2(.1, .1)) * 2.); }
float jambe(float y) { return mix(.23, .34, smoothstep(-.4, .8, y)) - .035 * smoothstep(.1, -.35, y); }
vec2 map(vec3 p) { vec3 q = p - vec3(-.18, 0, 0); q.x += .06 * sin(q.y * 2.); float b = max(length(q.xz) - jambe(q.y), max(q.y - .78, -q.y - .62)) * .85; b = smin(b, ell(q - vec3(.36, -.56, .03), vec3(.52, .2, .23)), .2); b = smin(b, ell(q - vec3(.0, -.55, 0), vec3(.29, .24, .26)), .1); b += .018 * sin(q.y * 26. + 3. * q.x) * smoothstep(.1, -.1, abs(q.y + .2) - .22); vec2 r = vec2(b, 1.); r = U(r, vec2(length(vec2(length(q.xz) - .345, max(abs(q.y - .74) - .1, 0.))) - .04, 2.)); r = U(r, vec2(bte(q - vec3(.32, -.755, .03), vec3(.56, .05, .23), .05), 3.));
  float a = atan(q.z, q.x), y = q.y + .02, pas = .17, k = (y - a / 6.28318 * pas), t = clamp(floor(k / pas + .5), -1., 2.), dy = k - t * pas; float re = jambe(q.y) + .055; float f = length(vec2(length(q.xz) - re, dy)) - .052 - .008 * sin(a * 26. + y * 40.); r = U(r, vec2(f * .7, 4.)); vec3 w = p - vec3(.1, .42, .36); float u = clamp(w.x / 1.1, 0., 1.); vec3 c = vec3(1.1 * u, .32 * sin(u * 4.2) - .05 * u, .25 * u); r = U(r, vec2((length(w - c) - mix(.055, .075, u)) * .6, 4.)); return U(r, vec2((p.y - sol(p.xz)) * .7, 5.)); }
Mat matiere(float m, vec3 p, vec3 n) { if (m < 1.5) return Mat(vec3(.42, .2, .09) * (.5 + .9 * fbm(p * 6.)), .5, .1, vec3(0), 0., 0.); if (m < 2.5) return Mat(vec3(.75, .62, .42) * (.6 + .7 * fbm(p * 15.)), .95, 0., vec3(0), .4, 0.); if (m < 3.5) return Mat(vec3(.12, .08, .06), .8, 0., vec3(0), 0., 0.); if (m < 4.5) return Mat(vec3(.68, .1, .07) * (.55 + .7 * smoothstep(-.6, .6, sin(p.x * 30. + p.y * 40. + p.z * 30.))), .5, 0., vec3(0), 0., 0.); return Mat(mix(vec3(.3, .22, .13), vec3(.24, .3, .12), smoothstep(.4, .6, fbm(p * 2.5))) * (.5 + .9 * fbm(p * 8.)), .95, 0., vec3(0), 0., 0.); }
vec3 fond(vec3 r, vec2 u) { float n = fbm(vec3(u * vec2(1.6, 3.5), 4.)); vec3 c = mix(vec3(.78, .66, .38), vec3(.16, .24, .24), smoothstep(-.5, .9, u.y + .5 * (n - .5))); return c * (.55 + .7 * n); }
vec3 lueur(vec3 p) { return vec3(.3, .25, .14) * smoothstep(.45, .8, fbm(p * vec3(1.6, 3., 1.6))) * exp(-3.5 * max(p.y + .75, 0.)); }
