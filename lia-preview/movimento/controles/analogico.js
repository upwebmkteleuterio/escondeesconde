const zonaMorta = .12;
const entradaCorrida = .80;
const saidaCorrida = .68;

export function lerAnalogico(x, y, estavaCorrendo) {
    const distancia = Math.hypot(x,y);
    const amplitude = Math.min(1,distancia);
    if (amplitude <= zonaMorta) return { x: 0, y: 0, correndo: false };

    const correndo = estavaCorrendo ? amplitude >= saidaCorrida : amplitude >= entradaCorrida;
    // Give small inputs finer control without clipping the top walking speed.
    const caminhada = Math.min(1,(amplitude-zonaMorta)/(entradaCorrida-zonaMorta));
    const intensidade = correndo
        ? .90 + .10 * ((amplitude-saidaCorrida)/(1-saidaCorrida))
        : caminhada ** 1.35;
    return { x: x/distancia*intensidade, y: y/distancia*intensidade, correndo };
}
