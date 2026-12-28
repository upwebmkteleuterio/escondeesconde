/**
 * Shaders GLSL reais dos Poderes — HIDEFALL (fiel ao protótipo do usuário):
 *
 * 1) Visão Raio-X (Superman — Lente Circular no Centro da Tela):
 *    - MaterialPluginBase injetado nos materiais `mat_predio_*` da Cidade.
 *    - Apenas os pixels DENTRO da lente circular central (e dentro de `xrayRange` metros)
 *      ficam translúcidos com brilho estrutural ciano (Fresnel + anel da lente).
 *    - Todo o resto dos prédios fora da lente permanece 100% sólido!
 *    - Quando desligado (`xrayAmount <= 0.005`), os materiais voltam a ficar congelados (0% de custo extra).
 *
 * 2) Camuflagem Óptica (Predador — Refração Real do Fundo com RTT):
 *    - MaterialPluginBase injetado nos materiais da Lia (preservando 100% do esqueleto/animações/cabelo/cores).
 *    - Captura o cenário atrás da personagem em `RenderTargetTexture` (512px) APENAS enquanto ativo.
 *    - Distorção de vidro pela normal projetada nos eixos da câmera (`camRight`, `camUp`) +
 *      ondulação orgânica (`ripple`) + prisma RGB (`chromaStrength`) + contorno Fresnel +
 *      faixa de energia (`scanBand`) varrendo o corpo durante a transição de 1,5s!
 */

const { MaterialPluginBase } = BABYLON;

// ============================================================================
// 1. PLUGIN GLSL: VISÃO RAIO-X (SUPERMAN — LENTE CIRCULAR CENTRAL)
// ============================================================================
class SupermanXrayPlugin extends MaterialPluginBase {
    constructor(material, estadoCompartilhado) {
        super(material, 'SupermanXrayPlugin', 220, { SUPERMAN_XRAY: false });
        this._estado = estadoCompartilhado;
        this._habilitado = false;
    }

    get ativo() {
        return this._habilitado;
    }

    set ativo(valor) {
        const novo = Boolean(valor);
        if (this._habilitado === novo) return;
        this._habilitado = novo;
        this._enable(novo);
        this.markAllDefinesAsDirty();
    }

    prepareDefines(defines) {
        defines.SUPERMAN_XRAY = this._habilitado;
    }

    getClassName() {
        return 'SupermanXrayPlugin';
    }

    getUniforms() {
        return {
            ubo: [
                { name: 'uXrayPlayerPos', size: 3, type: 'vec3' },
                { name: 'uXrayCameraPos', size: 3, type: 'vec3' },
                { name: 'uXrayAmount', size: 1, type: 'float' },
                { name: 'uXrayAspect', size: 1, type: 'float' },
                { name: 'uXrayRange', size: 1, type: 'float' },
                { name: 'uXrayFocusRadius', size: 1, type: 'float' },
                { name: 'uXrayMinAlpha', size: 1, type: 'float' },
                { name: 'uXrayRimStrength', size: 1, type: 'float' },
            ],
            fragment: `
                #ifdef SUPERMAN_XRAY
                    uniform vec3 uXrayPlayerPos;
                    uniform vec3 uXrayCameraPos;
                    uniform float uXrayAmount;
                    uniform float uXrayAspect;
                    uniform float uXrayRange;
                    uniform float uXrayFocusRadius;
                    uniform float uXrayMinAlpha;
                    uniform float uXrayRimStrength;
                #endif
            `,
        };
    }

    bindForSubMesh(uniformBuffer) {
        if (!this._habilitado) return;
        const e = this._estado;
        uniformBuffer.updateVector3('uXrayPlayerPos', e.playerPos);
        uniformBuffer.updateVector3('uXrayCameraPos', e.cameraPos);
        uniformBuffer.updateFloat('uXrayAmount', e.amount);
        uniformBuffer.updateFloat('uXrayAspect', e.aspect);
        uniformBuffer.updateFloat('uXrayRange', e.range);
        uniformBuffer.updateFloat('uXrayFocusRadius', e.focusRadius);
        uniformBuffer.updateFloat('uXrayMinAlpha', e.minAlpha);
        uniformBuffer.updateFloat('uXrayRimStrength', e.rimStrength);
    }

