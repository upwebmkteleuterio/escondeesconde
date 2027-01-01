// Gradiente da atmosfera urbana, compartilhado pelo céu e pelas silhuetas no horizonte.
export const GLSL_CEU_NOTURNO = `
    vec3 corCeuNoturno(float altura, float intensidade) {
        float acimaDoHorizonte = max(altura, 0.0);
        float brilhoUrbano = 1.0 - smoothstep(0.0, 0.52, acimaDoHorizonte);
        vec3 zenite = vec3(0.065, 0.091, 0.137);
        vec3 horizonte = vec3(0.211, 0.258, 0.320);
        return mix(zenite, horizonte, brilhoUrbano) * (1.18 - intensidade * 0.32);
    }
`;
