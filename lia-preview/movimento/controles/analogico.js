const zonaMorta = .12;
const entradaCorrida = .80;
const saidaCorrida = .68;

export function lerAnalogico(x, y, estavaCorrendo) {
    const distancia = Math.hypot(x,y);
    const amplitude = Math.min(1,distancia);
    if (amplitude <= zonaMorta) return { x: 0, y: 0, correndo: false };

    const correndo = estavaCorrendo ? amplitude >= saidaCorrida : amplitude >= entradaCorrida;
    // Rescale walking across the usable travel. Once sprint starts, even its
    // lowest speed must still be distinct from walking.
    const intensidade = correndo
        ? .90 + .10 * ((amplitude-saidaCorrida)/(1-saidaCorrida))
        : Math.min(1,(amplitude-zonaMorta)/(entradaCorrida-zonaMorta));
    return { x: x/distancia*intensidade, y: y/distancia*intensidade, correndo };
}