    getCustomCode(shaderType) {
        if (shaderType === 'vertex') {
            return {
                CUSTOM_VERTEX_DEFINITIONS: `
                    #ifdef SUPERMAN_XRAY
                        varying vec4 vXrayClipPos;
                    #endif
                `,
                CUSTOM_VERTEX_MAIN_END: `
                    #ifdef SUPERMAN_XRAY
                        vXrayClipPos = gl_Position;
                    #endif
                `,
            };
        }
        if (shaderType === 'fragment') {
            return {
                CUSTOM_FRAGMENT_DEFINITIONS: `
                    #ifdef SUPERMAN_XRAY
                        varying vec4 vXrayClipPos;
                    #endif
                `,
                CUSTOM_FRAGMENT_MAIN_END: `
                    #ifdef SUPERMAN_XRAY
                        if (uXrayAmount > 0.005) {
                            // 1) Distância máxima em metros ao redor do jogador
                            float xrayDistPlayer = length(vPositionW.xz - uXrayPlayerPos.xz);
                            float xrayRangeFactor = 1.0 - smoothstep(uXrayRange * 0.68, uXrayRange, xrayDistPlayer);

                            // 2) Lente circular no centro da tela (só fica transparente DENTRO da lente!)
                            vec2 xrayScreenUV = (vXrayClipPos.xy / max(0.0001, vXrayClipPos.w)) * 0.5 + 0.5;
                            vec2 xrayCentered = (xrayScreenUV - vec2(0.5)) * vec2(uXrayAspect, 1.0);
                            float xrayFocusDist = length(xrayCentered);
                            float xrayLensFactor = 1.0 - smoothstep(uXrayFocusRadius * 0.28, uXrayFocusRadius, xrayFocusDist);

                            float xrayMask = uXrayAmount * xrayRangeFactor * xrayLensFactor;
                            float xrayAlpha = mix(1.0, uXrayMinAlpha, xrayMask);

                            // Brilho estrutural Fresnel + borda da lente circular (para manter leitura da parede)
                            vec3 xrayN = normalize(vNormalW);
                            vec3 xrayV = normalize(uXrayCameraPos - vPositionW);
                            float xrayFresnel = pow(1.0 - max(dot(xrayN, xrayV), 0.0), 2.2);
                            float xrayLensRing = smoothstep(uXrayFocusRadius * 0.55, uXrayFocusRadius * 0.88, xrayFocusDist)
                                * (1.0 - smoothstep(uXrayFocusRadius * 0.88, uXrayFocusRadius * 1.04, xrayFocusDist));
                            vec3 xrayTint = vec3(0.32, 0.82, 1.0) * (xrayFresnel * 0.55 + xrayLensRing * 0.45) * uXrayRimStrength * uXrayAmount * xrayRangeFactor;

                            gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.75, 0.92, 1.05), xrayMask * 0.45) + xrayTint;
                            gl_FragColor.a = xrayAlpha;
                        }
                    #endif
                `,
            };
        }
        return null;
    }
}

