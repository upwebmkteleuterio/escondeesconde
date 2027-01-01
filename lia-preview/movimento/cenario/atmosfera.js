// Módulo global reutilizável de Atmosfera Leve para Mobile:
// 1. Céu em Degradê Multi-Camadas + Névoa Direcional (2 tons de azul no lado oposto ao sol + 2 tons de dourado no lado do sol)
// 2. Dados de Color Grading Cinematográfico (sombras frias + luzes douradas + véu solar) para o pós-processamento existente (custo ~0)
// 3. Partículas leves de Poeira / Pólen flutuando no ar ao redor do jogador (1 único draw call com InstancedMesh)

import { atualizarReflexoVidrosPredios } from './predios.js';
import { GLSL_CEU_NOTURNO } from './ceuNoturno.js';

export const PRESETS_ATMOSFERA = Object.freeze({
    diaSuave: {
        nome: 'Dia Suave',
        // 2 tons de azul (zênite profundo + horizonte azul-claro)
        azulTopo: '#3d79c9',
        azulHorizonte: '#7bb5e8',
        // 2 tons de dourado (champanhe suave + dourado solar)
        douradoSuave: '#f0cf92',
        douradoIntenso: '#ffbb5c',
        // Color grading (sombras azuladas sutis, luzes douradas sutis)
        sombraCor: [0.88, 0.94, 1.06],
        luzCor: [1.06, 1.01, 0.91],
        poeiraCor: '#fff3cf',
        nevoaForca: 0.45,
        gradingForca: 0.35,
        poeiraForca: 0.55,
        // 3 camadas leves de Luz Dourada na cidade (Sol, Vidros, Rua)
        solQuenteForca: 0.25,
        reflexoVidroForca: 0.35,
        brilhoRuaForca: 0.20,
        corLuzSol: '#ffca85',
        godRaysForca: 0.35,
        godRaysAlcance: 0.62,
        godRaysDensidade: 0.68,
    },
    porDoSol: {
        nome: 'Dourado',
        // Referência 1: Pôr do sol dourado quente (cidade banhada em luz alaranjada)
        azulTopo: '#3c5d99',
        azulHorizonte: '#7a87b8',
        douradoSuave: '#f2b166',
        douradoIntenso: '#ff8e36',
        sombraCor: [0.84, 0.88, 1.08],
        luzCor: [1.14, 0.99, 0.82],
        poeiraCor: '#ffd98a',
        nevoaForca: 0.62,
        gradingForca: 0.60,
        poeiraForca: 0.72,
        solQuenteForca: 0.85,
        reflexoVidroForca: 0.90,
        brilhoRuaForca: 0.75,
        corLuzSol: '#ff963c',
        godRaysForca: 0.60,
        godRaysAlcance: 0.78,
        godRaysDensidade: 0.80,
    },
    floresta: {
        nome: 'Azul/Laranja',
        // Referência 2: Contraste atmosférico azul-petróleo à esquerda + laranja quente à direita
        azulTopo: '#1f4e78',
        azulHorizonte: '#4ea3c4',
        douradoSuave: '#f5a962',
        douradoIntenso: '#ff7e38',
        sombraCor: [0.78, 0.95, 1.12],
        luzCor: [1.14, 0.97, 0.84],
        poeiraCor: '#ffe5a8',
        nevoaForca: 0.68,
        gradingForca: 0.65,
        poeiraForca: 0.75,
        solQuenteForca: 0.65,
        reflexoVidroForca: 0.75,
        brilhoRuaForca: 0.55,
        corLuzSol: '#ff8b38',
        godRaysForca: 0.52,
        godRaysAlcance: 0.72,
        godRaysDensidade: 0.75,
    },
});

