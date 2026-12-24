export function criarSombrasDiurnas(sol, scene) {
    const { ShadowGenerator } = BABYLON;
    const webGL2 = scene.getEngine().webGLVersion >= 2;
    const isMobile = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const tamanhoMapa = isMobile ? 512 : 1024;
    const raioCaixa = 16;

    // Caixa ortográfica única e enxuta presa ao jogador (±16m):
    // 1 passada de sombra em vez de 2 cascatas (até 8x menos pixels no celular) e nítida perto da Lia.
    sol.autoCalcShadowZBounds = false;
    sol.shadowMinZ = 24;
    sol.shadowMaxZ = 84;
    sol.orthoLeft = -raioCaixa;
    sol.orthoRight = raioCaixa;
    sol.orthoTop = raioCaixa;
    sol.orthoBottom = -raioCaixa;

    const mapa = new ShadowGenerator(tamanhoMapa, sol);
    // Compensa o texel maior do mapa 512px no celular para eliminar shadow acne (pontilhados nas paredes).
    mapa.bias = isMobile ? 0.0024 : 0.0008;
    mapa.normalBias = isMobile ? 0.095 : 0.055;
    mapa.setDarkness(0.13);
    if (webGL2) {
        mapa.usePercentageCloserFiltering = true;
        mapa.filteringQuality = isMobile ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM;
    } else {
        mapa.usePoissonSampling = true;
    }

    const deslocamentoSol = sol.position.clone();
    const passoTexel = (raioCaixa * 2) / tamanhoMapa;
    let ultimoX = NaN;
    let ultimoZ = NaN;

    function registrar(malhas, projetar = true) {
        for (const malha of malhas) {
            if (!malha || !malha.getTotalVertices()) continue;
            malha.receiveShadows = true;
            if (projetar) mapa.addShadowCaster(malha, false);
        }
    }

    function remover(malhas) {
        for (const malha of malhas) {
            if (malha) mapa.removeShadowCaster(malha, false);
        }
    }

    function atualizar(foco) {
        if (!foco || !sol.shadowEnabled) return;
        // Arredonda ao grid de texels para evitar tremulação nas bordas da sombra ao andar.
        const sx = Math.round(foco.x / passoTexel) * passoTexel;
        const sz = Math.round(foco.z / passoTexel) * passoTexel;
        if (sx === ultimoX && sz === ultimoZ) return;
        ultimoX = sx;
        ultimoZ = sz;
        sol.position.set(sx + deslocamentoSol.x, deslocamentoSol.y, sz + deslocamentoSol.z);
    }

    return {
        registrar, remover, atualizar,
        get ativo() { return sol.shadowEnabled; },
        set ativo(value) { sol.shadowEnabled = value; }
    };
}

