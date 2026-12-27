#version 300 es
// Le moteur : une scène sculptée en volume, éclairée, puis posée dans un médaillon. Chaque scène donne map, matiere, fond et lueur.
precision highp float; precision highp int;
uniform vec2 R; uniform vec2 D; uniform sampler2D txt; out vec4 o;
const float PI = 3.14159265, G = 1.61803399;
struct Mat { vec3 c; float r; float m; vec3 e; float s; float w; };      // couleur, rugosité, métal, lumière propre, translucide, miroir
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bruit(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * bruit(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
// distance au bord des cellules : craquelures, pavés, écailles
float craque(vec2 x) { vec2 n = floor(x), f = fract(x), mr = vec2(0); float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + vec2(h3(vec3(n + g, 1.)), h3(vec3(n + g, 7.))) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; } } md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = vec2(i, j), r = g + vec2(h3(vec3(n + g, 1.)), h3(vec3(n + g, 7.))) - f; if (dot(mr - r, mr - r) > .0001) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float sph(vec3 p, float r) { return length(p) - r; }
float ell(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.) / max(length(p / (r * r)), 1e-4); }
float bte(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0., 1.)) - r; }
float cap2(vec3 p, vec3 a, vec3 b, float r, float s) { vec3 q = p - a, l = b - a; float h = clamp(dot(q, l) / dot(l, l), 0., 1.); return (length(q - l * h) - mix(r, s, h)) * .9; }
float cyl(vec3 p, float r, float h, float a) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h) + a; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - a; }
float cone(vec3 p, float h, float r1, float r2) { float t = clamp((p.y + h) / (2. * h), 0., 1.); vec2 d = vec2((length(p.xz) - mix(r1, r2, t)) * .85, abs(p.y) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float tore(vec3 p, float r, float e) { return length(vec2(length(p.xz) - r, p.y)) - e; }
float coeur(vec3 p) { p.x = abs(p.x); p.y -= .55 * p.x - .1 * p.x * p.x; p.z *= 1.5 - .25 * p.y; return (length(p * vec3(1.05, 1., 1.)) - .6) * .62; }
// un dé à vingt faces
const vec3 NF[10] = vec3[10](vec3(1, 1, 1), vec3(-1, 1, 1), vec3(1, -1, 1), vec3(1, 1, -1), vec3(0, .618034, 1.618034), vec3(0, -.618034, 1.618034), vec3(.618034, 1.618034, 0), vec3(-.618034, 1.618034, 0), vec3(1.618034, 0, .618034), vec3(1.618034, 0, -.618034));
float d20(vec3 p, float r) { float d = 0.; for (int i = 0; i < 10; i++) d = max(d, abs(dot(p, NF[i])) * .57735); return smax(d - r, length(p) - r * 1.185, r * .12); }
/** Tourne le dé pour montrer sa face principale : f vers où elle regarde, a l'inclinaison. */
vec3 poseDe(vec3 p, vec3 f, float a) { f = normalize(f); vec3 x = normalize(cross(vec3(0, 1, 0), f)), y = cross(f, x); vec3 q = vec3(dot(p, x), dot(p, y), dot(p, f)); q.xy *= rot(a); vec3 n = normalize(vec3(0, .618034, 1.618034)), u = normalize(vec3(0, 1.618034, 1) - n * dot(vec3(0, 1.618034, 1), n)), r = cross(u, n); return r * q.x + u * q.y + n * q.z; }
/** x : l'encre du chiffre, y : l'arête usée. */
vec2 faceDe(vec3 q, float r, float principal) {
    float b1 = -9., b2 = -9.; vec3 n = vec3(0); float id = 0.; for (int i = 0; i < 10; i++) { float d = dot(q, NF[i]) * .57735; float s = d < 0. ? -1. : 1.; d = abs(d); if (d > b1) { b2 = b1; b1 = d; n = NF[i] * .57735 * s; id = float(i) + (s < 0. ? 10. : 0.); } else if (d > b2) b2 = d; }
    vec3 v = vec3(0); float m = -9.; for (int i = 0; i < 12; i++) { float a = i % 2 == 0 ? 1. : -1., b = (i / 2) % 2 == 0 ? 1. : -1.; vec3 w = i < 4 ? vec3(0, a * G, b) : i < 8 ? vec3(b, 0, a * G) : vec3(a * G, b, 0); float d = dot(w, n) + dot(w, vec3(.01, .05, .02)); if (d > m) { m = d; v = w; } }
    vec3 u = normalize(v - n * dot(v, n)), x = cross(u, n); vec2 t = vec2(dot(q, x), dot(q, u)) / r / 1.02 + .5; float num = id == 4. ? principal : mod(id * 7. + 3., 18.) + 2.;
    float e = 0.; if (t.x > .02 && t.y > .02 && t.x < .98 && t.y < .98) { float k = num - 1.; e = textureLod(txt, (vec2(mod(k, 5.), floor(k / 5.)) + vec2(t.x, 1. - t.y)) / vec2(5, 4), 0.).r; }
    return vec2(e, smoothstep(.12 * r, .0, b1 - b2));
}
//SCENE
#ifndef PAS
#define PAS 170
#endif
#ifndef LOIN
#define LOIN 30.
#endif
#ifndef POINT
#define POINT vec3(0)
#define POINTC vec3(0)
#endif
#ifndef BRUME
#define BRUME 0.
#endif
#ifndef CONTRE
#define CONTRE vec3(.25)
#endif
#ifndef SORT
#define SORT false
#endif
#ifndef CERCLE
#define CERCLE vec3(.86, .6, .24)
#endif
vec2 trace(vec3 ro, vec3 rd) { float t = .02; vec2 h; for (int i = 0; i < PAS; i++) { h = map(ro + rd * t); if (abs(h.x) < .0007 * (1. + t)) return vec2(t, h.y); t += h.x * .8; if (t > LOIN) break; } return vec2(-1); }
vec3 normale(vec3 p) { vec3 n = vec3(0); for (int i = 0; i < 4; i++) { vec3 e = .5773 * (2. * vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) - 1.); n += e * map(p + .0012 * e).x; } return normalize(n); }
float ombre(vec3 p, vec3 l, float m, float k) { float s = 1., t = .03; for (int i = 0; i < 48; i++) { float h = map(p + l * t).x; s = min(s, k * h / t); t += clamp(h, .02, .25); if (s < .002 || t > m) break; } return clamp(s, 0., 1.); }
float creux(vec3 p, vec3 n) { float a = 0., s = 1.; for (int i = 0; i < 6; i++) { float h = .02 + .1 * float(i); a += (h - map(p + n * h).x) * s; s *= .72; } return clamp(1. - 1.5 * a, 0., 1.); }
vec3 eclairer(vec3 p, vec3 rd, float id, out float miroir, out vec3 n) {
    n = normale(p); Mat a = matiere(id, p, n); miroir = a.w; n = normalize(n); vec3 l = normalize(SOLEIL), h = normalize(l - rd), v = -rd; float nl = dot(n, l), oc = creux(p, n), f = pow(1. - max(dot(n, v), 0.), 4.);
    float s = ombre(p + n * .01, l, 8., 12.), dif = mix(max(nl, 0.), max(nl * .5 + .5, 0.) * .7, a.s) * mix(s, .5 + .5 * s, a.s), pu = mix(260., 5., sqrt(a.r)), sp = pow(max(dot(n, h), 0.), pu) * (pu + 8.) / 60. * s * step(0., nl);
    vec3 F0 = mix(vec3(.05), a.c, a.m), alb = a.c * (1. - a.m * .75), lum = alb * (SOLEILC * dif + mix(SOL, CIEL, n.y * .5 + .5) * oc) + F0 * SOLEILC * sp;
    vec3 rf = reflect(rd, n), env = mix(fond(rf, vec2(9)), mix(SOL, CIEL, rf.y * .5 + .5) * 1.2, a.r); env += a.m * (SOLEILC * (.75 * smoothstep(.1, .35, rf.y) * smoothstep(.85, .5, rf.y) + .5 * smoothstep(.55, .9, rf.x)) - env * .55 * smoothstep(.15, -.25, rf.y)); lum += mix(F0, vec3(1), f * (1. - a.r) * .7) * env * oc * mix(.45, 1.15, a.m);
    lum += CONTRE * pow(1. - max(dot(n, v), 0.), 3.) * (.3 + .7 * oc) * max(dot(n, normalize(vec3(-l.x, .5, -abs(l.z)))) + .35, 0.) * 1.6 * mix(vec3(1), a.c, .4) * (1. - smoothstep(.7, .95, n.y));
    vec3 pl = POINT - p; float dp = length(pl); pl /= dp; float np = max(mix(dot(n, pl), dot(n, pl) * .5 + .5, a.s), 0.), at = 1. / (.25 + dp * dp); if (dot(POINTC, vec3(1)) > 0.) lum += (alb * np + F0 * pow(max(dot(n, normalize(pl + v)), 0.), pu) * (pu + 8.) / 60.) * POINTC * at * (.35 + .65 * ombre(p + n * .015, pl, dp - .12, 9.));
    return lum + a.e;
}
vec3 brumes(vec3 ro, vec3 rd, float de, float t, float g) { vec3 s = vec3(0); float dt = max(min(t, 9.) - de, 0.) / 90.; for (int i = 0; i < 90; i++) s += lueur(ro + rd * (de + (float(i) + g) * dt)) * dt; return s; }
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
    vec2 uv = ((gl_FragCoord.xy + D) / R * 2. - 1.) * 1.12; uv.y -= .0; float ray = length(uv);
    vec3 ro = CAM, w = normalize(CIBLE - ro), u = normalize(cross(w, vec3(0, 1, 0))), v = cross(u, w), rd = normalize(u * uv.x + v * uv.y + w * FOCALE);
    vec2 h = trace(ro, rd); vec3 c, tap = vec3(1), n; float mi = 0., t = h.x < 0. ? LOIN : h.x; bool sort = false;
    if (h.x > 0.) { vec3 p = ro + rd * h.x; float m = h.y; sort = SORT; if (ray < .97 || sort) { c = eclairer(p, rd, h.y, mi, n); c = mix(c, fond(rd, uv), 1. - exp(-h.x * h.x * BRUME));
        if (mi > 0.) { vec3 r2 = reflect(rd, n); float fr = mi * (.42 + .58 * pow(1. - max(dot(-rd, n), 0.), 3.)), x; vec2 k = trace(p + n * .02, r2); vec3 z, c2 = k.x < 0. ? fond(r2, vec2(9)) : eclairer(p + n * .02 + r2 * k.x, r2, k.y, x, z); c2 += brumes(p, r2, 0., k.x < 0. ? 9. : k.x, .5); c = mix(c, c2, fr); } } }
    else c = fond(rd, uv);
    if (ray < .97 || sort) c += brumes(ro, rd, 2.6, t, h3(vec3(gl_FragCoord.xy, 1.)));
    c = pow(aces(c * EXPO), vec3(1. / 1.16)); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.16); c = mix(c, c * c * (3. - 2. * c), .3);
    // le cercle : un anneau de métal martelé, avec une gorge sombre à l'intérieur
    float a = atan(uv.y, uv.x), x = (ray - .905) / .062, bo = .06 * (fbm(vec3(uv * 9., 2.)) - .5); vec3 cc = c;
    if (ray < .97) c *= mix(1., .35, smoothstep(.7, .87, ray)) * mix(1., .25, smoothstep(.825, .85, ray));
    float an = smoothstep(1.06, .98, abs(x + bo)); if (an > 0.) { float y = clamp(x + bo, -1., 1.); vec3 nn = normalize(vec3(normalize(uv) * y * 1.1 + .35 * (vec2(fbm(vec3(uv * 14., 5.)), fbm(vec3(uv * 14., 9.))) - .5), sqrt(max(1.02 - y * y, .02)))); float k = dot(nn, normalize(vec3(-.5, .75, .55))), re = .5 + .5 * sin(nn.y * 5. + nn.x * 3. + a * 2.); vec3 me = CERCLE * CERCLE * (.05 + .75 * k * k * step(0., k) + .16 * re * re) + vec3(1, .85, .55) * pow(max(k, 0.), 22.) * .85; me *= mix(1.05, .7, smoothstep(.35, .7, fbm(vec3(uv * 22., 3.)))) * (1. - .5 * smoothstep(.7, 1., abs(y))); c = mix(c, sqrt(clamp(me, 0., 1.)), an); }
    float al = max(1. - smoothstep(.968, .972, ray), an); if (sort) { c = cc; al = 1.; } o = vec4(c * al, al);
}