function registrarShaderCeuAtmosferico() {
    if (BABYLON.Effect.ShadersStore['atmoSkyVertexShader']) return;

    BABYLON.Effect.ShadersStore['atmoSkyVertexShader'] = `
        precision highp float;
        attribute vec3 position;
        uniform mat4 worldViewProjection;
        varying vec3 vDir;
        void main(void) {
            vDir = normalize(position);
            gl_Position = worldViewProjection * vec4(position, 1.0);
        }
    `;

    // Céu em degradê de 4 camadas: 2 tons de azul (topo + horizonte frio) + 2 tons de dourado (halo largo + brilho solar)
    BABYLON.Effect.ShadersStore['atmoSkyFragmentShader'] = `
        precision mediump float;
        varying vec3 vDir;
        uniform vec3 sunDir;
        uniform vec3 azulTopo;
        uniform vec3 azulHorizonte;
        uniform vec3 douradoSuave;
        uniform vec3 douradoIntenso;
        uniform float intensidadeNoite;
        ${GLSL_CEU_NOTURNO}

        void main(void) {
            vec3 dir = normalize(vDir);
            if (intensidadeNoite >= 0.0) {
                gl_FragColor = vec4(corCeuNoturno(dir.y, intensidadeNoite), 1.0);
                return;
            }
            float h = clamp(dir.y, 0.0, 1.0);

            // Camada 1 & 2: Degradê vertical dos 2 tons de azul
            vec3 baseAzul = mix(azulHorizonte, azulTopo, pow(h, 0.58));

            // Alinhamento horizontal/angular com o Sol (0 = lado oposto, 1 = direção do Sol)
            float solDot = clamp(dot(dir, normalize(sunDir)), -1.0, 1.0);
            float ladoSol = smoothstep(-0.20, 0.82, solDot);
            float bandaHorizonte = pow(1.0 - h, 1.75);

            // Camada 3: Dourado suave espalhado no horizonte voltado para o Sol
            vec3 cor = mix(baseAzul, douradoSuave, ladoSol * bandaHorizonte * 0.88);

            // Camada 4: Dourado intenso (Mie scattering) concentrado ao redor do Sol
            float brilhoSol = pow(max(0.0, solDot), 4.5) * (0.35 + 0.65 * bandaHorizonte);
            cor = mix(cor, douradoIntenso, clamp(brilhoSol * 0.92, 0.0, 0.92));

            gl_FragColor = vec4(cor, 1.0);
        }
    `;
}

function criarTexturaPoeira(scene) {
    const tex = new BABYLON.DynamicTexture('atmo_poeira_tex', 64, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 248, 225, 0.45)');
    g.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
}

