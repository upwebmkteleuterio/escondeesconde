function instalarFadeSuaveSombrasShader() {
    const store = BABYLON?.Effect?.IncludesShadersStore;
    if (!store || typeof store.lightFragment !== 'string') return;
    if (store.lightFragment.includes('HF_SHADOW_SMOOTH_FADE')) return;

    const marcador = '#ifdef SHADOWONLY';
    if (!store.lightFragment.includes(marcador)) return;

    // Opção A: dissolve a sombra direcional gradualmente entre 10.5m e 15.2m da câmera
    // (dentro da caixa ±16m) — funciona mesmo com material.freeze() e custo ~0 FPS!
    const injecao =
        '// HF_SHADOW_SMOOTH_FADE\n' +
        'shadow=mix(shadow,1.0,smoothstep(10.5,15.2,length(vPositionW.xz-vEyePosition.xz)));\n' +
        marcador;
    store.lightFragment = store.lightFragment.replace(marcador, injecao);
}

export function criarSombrasDiurnas(sol, scene) {
    instalarFadeSuaveSombrasShader();
    const { ShadowGenerator } = BABYLON;
    const webGL2 = scene.getEngine().webGLVersion >= 2;
    const tamanhoMapa = 1024;
    const raioCaixa = 16;

    // Caixa ortográfica única presa ao jogador (±16m) com fade suave no fragment shader (10.5m -> 15.2m):
    // 1 passada de sombra leve e sem corte seco ao se aproximar ou afastar dos prédios!
    sol.autoCalcShadowZBounds = false;
    sol.shadowMinZ = 18;
    sol.shadowMaxZ = 92;
    sol.orthoLeft = -raioCaixa;
    sol.orthoRight = raioCaixa;
    sol.orthoTop = raioCaixa;
    sol.orthoBottom = -raioCaixa;

    const mapa = new ShadowGenerator(tamanhoMapa, sol);
    mapa.bias = 0.00075;
    mapa.normalBias = 0.035;
    mapa.setDarkness(0.14);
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
    let ativoUsuario = true;
    let modoNoiteAtivo = false;

    function aplicarEstadoShadowEnabled(novo) {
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

    function atualizar(foco, ehNoite = false) {
        const noite = Boolean(ehNoite);
        if (noite !== modoNoiteAtivo) {
            modoNoiteAtivo = noite;
            aplicarEstadoShadowEnabled(ativoUsuario && !modoNoiteAtivo);
        }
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
        get ativo() { return ativoUsuario; },
        set ativo(value) {
            ativoUsuario = Boolean(value);
            aplicarEstadoShadowEnabled(ativoUsuario && !modoNoiteAtivo);
        }
    };
}