export function criarControladorRaioX(scene) {
    const estado = {
        playerPos: new BABYLON.Vector3(0, 0, 0),
        cameraPos: new BABYLON.Vector3(0, 2, -5),
        amount: 0,
        target: 0,
        aspect: 16 / 9,
        range: 28.0,
        focusRadius: 0.36,
        minAlpha: 0.15,
        rimStrength: 0.72,
    };

    const registros = [];
    let inicializado = false;
    let ativoNoMaterial = false;

    function garantirPlugins() {
        if (inicializado) return;
        inicializado = true;
        for (const mat of scene.materials) {
            if (!mat || !mat.name || !mat.name.startsWith('mat_predio_')) continue;
            if (typeof mat.pluginManager === 'undefined') continue;
            const plugin = new SupermanXrayPlugin(mat, estado);
            registros.push({
                mat,
                plugin,
                frozenOriginal: Boolean(mat.isFrozen),
                alphaOriginal: mat.alpha ?? 1,
            });
        }
    }

    function aplicarEstadoNosMateriais(ligar) {
        if (ativoNoMaterial === ligar) return;
        ativoNoMaterial = ligar;
        for (const reg of registros) {
            if (ligar) {
                if (reg.mat.isFrozen) reg.mat.unfreeze();
                reg.mat.alpha = 0.999; // Coloca no pass de transparência sem deixar o prédio todo transparente (o shader controla a lente!)
                reg.plugin.ativo = true;
            } else {
                reg.plugin.ativo = false;
                reg.mat.alpha = reg.alphaOriginal;
                if (reg.frozenOriginal) reg.mat.freeze();
            }
        }
    }

    function definirAtivo(ligado) {
        garantirPlugins();
        estado.target = ligado ? 1 : 0;
        if (ligado) aplicarEstadoNosMateriais(true);
    }

    function atualizar(dt, playerPos) {
        if (!inicializado && estado.target <= 0) return 0;
        const speed = 3.2;
        if (Math.abs(estado.amount - estado.target) > 0.002) {
            const dir = estado.target > estado.amount ? 1 : -1;
            estado.amount = Math.max(0, Math.min(1, estado.amount + dir * dt * speed));
        } else {
            estado.amount = estado.target;
        }

        if (estado.amount <= 0.002 && estado.target === 0) {
            aplicarEstadoNosMateriais(false);
            return 0;
        }

        if (playerPos) estado.playerPos.copyFrom(playerPos);
        const cam = scene.activeCamera;
        if (cam) estado.cameraPos.copyFrom(cam.globalPosition || cam.position);
        const eng = scene.getEngine();
        const w = eng.getRenderWidth() || 1280;
        const h = eng.getRenderHeight() || 720;
        estado.aspect = w / Math.max(1, h);
        return estado.amount;
    }

    return {
        definirAtivo,
        atualizar,
        get amount() { return estado.amount; },
        get focusRadius() { return estado.focusRadius; },
    };
}

// ============================================================================
// 2. SHADER DEDICADO: CAMUFLAGEM ÓPTICA PREDADOR (COM SKINNING DE ESQUELETO + RTT 256px)
//    - Usa ShaderMaterial próprio (fiel ao arquivo do usuário) em vez de recompilar PBRMaterial:
//      compila em ~3ms (zero travamento!), não conflita com escuridao.js, funciona 100% na 1ª, 2ª, 3ª vez
//      e usa backFaceCulling=true para nunca mostrar o interior da cabeça/pernas!
// ============================================================================
BABYLON.Effect.ShadersStore['hidefallPredatorVertexShader'] = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    #if NUM_BONE_INFLUENCERS > 0
        attribute vec4 matricesIndices;
        attribute vec4 matricesWeights;
        #if NUM_BONE_INFLUENCERS > 4
            attribute vec4 matricesIndicesExtra;
            attribute vec4 matricesWeightsExtra;
        #endif
    #endif

    uniform mat4 world;
    uniform mat4 viewProjection;
    #if NUM_BONE_INFLUENCERS > 0
        uniform mat4 mBones[BonesPerMesh];
    #endif

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec4 vClipPos;

    void main(void) {
        mat4 finalWorld = world;
        #if NUM_BONE_INFLUENCERS > 0
            mat4 influence = mBones[int(matricesIndices[0])] * matricesWeights[0];
            #if NUM_BONE_INFLUENCERS > 1
                influence += mBones[int(matricesIndices[1])] * matricesWeights[1];
            #endif
            #if NUM_BONE_INFLUENCERS > 2
                influence += mBones[int(matricesIndices[2])] * matricesWeights[2];
            #endif
            #if NUM_BONE_INFLUENCERS > 3
                influence += mBones[int(matricesIndices[3])] * matricesWeights[3];
            #endif
            #if NUM_BONE_INFLUENCERS > 4
                influence += mBones[int(matricesIndicesExtra[0])] * matricesWeightsExtra[0];
            #endif
            #if NUM_BONE_INFLUENCERS > 5
                influence += mBones[int(matricesIndicesExtra[1])] * matricesWeightsExtra[1];
            #endif
            #if NUM_BONE_INFLUENCERS > 6
                influence += mBones[int(matricesIndicesExtra[2])] * matricesWeightsExtra[2];
            #endif
            #if NUM_BONE_INFLUENCERS > 7
                influence += mBones[int(matricesIndicesExtra[3])] * matricesWeightsExtra[3];
            #endif
            finalWorld = world * influence;
        #endif

        vec4 wp = finalWorld * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(finalWorld) * normal);
        vClipPos = viewProjection * wp;
        gl_Position = vClipPos;
    }
