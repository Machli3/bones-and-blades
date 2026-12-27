#version 300 es
// Le pinceau : chaque touche s'allonge dans le sens de la forme (filtre de Kuwahara anisotrope), puis les poils et la toile marquent la matière.
precision highp float; uniform sampler2D s; uniform vec2 R; uniform int passe; out vec4 o;
vec4 L(ivec2 p) { return texelFetch(s, clamp(p, ivec2(0), ivec2(R) - 1), 0); } float g(ivec2 p) { return dot(L(p).rgb, vec3(.3, .59, .11)) + L(p).a * .3; }
uniform sampler2D tens; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nb(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    if (passe == 0) { float x = g(p + ivec2(2, 0)) * 2. + g(p + ivec2(2, 2)) + g(p + ivec2(2, -2)) - g(p - ivec2(2, 0)) * 2. - g(p + ivec2(-2, 2)) - g(p + ivec2(-2, -2)), y = g(p + ivec2(0, 2)) * 2. + g(p + ivec2(2, 2)) + g(p + ivec2(-2, 2)) - g(p - ivec2(0, 2)) * 2. - g(p + ivec2(2, -2)) - g(p + ivec2(-2, -2)); o = vec4(x * x, y * y, x * y, 1); return; }
    if (passe == 1 || passe == 2) { vec3 t = vec3(0); float w = 0.; for (int i = -14; i <= 14; i++) { float k = exp(-float(i * i) / 70.); t += L(p + (passe == 1 ? ivec2(i, 0) : ivec2(0, i))).rgb * k; w += k; } o = vec4(t / w, 1); return; }
    vec3 t = texelFetch(tens, p, 0).rgb; float dl = sqrt(max((t.x - t.y) * (t.x - t.y) + 4. * t.z * t.z, 0.)), l1 = .5 * (t.x + t.y + dl), l2 = .5 * (t.x + t.y - dl); vec2 d = vec2(l1 - t.x, -t.z); d = length(d) > 1e-6 ? normalize(d) : vec2(.8, .6); float A = l1 + l2 > 1e-7 ? (l1 - l2) / (l1 + l2) : 0.;
    // là où rien ne guide le pinceau, il suit de grandes courbes calmes
    vec2 pp = gl_FragCoord.xy / R; float an0 = .5 + 2.2 * (nb(pp * 2.6 + 3.) - .5) + 1.1 * (pp.x - .5); vec2 calme = vec2(cos(an0), sin(an0)); if (dot(calme, d) < 0.) d = -d; float sur = smoothstep(.0006, .012, l1) * smoothstep(.1, .5, A); d = normalize(mix(calme, d, sur) + 1e-5);
    if (passe == 3) {
        float ry = 7.5 * (R.x / 1536.), a = clamp((1.3 + A) / 1.3, 1., 1.8), rx = ry * a; ry /= a; vec4 m[8]; vec3 q[8]; for (int i = 0; i < 8; i++) { m[i] = vec4(0); q[i] = vec3(0); } float W[8]; for (int i = 0; i < 8; i++) W[i] = 0.; int r = int(rx) + 1;
        for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) { vec2 e = vec2(dot(vec2(i, j), d) / rx, dot(vec2(i, j), vec2(-d.y, d.x)) / ry); float z = dot(e, e); if (z > 1.) continue; vec4 c = L(p + ivec2(i, j)); float an = (atan(e.y, e.x) / 6.2831853 + .5) * 8., k = exp(-2. * z); for (int b = 0; b < 2; b++) { int f = int(floor(an - .5) + float(b) + 8.) % 8; float w = k * (b == 0 ? 1. - fract(an - .5) : fract(an - .5)); if (z < .02) w = k * .5; m[f] += c * w; q[f] += c.rgb * c.rgb * w; W[f] += w; } }
        vec4 S = vec4(0); float w = 0.; for (int i = 0; i < 8; i++) { if (W[i] <= 0.) continue; vec4 c = m[i] / W[i]; vec3 v = abs(q[i] / W[i] - c.rgb * c.rgb); float k = 1. / (1. + pow(2200. * (v.r + v.g + v.b), 3.5)) + 1e-9; S += c * k; w += k; } o = S / w; return;
    }
    // les poils du pinceau : un grain étiré dans le sens de la touche
    vec2 x = gl_FragCoord.xy * 1536. / R.x; float b = 0., w = 0.; for (int i = -12; i <= 12; i++) { float k = 1. - abs(float(i)) / 13.; b += nb((x + d * float(i) * 1.7) * .32) * k; w += k; } b = b / w - .5;
    float gr = nb(x * .014) * .6 + nb(x * .035) * .4 - .5; vec4 c = L(p); float lu = dot(c.rgb, vec3(.3, .59, .11)); vec4 net = c * 2. - .25 * (L(p + ivec2(3, 0)) + L(p - ivec2(3, 0)) + L(p + ivec2(0, 3)) + L(p - ivec2(0, 3))); c.rgb = mix(c.rgb, net.rgb, .35);
    c.rgb *= 1. + b * .5 * (.45 + .55 * smoothstep(.02, .5, lu)); c.rgb += c.a * gr * vec3(.035, .012, -.03); o = vec4(clamp(c.rgb, 0., c.a), c.a);
}