export function criarSistemaAtmosfera(scene, { dirLight, hemiLight = null, camera, diametroCeu = 240, noiteUrbana = false }) {
    const { MeshBuilder, ShaderMaterial, StandardMaterial, Color3, Vector3, Mesh } = BABYLON;

    registrarShaderCeuAtmosferico();

    const estado = {
        ativo: true,             // Toggle geral (liga/desliga as técnicas juntas p/ comparação)
        preset: 'diaSuave',      // 'diaSuave' | 'porDoSol' | 'floresta'
        nevoaAtiva: true,        // Técnica 1: Céu multi-camadas + Névoa direcional
        nevoaForca: 0.45,        // 0..1
        densidadeManual: null,   // Quando ajustado pelo slider Névoa em Lente UE5 (0..0.05)
        gradingAtivo: true,      // Técnica 2: Color Grading cinematográfico + véu solar
        gradingForca: 0.35,      // 0..1
        poeiraAtiva: true,       // Técnica 3: Partículas de poeira/pólen no ar
        poeiraForca: 0.55,       // 0..1
        // 3 Técnicas Leves de Luz Dourada (Pôr do Sol na cidade 3D)
        luzDouradaAtiva: true,   // Toggle das 3 técnicas de iluminação quente
        solQuenteForca: 0.25,    // 1. Temperatura de cor do Sol + sombras azuladas
        reflexoVidroForca: 0.35, // 2. Reflexo laranja nos vidros dos prédios
        corReflexoVidro: '#ff8a2b', // Cor configurável do reflexo nos vidros
        brilhoRuaForca: 0.20,    // 3. Brilho quente rasante no asfalto
        // 4. Raios de Sol Volumétricos (God Rays atravessando árvores, postes e prédios)
        godRaysAtivo: true,      // Toggle dos God Rays (0 custo de GPU quando desligado ou à noite)
        godRaysForca: 0.35,      // 0..1 -> exposição/brilho dos feixes
        godRaysAlcance: 0.62,    // 0..1 -> decay (comprimento dos feixes atravessando árvores)
        godRaysDensidade: 0.68,  // 0..1 -> densidade/suavidade dos raios
        godRaysQualidade: 'medio', // 'leve' (24) | 'medio' (40) | 'alto' (60)
    };

    const fogPadraoDia = {
        color: scene.fogColor.clone(),
        density: scene.fogDensity,
    };

    const luzPadraoDia = {
        dirDiffuse: dirLight.diffuse ? dirLight.diffuse.clone() : new Color3(1, 0.98, 0.94),
        dirSpecular: dirLight.specular ? dirLight.specular.clone() : new Color3(1, 0.98, 0.94),
        hemiDiffuse: hemiLight?.diffuse ? hemiLight.diffuse.clone() : new Color3(0.85, 0.91, 1.0),
        hemiGround: hemiLight?.groundColor ? hemiLight.groundColor.clone() : new Color3(0.28, 0.30, 0.34),
    };

    // Direção visível do Sol (mesmo azimute da luz solar + elevação ~25°, alinhado com clima.js)
    const dirLuzOposta = dirLight.direction.normalizeToNew().scale(-1);
    const azimute = Math.atan2(dirLuzOposta.z, dirLuzOposta.x);
    const elev = 25 * Math.PI / 180;
    const sunDir = new Vector3(
        Math.cos(elev) * Math.cos(azimute),
        Math.sin(elev),
        Math.cos(elev) * Math.sin(azimute)
    ).normalize();

    // === 1. CÉU EM DEGRADÊ 4-CAMADAS (1 esfera super leve no infinito) ===
    const skyMat = new ShaderMaterial('mat_atmo_sky', scene, {
        vertex: 'atmoSky',
        fragment: 'atmoSky',
    }, {
        attributes: ['position'],
        uniforms: ['worldViewProjection', 'sunDir', 'azulTopo', 'azulHorizonte', 'douradoSuave', 'douradoIntenso', 'intensidadeNoite'],
        needAlphaBlending: false,
    });
    let intensidadeCeu = -1;
    skyMat.setFloat('intensidadeNoite', intensidadeCeu);
    skyMat.backFaceCulling = false;
    skyMat.disableDepthWrite = true;
    skyMat.fogEnabled = false;

    const skyDome = MeshBuilder.CreateSphere('AbobadaAtmosfera', {
        diameter: diametroCeu,
        segments: 14,
        sideOrientation: Mesh.BACKSIDE,
    }, scene);
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.infiniteDistance = true;
    skyDome.alwaysSelectAsActiveMesh = true;
    skyDome.renderingGroupId = 0;

    // Cores pré-alocadas (zero GC no loop)
    const cAzulTopo = new Color3();
    const cAzulHoriz = new Color3();
    const cDouradoSuave = new Color3();
    const cDouradoIntenso = new Color3();
    const cFogAtual = new Color3();
    const camForward = new Vector3();

    // === 3. PARTÍCULAS DE POEIRA / PÓLEN NO AR (1 único draw call com InstancedMesh) ===
    const poeiraTex = criarTexturaPoeira(scene);
    const poeiraMat = new StandardMaterial('mat_atmo_poeira', scene);
    poeiraMat.diffuseTexture = poeiraTex;
    poeiraMat.emissiveTexture = poeiraTex;
    poeiraMat.emissiveColor = Color3.FromHexString('#fff3cf');
    poeiraMat.useAlphaFromDiffuseTexture = true;
    poeiraMat.disableLighting = true;
    poeiraMat.fogEnabled = false;
    poeiraMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
    poeiraMat.alpha = 0.42;

    const mestrePoeira = MeshBuilder.CreatePlane('AtmoPoeiraMestre', { size: 0.085 }, scene);
    mestrePoeira.material = poeiraMat;
    mestrePoeira.isVisible = false;
    mestrePoeira.isPickable = false;
    mestrePoeira.receiveShadows = false;
    mestrePoeira.billboardMode = Mesh.BILLBOARDMODE_ALL;

    const totalPoeira = 26;
    const areaXZ = 14.0;
    const meiaAreaXZ = areaXZ * 0.5;
    const alturaMax = 4.4;
    const particulas = [];
    let seed = 7331;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < totalPoeira; i++) {
        const inst = mestrePoeira.createInstance(`atmo_p_${i}`);
        inst.isPickable = false;
        inst.receiveShadows = false;
        inst.alwaysSelectAsActiveMesh = true;
        inst.billboardMode = Mesh.BILLBOARDMODE_ALL;
        const esc = 0.55 + rand() * 0.95;
        inst.scaling.set(esc, esc, esc);
        particulas.push({
            mesh: inst,
            ox: (rand() - 0.5) * areaXZ,
            oy: 0.35 + rand() * (alturaMax - 0.45),
            oz: (rand() - 0.5) * areaXZ,
            velY: 0.08 + rand() * 0.14,
            velX: (rand() - 0.5) * 0.22,
            velZ: (rand() - 0.5) * 0.22,
            fase: rand() * Math.PI * 2,
        });
    }

    let tempo = 0;
    let alinhamentoSolAtual = 0.5;
    let ultimaChaveLuz = '';
    const cSolAlvo = new Color3();
    const cHemiCeuAlvo = new Color3(0.62, 0.78, 1.0);
    const cHemiChaoAlvo = new Color3(0.46, 0.30, 0.18);

    function aplicarLuzDourada(ehNoite = false, forcar = false) {
        const ativoLuz = estado.ativo && estado.luzDouradaAtiva && !ehNoite;
        const fSol = ativoLuz ? estado.solQuenteForca : 0;
        const fVidro = ativoLuz ? estado.reflexoVidroForca : 0;
        const fRua = ativoLuz ? estado.brilhoRuaForca : 0;
        const p = PRESETS_ATMOSFERA[estado.preset] || PRESETS_ATMOSFERA.diaSuave;
        const corHex = p.corLuzSol || '#ff963c';
        const corVidroHex = estado.corReflexoVidro || corHex;

        const chave = `${ehNoite ? 1 : 0}|${fSol.toFixed(2)}|${fVidro.toFixed(2)}|${fRua.toFixed(2)}|${corHex}|${corVidroHex}`;
        if (!forcar && chave === ultimaChaveLuz) return;
        ultimaChaveLuz = chave;

        // 1. Temperatura de cor nas luzes globais (apenas de Dia; Noite fica sob controle do clima.js)
        if (!ehNoite) {
            cSolAlvo.copyFrom(Color3.FromHexString(corHex));
            Color3.LerpToRef(luzPadraoDia.dirDiffuse, cSolAlvo, fSol * 0.92, dirLight.diffuse);
            Color3.LerpToRef(luzPadraoDia.dirSpecular, cSolAlvo, Math.min(1, fSol * 0.85 + fVidro * 0.45), dirLight.specular);
            if (hemiLight) {
                Color3.LerpToRef(luzPadraoDia.hemiDiffuse, cHemiCeuAlvo, fSol * 0.75, hemiLight.diffuse);
                Color3.LerpToRef(luzPadraoDia.hemiGround, cHemiChaoAlvo, fSol * 0.85, hemiLight.groundColor);
            }
        }

        // 2. Reflexo laranja exclusivo nos vidros dos prédios (descongela -> atualiza -> recongela)
        atualizarReflexoVidrosPredios(scene, fVidro, corVidroHex);

        // 3. Brilho quente rasante no asfalto das ruas
        if (scene.materials) {
            for (let i = 0; i < scene.materials.length; i++) {
                const mat = scene.materials[i];
                if (!mat || !mat.name || !mat.name.includes('asfalto')) continue;
                const estavaCongelado = mat.isFrozen;
                if (estavaCongelado) mat.unfreeze();
                if (fRua > 0.01) {
                    const c = Color3.FromHexString(corHex);
                    mat.specularColor.set(
                        0.018 + c.r * 0.52 * fRua,
                        0.018 + c.g * 0.34 * fRua,
                        0.018 + c.b * 0.18 * fRua
                    );
                    mat.specularPower = 16 - fRua * 6;
                } else {
                    mat.specularColor.set(0.018, 0.018, 0.018);
                    mat.specularPower = 16;
                }
                if (estavaCongelado) mat.freeze();
            }
        }
    }

    // === 4. RAIOS DE SOL VOLUMÉTRICOS (GOD RAYS — Screen-Space Volumetric Light Scattering) ===
    const GOD_RAYS_QUALIDADES = Object.freeze({
        leve:  { passRatio: 0.22, samples: 24 },
        medio: { passRatio: 0.30, samples: 40 },
        alto:  { passRatio: 0.40, samples: 60 },
    });

    const godRaysTex = new BABYLON.DynamicTexture('atmo_godrays_tex', 128, scene, true);
    {
        const ctx = godRaysTex.getContext();
        ctx.clearRect(0, 0, 128, 128);
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0.0, 'rgba(255, 252, 232, 1.0)');
        g.addColorStop(0.28, 'rgba(255, 215, 138, 0.85)');
        g.addColorStop(0.62, 'rgba(255, 165, 78, 0.28)');
        g.addColorStop(1.0, 'rgba(255, 140, 48, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        godRaysTex.hasAlpha = true;
        godRaysTex.update(true);
    }

    const godRaysMat = new StandardMaterial('mat_atmo_godrays_sol', scene);
    godRaysMat.diffuseTexture = godRaysTex;
    godRaysMat.emissiveTexture = godRaysTex;
    godRaysMat.useAlphaFromDiffuseTexture = true;
    godRaysMat.emissiveColor = Color3.FromHexString('#ffbd6e');
    godRaysMat.specularColor = Color3.Black();
    godRaysMat.disableLighting = true;
    godRaysMat.fogEnabled = false;
    godRaysMat.alphaMode = BABYLON.Engine.ALPHA_ADD;

    const godRaysMesh = MeshBuilder.CreatePlane('AtmoGodRaysSol', { size: 22 }, scene);
    godRaysMesh.material = godRaysMat;
    godRaysMesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    godRaysMesh.isPickable = false;
    godRaysMesh.receiveShadows = false;
    godRaysMesh.renderingGroupId = 0;
    godRaysMesh.setEnabled(false);

    let vls = null;
    let vlsAnexado = false;
    let vlsQualidadeAtual = '';
    let vlsUltimoTotalMalhas = -1;
    const solPosTemp = new Vector3();
    const solTelaTemp = new Vector3();

    function deveExcluirDosGodRays(m) {
        if (!m || m === godRaysMesh) return false;
        const nome = m.name || '';
        return (
            m === skyDome
            || nome === 'AbobadaAtmosfera'
            || nome === 'SolVisivel'
            || nome === 'SolHalo'
            || nome === 'LuaVisivel'
            || nome === 'LuaHalo'
            || nome === 'CampoEstrelas'
            || nome === 'AtmoPoeiraMestre'
            || nome.startsWith('atmo_p_')
            || nome.startsWith('folha_part_')
            || nome.startsWith('cone_')
            || nome.startsWith('halo_')
            || nome.includes('Cone')
            || nome.includes('Halo')
        );
    }

    function sincronizarExclusoesGodRays() {
        if (!vls || !scene.meshes) return;
        if (scene.meshes.length === vlsUltimoTotalMalhas) return;
        vlsUltimoTotalMalhas = scene.meshes.length;
        const excluidas = [];
        for (let i = 0; i < scene.meshes.length; i++) {
            const m = scene.meshes[i];
            if (deveExcluirDosGodRays(m)) excluidas.push(m);
        }
        vls.excludedMeshes = excluidas;
    }

    function definirAnexoGodRays(anexar) {
        if (!vls || vlsAnexado === anexar) return;
        const rtt = vls._volumetricLightScatteringRTT;
        if (anexar) {
            if (rtt && scene.customRenderTargets && !scene.customRenderTargets.includes(rtt)) {
                scene.customRenderTargets.push(rtt);
            }
            camera.attachPostProcess(vls);
            godRaysMesh.setEnabled(true);
            vlsAnexado = true;
        } else {
            camera.detachPostProcess(vls);
            if (rtt && scene.customRenderTargets) {
                const idx = scene.customRenderTargets.indexOf(rtt);
                if (idx >= 0) scene.customRenderTargets.splice(idx, 1);
            }
            godRaysMesh.setEnabled(false);
            vlsAnexado = false;
        }
    }

    function destruirGodRays() {
        if (vls) {
            // Reanexa brevemente para o dispose limpar tudo corretamente
            if (!vlsAnexado) definirAnexoGodRays(true);
            try { vls.dispose(camera); } catch {}
            vls = null;
        }
        vlsAnexado = false;
        vlsQualidadeAtual = '';
        vlsUltimoTotalMalhas = -1;
        godRaysMesh.setEnabled(false);
    }

    function garantirGodRays(ativo) {
        if (!ativo) {
            if (vls) destruirGodRays();
            return;
        }
        const qNome = GOD_RAYS_QUALIDADES[estado.godRaysQualidade] ? estado.godRaysQualidade : 'medio';
        if (vls && vlsQualidadeAtual === qNome) return;

        destruirGodRays();
        const cfg = GOD_RAYS_QUALIDADES[qNome];
        try {
            vls = new BABYLON.VolumetricLightScatteringPostProcess(
                'atmoGodRaysVLS',
                { passRatio: cfg.passRatio, postProcessRatio: 1.0 },
                camera,
                godRaysMesh,
                cfg.samples,
                BABYLON.Texture.BILINEAR_SAMPLINGMODE,
                scene.getEngine(),
                false
            );
            vls.useCustomMeshPosition = true;
            vls.weight = 0.58;
            vlsAnexado = true;
            vlsQualidadeAtual = qNome;
            godRaysMesh.setEnabled(true);
            sincronizarExclusoesGodRays();
        } catch (err) {
            console.warn('[Atmosfera] God Rays indisponível neste dispositivo:', err);
            vls = null;
            vlsAnexado = false;
            godRaysMesh.setEnabled(false);
        }
    }

    function sincronizarPaleta() {
        const p = PRESETS_ATMOSFERA[estado.preset] || PRESETS_ATMOSFERA.diaSuave;
        cAzulTopo.copyFrom(Color3.FromHexString(p.azulTopo));
        cAzulHoriz.copyFrom(Color3.FromHexString(p.azulHorizonte));
        cDouradoSuave.copyFrom(Color3.FromHexString(p.douradoSuave));
        cDouradoIntenso.copyFrom(Color3.FromHexString(p.douradoIntenso));

        skyMat.setVector3('sunDir', sunDir);
        skyMat.setColor3('azulTopo', cAzulTopo);
        skyMat.setColor3('azulHorizonte', cAzulHoriz);
        skyMat.setColor3('douradoSuave', cDouradoSuave);
        skyMat.setColor3('douradoIntenso', cDouradoIntenso);

        poeiraMat.emissiveColor.copyFrom(Color3.FromHexString(p.poeiraCor));
        godRaysMat.emissiveColor.copyFrom(Color3.FromHexString(p.douradoIntenso || '#ffbd6e'));
        ultimaChaveLuz = '';
    }

    function aplicarPreset(nomePreset) {
        const p = PRESETS_ATMOSFERA[nomePreset];
        if (!p) return;
        estado.preset = nomePreset;
        estado.nevoaForca = p.nevoaForca;
        estado.gradingForca = p.gradingForca;
        estado.poeiraForca = p.poeiraForca;
        estado.solQuenteForca = p.solQuenteForca;
        estado.reflexoVidroForca = p.reflexoVidroForca;
        estado.brilhoRuaForca = p.brilhoRuaForca;
        estado.godRaysForca = p.godRaysForca;
        estado.godRaysAlcance = p.godRaysAlcance;
        estado.godRaysDensidade = p.godRaysDensidade;
        sincronizarPaleta();
    }

    sincronizarPaleta();

    function wrapCoord(v, centro, faixa, metade) {
        let d = v - centro;
        if (d > metade) d -= faixa * Math.ceil((d - metade) / faixa);
        else if (d < -metade) d += faixa * Math.ceil((-metade - d) / faixa);
        return centro + d;
    }

    function atualizar(dt, posJogador, ehNoite, vento, intensidadeNoite = 0.75) {
        tempo += dt;

        // Aplica as 3 técnicas de Luz Dourada apenas quando algum parâmetro ou Dia/Noite mudar (0 custo por frame)
        aplicarLuzDourada(ehNoite);

        // Calcula alinhamento da câmera com o Sol (0 = oposto ao Sol, 1 = olhando para o Sol)
        camera.getDirectionToRef(Vector3.Forward(), camForward);
        const dotSol = Vector3.Dot(camForward, sunDir);
        alinhamentoSolAtual = Math.max(0, Math.min(1, dotSol * 0.5 + 0.5));

        // Atualiza God Rays Volumétricos com Auto-Suspensão inteligente:
        // - Desligado, à noite ou força=0 -> destrói o passe (0 custo)
        // - Ligado de dia, mas Sol fora do campo visual da câmera (de costas ou olhando para o chão) ->
        //   desanexa instantaneamente o pós-processo e o RTT interno (recupera 100% dos FPS, sem travar ao religar!)
        const usarGodRays = estado.ativo && estado.godRaysAtivo && !ehNoite && estado.godRaysForca > 0.01;
        garantirGodRays(usarGodRays);
        if (vls) {
            const distSolVls = 104;
            const gx = camera.position.x + sunDir.x * distSolVls;
            const gy = camera.position.y + sunDir.y * distSolVls;
            const gz = camera.position.z + sunDir.z * distSolVls;

            // Projeta o Sol para coordenadas normalizadas da tela (-1..+1 = dentro da tela)
            let fatorTela = 0;
            if (dotSol > 0.20) {
                solPosTemp.set(gx, gy, gz);
                Vector3.ProjectToRef(
                    solPosTemp,
                    BABYLON.Matrix.IdentityReadOnly,
                    scene.getTransformMatrix(),
                    { x: -1, y: -1, width: 2, height: 2 },
                    solTelaTemp
                );
                // Distância do Sol até o retângulo visível da tela (com folga suave de 0.30 nas bordas)
                const distBorda = Math.max(Math.abs(solTelaTemp.x), Math.abs(solTelaTemp.y));
                if (solTelaTemp.z >= 0 && solTelaTemp.z <= 1 && distBorda < 1.30) {
                    const tBorda = Math.max(0, Math.min(1, (1.30 - distBorda) / 0.38));
                    fatorTela = tBorda * tBorda * (3 - 2 * tBorda);
                }
            }

            if (fatorTela <= 0.005) {
                definirAnexoGodRays(false);
            } else {
                definirAnexoGodRays(true);
                sincronizarExclusoesGodRays();
                godRaysMesh.position.set(gx, gy, gz);
                vls.customMeshPosition.set(gx, gy, gz);
                vls.exposure = estado.godRaysForca * 0.62 * fatorTela;
                vls.decay = 0.90 + estado.godRaysAlcance * 0.082;
                vls.density = 0.45 + estado.godRaysDensidade * 0.60;
            }
        }

        const ceuAtivo = estado.ativo && estado.nevoaAtiva && !ehNoite;
        const ceuNoturnoAtivo = noiteUrbana && ehNoite;
        const novaIntensidade = ceuNoturnoAtivo ? intensidadeNoite : -1;
        if (novaIntensidade !== intensidadeCeu) {
            intensidadeCeu = novaIntensidade;
            skyMat.setFloat('intensidadeNoite', intensidadeCeu);
        }
        skyDome.setEnabled(ceuAtivo || ceuNoturnoAtivo);

        // Atualiza névoa direcional de 4 camadas (apenas no modo Dia; Noite mantém sua própria penumbra!)
        if (!ehNoite) {
            if (ceuAtivo) {
                const t = alinhamentoSolAtual;
                if (t < 0.35) {
                    Color3.LerpToRef(cAzulTopo, cAzulHoriz, t / 0.35, cFogAtual);
                } else if (t < 0.72) {
                    Color3.LerpToRef(cAzulHoriz, cDouradoSuave, (t - 0.35) / 0.37, cFogAtual);
                } else {
                    Color3.LerpToRef(cDouradoSuave, cDouradoIntenso, (t - 0.72) / 0.28, cFogAtual);
                }
                scene.fogColor.copyFrom(cFogAtual);
                scene.fogDensity = estado.densidadeManual !== null
                    ? estado.densidadeManual
                    : estado.nevoaForca * 0.018;
            } else {
                scene.fogColor.copyFrom(fogPadraoDia.color);
                scene.fogDensity = estado.densidadeManual !== null
                    ? estado.densidadeManual
                    : (estado.ativo ? 0 : fogPadraoDia.density);
            }
        }

        // Atualiza partículas leves de poeira/pólen:
        // - Vento parado (calmaria): flutuam levemente no padrão original
        // - Brisa fraca: derivam suavemente acompanhando a direção do vento
        // - Rajada forte: são levadas com mais força na direção do vento + leve turbulência
        const mostrarPoeira = estado.ativo && estado.poeiraAtiva && estado.poeiraForca > 0.01;
        poeiraMat.alpha = (ehNoite ? 0.24 : 0.62) * estado.poeiraForca;
        const temVento = !!(vento && vento.ativo && vento.forcaAtual > 0.01);
        const empuxoPoeira = temVento ? (vento.forcaAtual * 1.45 + vento.rajada * vento.forcaAtual * 3.4) : 0;
        const ventoPoeiraX = temVento ? vento.dirX * empuxoPoeira : 0;
        const ventoPoeiraZ = temVento ? vento.dirZ * empuxoPoeira : 0;
        const turbRajada = temVento ? vento.rajada * vento.forcaAtual * 0.55 : 0;

        for (let i = 0; i < particulas.length; i++) {
            const p = particulas[i];
            if (!mostrarPoeira) {
                if (p.mesh.isEnabled()) p.mesh.setEnabled(false);
                continue;
            }
            if (!p.mesh.isEnabled()) p.mesh.setEnabled(true);

            p.ox += (p.velX + ventoPoeiraX + Math.sin(tempo * 0.85 + p.fase) * 0.14) * dt;
            p.oz += (p.velZ + ventoPoeiraZ + Math.cos(tempo * 0.75 + p.fase) * 0.14) * dt;
            p.oy += (p.velY + Math.sin(tempo * 3.2 + p.fase) * turbRajada) * dt;
            if (p.oy > alturaMax) p.oy = 0.25;
            else if (p.oy < 0.20) p.oy = alturaMax - 0.15;

            p.ox = wrapCoord(p.ox, posJogador.x, areaXZ, meiaAreaXZ);
            p.oz = wrapCoord(p.oz, posJogador.z, areaXZ, meiaAreaXZ);

            p.mesh.position.set(p.ox, posJogador.y + p.oy, p.oz);
        }
    }

    function obterPosProcesso(ehNoite) {
        if (!estado.ativo || !estado.gradingAtivo || estado.gradingForca <= 0.005 || ehNoite) {
            return {
                forca: 0,
                sombraCor: [1, 1, 1],
                luzCor: [1, 1, 1],
                veuSolar: 0,
                corVeu: [1, 0.85, 0.6],
            };
        }
        const p = PRESETS_ATMOSFERA[estado.preset] || PRESETS_ATMOSFERA.diaSuave;
        // Véu suave dourado quando olha na direção do Sol (efeito "ar iluminado" sem pesar no celular)
        const veu = Math.pow(alinhamentoSolAtual, 2.2) * estado.gradingForca * 0.28;
        return {
            forca: estado.gradingForca,
            sombraCor: p.sombraCor,
            luzCor: p.luzCor,
            veuSolar: veu,
            corVeu: [cDouradoIntenso.r, cDouradoIntenso.g, cDouradoIntenso.b],
        };
    }

    return {
        estado,
        aplicarPreset,
        sincronizarPaleta,
        aplicarLuzDourada,
        atualizar,
        obterPosProcesso,
    };
}