`;

BABYLON.Effect.ShadersStore['hidefallPredatorFragmentShader'] = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec4 vClipPos;

    uniform sampler2D bgSampler;
    uniform vec3 baseColor;
    uniform vec3 cameraPos;
    uniform vec3 camRight;
    uniform vec3 camUp;
    uniform vec3 sunDir;
    uniform float playerY;
    uniform float timeSec;
    uniform float cloakProgress;    // 0.0 (Sólido) -> 0.50 (Predador Vidro) -> 1.0 (100% Invisível)
    uniform float refractStrength;
    uniform float rippleStrength;
    uniform float fresnelStrength;
    uniform float chromaStrength;

    void main(void) {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPos - vWorldPos);
        vec3 L = normalize(sunDir);

        // Iluminação base para transição suave 0.0 -> 0.50
        float ndl = max(dot(N, L), 0.0);
        float hemi = 0.5 + 0.5 * N.y;
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0) * 0.22;
        vec3 solidCol = baseColor * (0.45 + 0.22 * hemi + 0.62 * ndl) + vec3(spec);

        // Coordenada do pixel na foto do cenário atrás do personagem
        vec2 screenUV = (vClipPos.xy / max(0.0001, vClipPos.w)) * 0.5 + 0.5;

        // Curva em 2 fases fiel ao protótipo do usuário:
        // 0.0 -> 0.50: Sólido vira Vidro Refrativo Predador (pico em 0.50!)
        // 0.50 -> 1.0: Distorção diminui suavemente até ficar 100% invisível!
        float solidToGlass = smoothstep(0.0, 0.46, cloakProgress);
        float glassToGone  = 1.0 - smoothstep(0.56, 0.99, cloakProgress);
        float cloakEnvelope = solidToGlass * glassToGone;

        float nx = dot(N, camRight);
        float ny = dot(N, camUp);

        float w1 = sin(vWorldPos.y * 16.0 - timeSec * 4.5 + vWorldPos.x * 8.0);
        float w2 = cos(vWorldPos.x * 14.0 + vWorldPos.z * 14.0 + timeSec * 3.8);
        vec2 ripple = vec2(w1, w2) * 0.22 * rippleStrength;

        vec2 refractOffset = (vec2(nx, ny) + ripple) * (0.052 * refractStrength * cloakEnvelope);

        float ca = 0.24 * chromaStrength;
        vec2 uvR = clamp(screenUV + refractOffset * (1.0 + ca), vec2(0.003), vec2(0.997));
        vec2 uvG = clamp(screenUV + refractOffset,              vec2(0.003), vec2(0.997));
        vec2 uvB = clamp(screenUV + refractOffset * (1.0 - ca), vec2(0.003), vec2(0.997));

        vec3 refractedCol = vec3(
            texture2D(bgSampler, uvR).r,
            texture2D(bgSampler, uvG).g,
            texture2D(bgSampler, uvB).b
        );

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        float specGlass = pow(max(dot(N, H), 0.0), 48.0) * 0.45;
        vec3 glassHighlight = (vec3(0.72, 0.92, 1.0) * fresnel * 0.58 * fresnelStrength + vec3(specGlass * 0.55)) * cloakEnvelope;

        // Faixa de energia ciana varrendo o corpo de baixo para cima na transição (0.02 -> 0.48)
        float scanBand = 0.0;
        if (cloakProgress > 0.02 && cloakProgress < 0.48) {
            float scanY = playerY + mix(0.0, 1.85, cloakProgress * 2.08);
            scanBand = exp(-pow((vWorldPos.y - scanY) * 8.5, 2.0)) * 0.80;
        }

        vec3 glassCol = refractedCol + glassHighlight + vec3(0.25, 0.85, 1.0) * scanBand;
        vec3 finalRGB = mix(solidCol, glassCol, solidToGlass);
        gl_FragColor = vec4(finalRGB, 1.0);
    }
`;

