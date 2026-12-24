export function criarSombrasDiurnas(sol, scene) {
    const { ShadowGenerator, CascadedShadowGenerator } = BABYLON;
    const webGL2 = scene.getEngine().webGLVersion >= 2;
    const usarCascata = webGL2 && typeof CascadedShadowGenerator === 'function';

    let mapa;
    if (usarCascata) {
        // Sombra em cascata nítida perto do jogador (~18-20m) e desligada além do alcance.
        mapa = new CascadedShadowGenerator(1024, sol);
        mapa.numCascades = 2;
        mapa.lambda = 0.72;
        mapa.cascadeBlendPercentage = 0.15;
        mapa.stabilizeCascades = true;
        mapa.autoCalcDepthBounds = false;
        mapa.shadowMaxZ = 26;
        mapa.bias = 0.0008;
        mapa.normalBias = 0.045;
        mapa.darkness = 0.13;
        mapa.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    } else {
        // Fallback WebGL1: caixa ortográfica móvel presa ao jogador (~18m de raio).
        sol.shadowMinZ = 10;
        sol.shadowMaxZ = 90;
        sol.shadowOrthoScale = 0.06;
        sol.autoCalcShadowZBounds = false;
        sol.orthoLeft = -18;
        sol.orthoRight = 18;
        sol.orthoTop = 18;
        sol.orthoBottom = -18;
        mapa = new ShadowGenerator(1024, sol);
        mapa.bias = 0.00055;
        mapa.normalBias = 0.045;
        mapa.setDarkness(0.13);
        mapa.usePoissonSampling = true;
    }

    const deslocamentoSol = sol.position.clone();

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
        if (!foco || usarCascata || !sol.shadowEnabled) return;
        sol.position.set(
            foco.x + deslocamentoSol.x,
            deslocamentoSol.y,
            foco.z + deslocamentoSol.z
        );
    }

    return {
        registrar, remover, atualizar,
        get cascata() { return usarCascata; },
        get ativo() { return sol.shadowEnabled; },
        set ativo(value) { sol.shadowEnabled = value; }
    };
}

