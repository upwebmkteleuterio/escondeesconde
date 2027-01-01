// Sistema leve de Céu, Sol com Lens Flare óptico e Modo Noite (estrelas, lua, penumbra e dessaturação).
// Projetado para alto FPS no celular: estrelas em 1 malha estática congelada e LensFlare nativo com oclusão.

function criarSpriteFlare(scene, nome, corCentro, corMeio, anel = false) {
    const tex = new BABYLON.DynamicTexture(nome, 128, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);
    if (anel) {
        const grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
        grad.addColorStop(0.0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.62, 'rgba(0,0,0,0)');
        grad.addColorStop(0.78, corMeio);
        grad.addColorStop(0.90, corCentro);
        grad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
    } else {
        const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        grad.addColorStop(0.0, corCentro);
        grad.addColorStop(0.32, corMeio);
        grad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
    }
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
}

function criarCampoDeEstrelas(scene, noiteUrbana) {
    const { Mesh, MeshBuilder, StandardMaterial, Color3 } = BABYLON;
    const mat = new StandardMaterial('mat_estrelas_noite', scene);
    mat.diffuseColor = Color3.White();
    mat.emissiveColor = noiteUrbana ? new Color3(0.35, 0.39, 0.44) : new Color3(0.90, 0.95, 1.0);
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.fogEnabled = false;
    mat.backFaceCulling = false;
    mat.freeze();

    const pecas = [];
    // Semente determinística para céu estrelado consistente e bonito
    let seed = 1337;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    const raio = noiteUrbana ? 280 : 115;
    const total = noiteUrbana ? 55 : 160;
    for (let i = 0; i < total; i++) {
        const azimute = rand() * Math.PI * 2;
        // Concentra acima do horizonte (elevação entre 8° e 86°)
        const elevacao = (0.14 + Math.pow(rand(), 0.78) * 1.36);
        const rHoriz = Math.cos(elevacao) * raio;
        const x = Math.cos(azimute) * rHoriz;
        const y = Math.sin(elevacao) * raio;
        const z = Math.sin(azimute) * rHoriz;

        const tamanho = 0.24 + rand() * 0.42;
        const estrela = MeshBuilder.CreatePlane(`estrela_${i}`, { size: tamanho }, scene);
        estrela.position.set(x, y, z);
        estrela.lookAt(BABYLON.Vector3.Zero());
        pecas.push(estrela);
    }

    const malha = Mesh.MergeMeshes(pecas, true, true, undefined, false, false);
    malha.name = 'Campo de estrelas';
    malha.material = mat;
    malha.isPickable = false;
    // IMPORTANTE: não congelar a matriz (freezeWorldMatrix) em malha com infiniteDistance = true,
    // senão as estrelas ficam presas em (0,0,0) enquanto a Lua acompanha a câmera e passa por cima delas!
    malha.infiniteDistance = true;
    malha.alwaysSelectAsActiveMesh = true;
    malha.setEnabled(false);
    return malha;
}

