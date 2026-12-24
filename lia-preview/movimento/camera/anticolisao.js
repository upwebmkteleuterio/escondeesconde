const eixos = ['x','y','z'];

// Sweep against static obstacle bounds expanded by the camera clearance.
export function criarAnticolisao(obstaculos) {
    const caixas = obstaculos.map(malha => {
        malha.computeWorldMatrix(true);
        return malha.getBoundingInfo().boundingBox;
    });

    return function limitar(origem, direcao, distancia, raio) {
        let limite = distancia;
        for (const caixa of caixas) {
            let entrada = -Infinity, saida = Infinity;
            let ladoMaisProximo = Infinity, afastando = false;
            for (const eixo of eixos) {
                const minimo = caixa.minimumWorld[eixo] - raio;
                const maximo = caixa.maximumWorld[eixo] + raio;
                const p = origem[eixo], v = direcao[eixo];
                const esquerda = p - minimo, direita = maximo - p;
                if (esquerda < ladoMaisProximo) { ladoMaisProximo = esquerda; afastando = v < 0; }
                if (direita < ladoMaisProximo) { ladoMaisProximo = direita; afastando = v > 0; }
                if (Math.abs(v) < 1e-7) {
                    if (p < minimo || p > maximo) { entrada = Infinity; break; }
                    continue;
                }
                const a = (minimo - p) / v, b = (maximo - p) / v;
                entrada = Math.max(entrada, Math.min(a,b));
                saida = Math.min(saida, Math.max(a,b));
                if (saida < Math.max(0,entrada) || entrada > limite) break;
            }
            // An anchor already inside the safety margin may still move out.
            if (saida < Math.max(0,entrada) || entrada > limite ||
                (ladoMaisProximo >= 0 && afastando)) continue;
            limite = Math.min(limite, Math.max(0, entrada - .015));
        }
        return limite;
    };
}
