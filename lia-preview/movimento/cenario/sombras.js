export function criarSombrasDiurnas(sol, scene) {
    const { ShadowGenerator } = BABYLON;
    const webGL2 = scene.getEngine().webGLVersion >= 2;
    const tamanhoMapa = 1024;
    const raioCaixa = 14;

    // Caixa ortográfica única e enxuta presa ao jogador (±14m -> texel de ~2.7cm):
    // 1 passada de sombra (2x mais leve que cascata), sem serrilhado nem pontilhados nas paredes.
    sol.autoCalcShadowZBounds = false;
    sol.shadowMinZ = 22;
    sol.shadowMaxZ = 82;
    sol.orthoLeft = -raioCaixa;
    sol.orthoRight = raioCaixa;
    sol.orthoTop = raioCaixa;
    sol.orthoBottom = -raioCaixa;

    const mapa = new ShadowGenerator(tamanhoMapa, sol);
    mapa.bias = 0.00075;
    mapa.normalBias = 0.035;
    mapa.setDarkness(0.13);
    if (webGL2) {
        mapa.usePercentageCloserFiltering = true;
        mapa.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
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
        set ativo(value) {
            const novo = Boolean(value);
            if (sol.shadowEnabled === novo) return;
            sol.shadowEnabled = novo;

            // Materiais congelados (troncos, calçadas, postes) precisam recompilar 1 única vez
            // ao ligar/desligar sombras; em seguida voltam a ficar 100% congelados (0% de custo extra).
            const congelados = [];
            for (const mat of scene.materials) {
                if (!mat) continue;
                if (mat.isFrozen) {
                    congelados.push(mat);
                    mat.unfreeze();
                }
                if (typeof mat.markAsDirty === 'function') {
                    mat.markAsDirty(BABYLON.Constants.MATERIAL_LightDirtyFlag);
                }
            }
            if (congelados.length > 0) {
                scene.onAfterRenderObservable.addOnce(() => {
                    for (const mat of congelados) {
                        if (mat && !mat.isDisposed) mat.freeze();
                    }
                });
            }
        }
    };
}