export function criarControladorPredador(scene, malhasJogador, sombras) {
    const estado = {
        cameraPos: new BABYLON.Vector3(0, 2, -5),
        camRight: new BABYLON.Vector3(1, 0, 0),
        camUp: new BABYLON.Vector3(0, 1, 0),
        sunDir: new BABYLON.Vector3(0.45, 0.82, -0.35).normalize(),
        playerY: 0,
        timeSec: 0,
        cloakProgress: 0,   // 0 = Sólido | 0.50 = Pico Predador (self) | 1.0 = 100% Invisível (outros)
        targetProgress: 0,
        refractStrength: 1.35,
        rippleStrength: 0.70,
        fresnelStrength: 0.65,
        chromaStrength: 0.85,
    };

    const malhasValidas = (malhasJogador || []).filter(m => m && m.getTotalVertices && m.getTotalVertices() > 0);
    const setMalhasJogador = new Set(malhasJogador || []);

    // RTT leve de 256px (4x mais leve que 512px no celular e dá refração de vidro super suave!)
    const bgRTT = new BABYLON.RenderTargetTexture('predatorBgRTT', 256, scene, false);
    bgRTT.refreshRate = BABYLON.RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYFRAME;

    let rttAnexado = false;
    let sombraOculta = false;
    let usandoMaterialPredador = false;

    // Cria 1 ShaderMaterial dedicado por malha da Lia (preserva cor base e esqueleto; zero conflito com PBR!)
    const registrosMalhas = malhasValidas.map((mesh, idx) => {
        const matOrig = mesh.material;
        const numBones = mesh.skeleton ? mesh.skeleton.bones.length : 0;
        const numInfluencers = mesh.numBoneInfluencers || (numBones > 0 ? 4 : 0);
        const defines = [];
        if (numBones > 0 && numInfluencers > 0) {
            defines.push(`#define NUM_BONE_INFLUENCERS ${numInfluencers}`);
            defines.push(`#define BonesPerMesh ${numBones + 1}`);
        }

        const attrs = ['position', 'normal', 'uv'];
        if (numInfluencers > 0) {
            attrs.push('matricesIndices', 'matricesWeights');
            if (numInfluencers > 4) attrs.push('matricesIndicesExtra', 'matricesWeightsExtra');
        }

        const matPred = new BABYLON.ShaderMaterial(`matPredadorLia_${idx}`, scene, {
            vertex: 'hidefallPredator',
            fragment: 'hidefallPredator',
        }, {
            attributes: attrs,
            uniforms: [
                'world', 'viewProjection', 'mBones', 'baseColor', 'cameraPos',
                'camRight', 'camUp', 'sunDir', 'playerY', 'timeSec', 'cloakProgress',
                'refractStrength', 'rippleStrength', 'fresnelStrength', 'chromaStrength',
            ],
            samplers: ['bgSampler'],
            defines,
            needAlphaBlending: false,
        });

        const corBase = (matOrig && (matOrig.albedoColor || matOrig.diffuseColor))
            ? (matOrig.albedoColor || matOrig.diffuseColor).clone()
            : new BABYLON.Color3(0.45, 0.55, 0.65);

        matPred.setTexture('bgSampler', bgRTT);
        matPred.setColor3('baseColor', corBase);
        matPred.setVector3('sunDir', estado.sunDir);
        matPred.backFaceCulling = true; // Impede ver o interior da cabeça/pernas!

        if (numBones > 0 && numInfluencers > 0) {
            matPred.onBindObservable.add(boundMesh => {
                const eff = matPred.getEffect();
                const skel = (boundMesh && boundMesh.skeleton) || mesh.skeleton;
                if (eff && skel) {
                    const mats = skel.getTransformMatrices(boundMesh || mesh);
                    if (mats) eff.setMatrices('mBones', mats);
                }
            });
        }

        return { mesh, matOrig, matPred };
    });

    function atualizarListaFundoRTT() {
        // Inclui apenas o cenário principal visível (exclui a Lia, colisores e partículas minúsculas)
        bgRTT.renderList = scene.meshes.filter(m => {
            if (!m || setMalhasJogador.has(m)) return false;
            if (!m.isEnabled() || !m.isVisible) return false;
            const n = m.name || '';
            if (n.includes('_colisor') || n.startsWith('hfVfx') || n.includes('Halo') || n.includes('Feixe')) return false;
            return true;
        });
    }

    function sincronizarRTT(necessario) {
        if (necessario && !rttAnexado) {
            atualizarListaFundoRTT();
            scene.customRenderTargets.push(bgRTT);
            rttAnexado = true;
        } else if (!necessario && rttAnexado) {
            const idx = scene.customRenderTargets.indexOf(bgRTT);
            if (idx !== -1) scene.customRenderTargets.splice(idx, 1);
            bgRTT.renderList = [];
            rttAnexado = false;
        }
    }

    function aplicarTrocaMaterial(ativarPredador) {
        if (usandoMaterialPredador === ativarPredador) return;
        usandoMaterialPredador = ativarPredador;
        for (const reg of registrosMalhas) {
            if (ativarPredador) {
                // Atualiza a cor base caso o jogador tenha personalizado a roupa
                const c = reg.matOrig && (reg.matOrig.albedoColor || reg.matOrig.diffuseColor);
                if (c) reg.matPred.setColor3('baseColor', c);
                reg.mesh.material = reg.matPred;
            } else {
                reg.mesh.material = reg.matOrig;
            }
        }
    }

    /**
     * Para o próprio jogador: alvo 0.50 (pico do efeito Predador translúcido com refração de vidro) em 1,5s!
     * Para outros jogadores na rede (modo remoto): alvo 1.00 (100% invisível em 1,5s).
     */
    function definirAtivo(ligado, modoRemotoInvisivel = false) {
        estado.targetProgress = ligado ? (modoRemotoInvisivel ? 1.0 : 0.50) : 0.0;
        if (ligado) {
            sincronizarRTT(true);
            aplicarTrocaMaterial(true);
        }
    }

    let timerRefreshLista = 0;

    function atualizar(dt, playerPos) {
        estado.timeSec += dt;
        const ativoAgora = estado.cloakProgress > 0.002 || estado.targetProgress > 0.002;
        if (!ativoAgora) return 0;

        // Transição suave levando 1,5s exato
        const distanciaTotal = estado.targetProgress > 0.6 ? 1.0 : 0.50;
        const vel = distanciaTotal / 1.5;
        if (Math.abs(estado.cloakProgress - estado.targetProgress) > 0.002) {
            const dir = estado.targetProgress > estado.cloakProgress ? 1 : -1;
            estado.cloakProgress = Math.max(0, Math.min(1, estado.cloakProgress + dir * dt * vel));
        } else {
            estado.cloakProgress = estado.targetProgress;
        }

        // Oculta sombra do personagem quando entra em camuflagem (poeira/folhas continuam!)
        const esconderSombra = estado.cloakProgress > 0.22;
        if (sombras && esconderSombra !== sombraOculta) {
            sombraOculta = esconderSombra;
            if (esconderSombra) sombras.remover(malhasJogador);
            else sombras.registrar(malhasJogador, true);
        }

        if (estado.cloakProgress <= 0.002 && estado.targetProgress === 0) {
            sincronizarRTT(false);
            aplicarTrocaMaterial(false);
            return 0;
        }

        timerRefreshLista += dt;
        if (timerRefreshLista >= 0.8) {
            timerRefreshLista = 0;
            atualizarListaFundoRTT();
        }

        if (playerPos) estado.playerY = playerPos.y;
        const cam = scene.activeCamera;
        if (cam) {
            estado.cameraPos.copyFrom(cam.globalPosition || cam.position);
            cam.getDirectionToRef(BABYLON.Axis.X, estado.camRight);
            cam.getDirectionToRef(BABYLON.Axis.Y, estado.camUp);
        }

        for (const reg of registrosMalhas) {
            const m = reg.matPred;
            m.setVector3('cameraPos', estado.cameraPos);
            m.setVector3('camRight', estado.camRight);
            m.setVector3('camUp', estado.camUp);
            m.setFloat('playerY', estado.playerY);
            m.setFloat('timeSec', estado.timeSec);
            m.setFloat('cloakProgress', estado.cloakProgress);
            m.setFloat('refractStrength', estado.refractStrength);
            m.setFloat('rippleStrength', estado.rippleStrength);
            m.setFloat('fresnelStrength', estado.fresnelStrength);
            m.setFloat('chromaStrength', estado.chromaStrength);
        }

        return estado.cloakProgress;
    }

    return {
        definirAtivo,
        atualizar,
        get progress() { return estado.cloakProgress; },
    };
}