export function criarSistemaClima(scene, { hemiLight, dirLight, cameraObstacleMeshes = [], noiteUrbana = false }) {
    const { MeshBuilder, StandardMaterial, Color3, Color4, Mesh, LensFlareSystem, LensFlare, Vector3 } = BABYLON;

    const estado = {
        modo: 'dia',             // 'dia' | 'noite'
        lensFlareAtivo: true,
        intensidadeNoite: 0.75,  // 0..1 (controla quão escura e fechada é a noite)
        dessaturacaoNoite: 0.48, // 0..0.85 (perda de cor no escuro)
    };

    // Guarda os valores diurnos base para restaurar perfeitamente ao voltar para o dia
    const baseDia = {
        clearColor: scene.clearColor.clone(),
        fogColor: scene.fogColor.clone(),
        fogDensity: scene.fogDensity,
        hemiIntensity: hemiLight.intensity,
        hemiDiffuse: hemiLight.diffuse.clone(),
        hemiGround: hemiLight.groundColor.clone(),
        sunIntensity: dirLight.intensity,
        sunDiffuse: dirLight.diffuse.clone(),
    };

    // === POSIÇÃO VISÍVEL DO SOL E DA LUA (mesmo azimute da luz, mas em elevação ~25° p/ enxergar fácil no céu!) ===
    const dirLuzOposta = dirLight.direction.normalizeToNew().scale(-1);
    const azimute = Math.atan2(dirLuzOposta.z, dirLuzOposta.x);
    const elevacaoVisivel = 25 * Math.PI / 180;
    const distanciaAstro = 112;
    const posAstro = new Vector3(
        Math.cos(elevacaoVisivel) * Math.cos(azimute) * distanciaAstro,
        Math.sin(elevacaoVisivel) * distanciaAstro,
        Math.cos(elevacaoVisivel) * Math.sin(azimute) * distanciaAstro
    );

    // Esfera sólida brilhante do Sol (imune à névoa para ficar sempre nítida no céu)
    const solMesh = MeshBuilder.CreateSphere('SolVisivel', { diameter: 7.4, segments: 16 }, scene);
    solMesh.position.copyFrom(posAstro);
    solMesh.isPickable = false;
    solMesh.infiniteDistance = true;

    const solMat = new StandardMaterial('mat_sol_visivel', scene);
    solMat.diffuseColor = Color3.FromHexString('#fffdf0');
    solMat.emissiveColor = Color3.FromHexString('#fff6d1');
    solMat.specularColor = Color3.Black();
    solMat.disableLighting = true;
    solMat.fogEnabled = false;
    solMat.freeze();
    solMesh.material = solMat;

    // Halo solar suave ao redor da esfera do Sol
    const solHalo = MeshBuilder.CreatePlane('SolHalo', { size: 22 }, scene);
    solHalo.parent = solMesh;
    solHalo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    solHalo.isPickable = false;
    const solHaloTex = criarSpriteFlare(scene, 'sol_halo_tex', 'rgba(255,248,215,0.72)', 'rgba(255,220,145,0.22)');
    const solHaloMat = new StandardMaterial('mat_sol_halo', scene);
    solHaloMat.diffuseTexture = solHaloTex;
    solHaloMat.emissiveTexture = solHaloTex;
    solHaloMat.useAlphaFromDiffuseTexture = true;
    solHaloMat.disableLighting = true;
    solHaloMat.fogEnabled = false;
    solHaloMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
    solHaloMat.freeze();
    solHalo.material = solHaloMat;

    // === LENS FLARE ÓPTICO NATIVO DO BABYLON.JS (com oclusão automática nos prédios!) ===
    const flareHalo = criarSpriteFlare(scene, 'flare_halo', 'rgba(255,244,210,0.88)', 'rgba(255,212,135,0.26)');
    const flareAnelQuente = criarSpriteFlare(scene, 'flare_anel_q', 'rgba(255,215,145,0.40)', 'rgba(255,180,95,0.14)', true);
    const flareAnelFrio = criarSpriteFlare(scene, 'flare_anel_f', 'rgba(155,210,255,0.32)', 'rgba(120,185,255,0.12)', true);
    const flarePonto = criarSpriteFlare(scene, 'flare_ponto', 'rgba(255,236,195,0.62)', 'rgba(255,205,130,0.14)');

    const lensFlareSystem = new LensFlareSystem('lensFlareSol', solMesh, scene);
    new LensFlare(0.36, 0.0, new Color3(1.0, 0.95, 0.82), undefined, lensFlareSystem).texture = flareHalo;
    new LensFlare(0.20, 0.35, new Color3(1.0, 0.88, 0.65), undefined, lensFlareSystem).texture = flareAnelQuente;
    new LensFlare(0.13, 0.68, new Color3(0.70, 0.88, 1.0), undefined, lensFlareSystem).texture = flareAnelFrio;
    new LensFlare(0.09, 1.05, new Color3(1.0, 0.92, 0.78), undefined, lensFlareSystem).texture = flarePonto;
    new LensFlare(0.24, 1.38, new Color3(0.95, 0.82, 0.62), undefined, lensFlareSystem).texture = flareAnelQuente;

    // Prédios e muros bloqueiam o flare automaticamente quando tampam o sol
    lensFlareSystem.meshesSelectionPredicate = (m) => {
        if (!m.isPickable) return false;
        return cameraObstacleMeshes.includes(m);
    };

    // === LUA SÓLIDA + HALO + ESTRELAS (MODO NOITE, IMUNES À NÉVOA!) ===
    const estrelasMesh = criarCampoDeEstrelas(scene, noiteUrbana);

    const luaMesh = MeshBuilder.CreateSphere('LuaVisivel', { diameter: 5.8, segments: 16 }, scene);
    luaMesh.position.copyFrom(posAstro);
    luaMesh.isPickable = false;
    luaMesh.infiniteDistance = true;

    const luaMat = new StandardMaterial('mat_lua_visivel', scene);
    luaMat.diffuseColor = Color3.FromHexString('#eef5ff');
    luaMat.emissiveColor = Color3.FromHexString('#dceaff');
    luaMat.specularColor = Color3.Black();
    luaMat.disableLighting = true;
    luaMat.fogEnabled = false;
    luaMat.freeze();
    luaMesh.material = luaMat;

    const luaHalo = MeshBuilder.CreatePlane('LuaHalo', { size: 15 }, scene);
    luaHalo.parent = luaMesh;
    luaHalo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    luaHalo.isPickable = false;
    const luaHaloTex = criarSpriteFlare(scene, 'lua_halo_tex', 'rgba(215,232,255,0.48)', 'rgba(130,170,235,0.14)');
    const luaHaloMat = new StandardMaterial('mat_lua_halo', scene);
    luaHaloMat.diffuseTexture = luaHaloTex;
    luaHaloMat.emissiveTexture = luaHaloTex;
    luaHaloMat.useAlphaFromDiffuseTexture = true;
    luaHaloMat.disableLighting = true;
    luaHaloMat.fogEnabled = false;
    luaHaloMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
    luaHaloMat.freeze();
    luaHalo.material = luaHaloMat;

    luaMesh.setEnabled(false);

    function ajustarMaterialNuvens(ehNoite, forca) {
        const matNuvens = scene.getMaterialByName('Nuvens diurnas');
        if (!matNuvens) return;
        if (ehNoite) {
            const fator = 1 - forca * 0.78;
            matNuvens.diffuseColor.set(0.14 * fator + 0.04, 0.18 * fator + 0.06, 0.28 * fator + 0.10);
            matNuvens.emissiveColor.set(0.015, 0.024, 0.048);
        } else {
            matNuvens.diffuseColor.set(0.85, 0.89, 0.94);
            matNuvens.emissiveColor.set(0.16, 0.18, 0.22);
        }
    }

    function aplicar() {
        const ehNoite = estado.modo === 'noite';
        const f = estado.intensidadeNoite; // 0..1

        solMesh.setEnabled(!ehNoite);
        lensFlareSystem.isEnabled = !ehNoite && estado.lensFlareAtivo;
        estrelasMesh.setEnabled(ehNoite);
        luaMesh.setEnabled(ehNoite);
        ajustarMaterialNuvens(ehNoite, f);

        if (ehNoite) {
            // Céu azul-noturno profundo + penumbra fechada pela névoa
            const brilhoCeu = 1 - f * 0.65;
            scene.clearColor = new Color4(0.032 * brilhoCeu, 0.052 * brilhoCeu, 0.105 * brilhoCeu, 1.0);
            scene.fogColor = new Color3(0.030 * brilhoCeu, 0.048 * brilhoCeu, 0.095 * brilhoCeu);
            scene.fogDensity = 0.012 + f * 0.018;

            // Luz ambiente fria e baixa + luar suave (permite jogar, mas dificulta ver à distância)
            hemiLight.intensity = 0.30 - f * 0.18; // ~0.16 em 75%
            hemiLight.diffuse = new Color3(0.54, 0.68, 0.96);
            hemiLight.groundColor = new Color3(0.035, 0.052, 0.088);

            dirLight.intensity = 0.44 - f * 0.22;  // ~0.27 em 75%
            dirLight.diffuse = new Color3(0.62, 0.76, 1.0);
        } else {
            scene.clearColor.copyFrom(baseDia.clearColor);
            scene.fogColor.copyFrom(baseDia.fogColor);
            scene.fogDensity = baseDia.fogDensity;

            hemiLight.intensity = baseDia.hemiIntensity;
            hemiLight.diffuse.copyFrom(baseDia.hemiDiffuse);
            hemiLight.groundColor.copyFrom(baseDia.hemiGround);

            dirLight.intensity = baseDia.sunIntensity;
            dirLight.diffuse.copyFrom(baseDia.sunDiffuse);
        }
    }

    function obterPosProcesso() {
        if (estado.modo !== 'noite') {
            return { desat: 0, vinheta: 0, tomNoturno: 0 };
        }
        return {
            desat: estado.dessaturacaoNoite,
            vinheta: 0.22 + estado.intensidadeNoite * 0.42,
            tomNoturno: 0.28 + estado.intensidadeNoite * 0.44,
        };
    }

    function atualizarBaseDia({ hemiIntensity, sunIntensity, fogDensity }) {
        if (estado.modo !== 'dia') return;
        if (typeof hemiIntensity === 'number') baseDia.hemiIntensity = hemiIntensity;
        if (typeof sunIntensity === 'number') baseDia.sunIntensity = sunIntensity;
        if (typeof fogDensity === 'number') baseDia.fogDensity = fogDensity;
    }

    aplicar();

    return {
        estado,
        aplicar,
        obterPosProcesso,
        atualizarBaseDia,
        get modo() { return estado.modo; },
        setModo(modo) {
            estado.modo = modo === 'noite' ? 'noite' : 'dia';
            aplicar();
        },
        setLensFlare(ativo) {
            estado.lensFlareAtivo = Boolean(ativo);
            aplicar();
        },
        setIntensidadeNoite(valor) {
            estado.intensidadeNoite = Math.max(0, Math.min(1, valor));
            if (estado.modo === 'noite') aplicar();
        },
        setDessaturacaoNoite(valor) {
            estado.dessaturacaoNoite = Math.max(0, Math.min(0.85, valor));
        },
    };
}
