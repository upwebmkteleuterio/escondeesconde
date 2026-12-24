export function criarSombrasDiurnas(sol, scene) {
    const { ShadowGenerator } = BABYLON;
    sol.shadowMinZ = 16;
    sol.shadowMaxZ = 120;
    sol.shadowOrthoScale = .08;

    const mapa = new ShadowGenerator(1024,sol);
    mapa.bias = .00055;
    mapa.normalBias = .045;
    mapa.setDarkness(.13);
    if (scene.getEngine().webGLVersion >= 2) {
        mapa.usePercentageCloserFiltering = true;
        mapa.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    } else {
        mapa.usePoissonSampling = true;
    }

    function registrar(malhas, projetar = true) {
        for (const malha of malhas) {
            if (!malha.getTotalVertices()) continue;
            malha.receiveShadows = true;
            if (projetar) mapa.addShadowCaster(malha,false);
        }
    }

    function remover(malhas) {
        for (const malha of malhas) mapa.removeShadowCaster(malha,false);
    }

    return {
        registrar, remover,
        get ativo() { return sol.shadowEnabled; },
        set ativo(value) { sol.shadowEnabled = value; }
    };
}
