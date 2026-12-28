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
// 2. PLUGIN GLSL: CAMUFLAGEM ÓPTICA PREDADOR (REFRAÇÃO REAL + PRISMA + SCANBAND)
// ============================================================================
class PredatorCloakPlugin extends MaterialPluginBase {
    constructor(material, estadoCompartilhado, getBgTexture) {
        super(material, 'PredatorCloakPlugin', 230, { PREDATOR_CLOAK: false });
        this._estado = estadoCompartilhado;
        this._getBgTexture = getBgTexture;
        this._habilitado = false;
    }

    set ativo(valor) {
        const novo = Boolean(valor);
        if (this._habilitado === novo) return;
        this._habilitado = novo;
        this._enable(novo);
        this.markAllDefinesAsDirty();
    }

    prepareDefines(defines) {
        defines.PREDATOR_CLOAK = this._habilitado;
    }

    getClassName() {
        return 'PredatorCloakPlugin';
    }

    getSamplers(samplers) {
        samplers.push('uPredBgSampler');
    }

    getUniforms() {
        return {
            ubo: [
                { name: 'uPredCameraPos', size: 3, type: 'vec3' },
                { name: 'uPredCamRight', size: 3, type: 'vec3' },
                { name: 'uPredCamUp', size: 3, type: 'vec3' },
                { name: 'uPredPlayerY', size: 1, type: 'float' },
                { name: 'uPredTime', size: 1, type: 'float' },
                { name: 'uPredProgress', size: 1, type: 'float' },
                { name: 'uPredRefract', size: 1, type: 'float' },
                { name: 'uPredRipple', size: 1, type: 'float' },
                { name: 'uPredFresnel', size: 1, type: 'float' },
                { name: 'uPredChroma', size: 1, type: 'float' },
            ],
            fragment: `
                #ifdef PREDATOR_CLOAK
                    uniform sampler2D uPredBgSampler;
                    uniform vec3 uPredCameraPos;
                    uniform vec3 uPredCamRight;
                    uniform vec3 uPredCamUp;
                    uniform float uPredPlayerY;
                    uniform float uPredTime;
                    uniform float uPredProgress;
                    uniform float uPredRefract;
                    uniform float uPredRipple;
                    uniform float uPredFresnel;
                    uniform float uPredChroma;
                #endif
            `,
        };
    }

    bindForSubMesh(uniformBuffer, _scene, _engine, subMesh) {
        if (!this._habilitado) return;
        const e = this._estado;
        uniformBuffer.updateVector3('uPredCameraPos', e.cameraPos);
        uniformBuffer.updateVector3('uPredCamRight', e.camRight);
        uniformBuffer.updateVector3('uPredCamUp', e.camUp);
        uniformBuffer.updateFloat('uPredPlayerY', e.playerY);
        uniformBuffer.updateFloat('uPredTime', e.timeSec);
        uniformBuffer.updateFloat('uPredProgress', e.cloakProgress);
        uniformBuffer.updateFloat('uPredRefract', e.refractStrength);
        uniformBuffer.updateFloat('uPredRipple', e.rippleStrength);
        uniformBuffer.updateFloat('uPredFresnel', e.fresnelStrength);
        uniformBuffer.updateFloat('uPredChroma', e.chromaStrength);

        const tex = this._getBgTexture();
        if (tex && subMesh.effect) {
            subMesh.effect.setTexture('uPredBgSampler', tex);
        }
    }

    getCustomCode(shaderType) {
        if (shaderType === 'vertex') {
            return {
                CUSTOM_VERTEX_DEFINITIONS: `
                    #ifdef PREDATOR_CLOAK
                        varying vec4 vPredClipPos;
                    #endif
                `,
                CUSTOM_VERTEX_MAIN_END: `
                    #ifdef PREDATOR_CLOAK
                        vPredClipPos = gl_Position;
                    #endif
                `,
            };
        }
        if (shaderType === 'fragment') {
            return {
                CUSTOM_FRAGMENT_DEFINITIONS: `
                    #ifdef PREDATOR_CLOAK
                        varying vec4 vPredClipPos;
                    #endif
                `,
                CUSTOM_FRAGMENT_MAIN_END: `
                    #ifdef PREDATOR_CLOAK
                        if (uPredProgress > 0.005) {
                            vec3 predN = normalize(vNormalW);
                            vec3 predV = normalize(uPredCameraPos - vPositionW);
                            vec2 predScreenUV = (vPredClipPos.xy / max(0.0001, vPredClipPos.w)) * 0.5 + 0.5;

                            // Curva em 2 fases fiel ao protótipo Predador:
                            // 0.0 -> 0.50: Sólido vira Vidro Refrativo Predador (pico em 0.50 para a visão do próprio jogador!)
                            // 0.50 -> 1.0: Para outros jogadores, distorção reduz até 100% invisível!
                            float solidToGlass = smoothstep(0.0, 0.46, uPredProgress);
                            float glassToGone  = 1.0 - smoothstep(0.56, 0.99, uPredProgress);
                            float cloakEnvelope = solidToGlass * glassToGone;

                            // Normal projetada nos eixos da câmera (lente 3D no formato do corpo)
                            float predNx = dot(predN, uPredCamRight);
                            float predNy = dot(predN, uPredCamUp);

                            // Ondulação orgânica tipo vidro / onda de calor
                            float predW1 = sin(vPositionW.y * 16.0 - uPredTime * 4.5 + vPositionW.x * 8.0);
                            float predW2 = cos(vPositionW.x * 14.0 + vPositionW.z * 14.0 + uPredTime * 3.8);
                            vec2 predRipple = vec2(predW1, predW2) * 0.22 * uPredRipple;

                            vec2 refractOffset = (vec2(predNx, predNy) + predRipple) * (0.052 * uPredRefract * cloakEnvelope);

                            // Separação RGB (efeito prisma nas bordas do vidro!)
                            float predCa = 0.24 * uPredChroma;
                            vec2 uvR = clamp(predScreenUV + refractOffset * (1.0 + predCa), vec2(0.003), vec2(0.997));
                            vec2 uvG = clamp(predScreenUV + refractOffset,                 vec2(0.003), vec2(0.997));
                            vec2 uvB = clamp(predScreenUV + refractOffset * (1.0 - predCa), vec2(0.003), vec2(0.997));

                            vec3 refractedCol = vec3(
                                texture2D(uPredBgSampler, uvR).r,
                                texture2D(uPredBgSampler, uvG).g,
                                texture2D(uPredBgSampler, uvB).b
                            );

                            // Contorno Fresnel + reflexo especular de vidro
                            float predFresnel = pow(1.0 - max(dot(predN, predV), 0.0), 2.8);
                            vec3 predHighlight = vec3(0.72, 0.92, 1.0) * predFresnel * 0.65 * uPredFresnel * cloakEnvelope;

                            // Faixa de energia ciana varrendo o corpo de baixo para cima durante a ativação (0.02 -> 0.48)
                            float predScan = 0.0;
                            if (uPredProgress > 0.02 && uPredProgress < 0.48) {
                                float scanY = uPredPlayerY + mix(0.0, 1.85, uPredProgress * 2.08);
                                predScan = exp(-pow((vPositionW.y - scanY) * 8.5, 2.0)) * 0.85;
                            }

                            vec3 glassCol = refractedCol + predHighlight + vec3(0.25, 0.85, 1.0) * predScan;
                            gl_FragColor.rgb = mix(gl_FragColor.rgb, glassCol, solidToGlass);
                            gl_FragColor.a = 1.0;
                        }
                    #endif
                `,
            };
        }
        return null;
    }
}

export function criarControladorPredador(scene, malhasJogador, sombras) {
    const estado = {
        cameraPos: new BABYLON.Vector3(0, 2, -5),
        camRight: new BABYLON.Vector3(1, 0, 0),
        camUp: new BABYLON.Vector3(0, 1, 0),
        playerY: 0,
        timeSec: 0,
        cloakProgress: 0,   // 0 = Sólido | 0.50 = Pico Predador (self) | 1.0 = 100% Invisível (outros)
        targetProgress: 0,
        refractStrength: 1.35,
        rippleStrength: 0.70,
        fresnelStrength: 0.75,
        chromaStrength: 0.85,
    };

    const setMalhasJogador = new Set((malhasJogador || []).filter(Boolean));
    const plugins = [];
    const materiaisUnicos = new Set();

    // RenderTargetTexture de 512px: só liga durante a invisibilidade (0% custo quando desligado!)
    const bgRTT = new BABYLON.RenderTargetTexture('predatorBgRTT', 512, scene, false);
    bgRTT.refreshRate = BABYLON.RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYFRAME;
    bgRTT.ignoreCameraViewport = false;
    let rttAnexado = false;
    let sombraOculta = false;
    let pluginsAtivos = false;

    for (const m of setMalhasJogador) {
        if (!m.material || materiaisUnicos.has(m.material)) continue;
        materiaisUnicos.add(m.material);
        if (typeof m.material.pluginManager !== 'undefined') {
            plugins.push(new PredatorCloakPlugin(m.material, estado, () => bgRTT));
        }
    }

    function atualizarListaFundoRTT() {
        bgRTT.renderList = scene.meshes.filter(m => {
            if (!m || setMalhasJogador.has(m)) return false;
            if (!m.isEnabled() || !m.isVisible) return false;
            if (m.name && m.name.includes('_colisor')) return false;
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

    function definirPluginsAtivos(ativo) {
        if (pluginsAtivos === ativo) return;
        pluginsAtivos = ativo;
        for (const p of plugins) p.ativo = ativo;
    }

    /**
     * Para o próprio jogador: alvo 0.50 (pico do efeito Predador translúcido com refração de vidro) em 1,5s!
     * Para outros jogadores na rede (modo remoto): alvo 1.00 (100% invisível em 1,5s).
     */
    function definirAtivo(ligado, modoRemotoInvisivel = false) {
        estado.targetProgress = ligado ? (modoRemotoInvisivel ? 1.0 : 0.50) : 0.0;
        if (ligado) {
            sincronizarRTT(true);
            definirPluginsAtivos(true);
        }
    }

    let timerRefreshLista = 0;

    function atualizar(dt, playerPos) {
        estado.timeSec += dt;
        const ativoAgora = estado.cloakProgress > 0.002 || estado.targetProgress > 0.002;
        if (!ativoAgora) return 0;

        // Transição suave levando 1,5 segundo exato (0 -> 0.50 para self em ~1.5s, ou 0 -> 1.0 para remoto em 1.5s)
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
            definirPluginsAtivos(false);
            return 0;
        }

        // Atualiza lista do RTT a cada 0.6s para incluir bots/objetos que entraram em cena
        timerRefreshLista += dt;
        if (timerRefreshLista >= 0.6) {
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
        return estado.cloakProgress;
    }

    return {
        definirAtivo,
        atualizar,
        get progress() { return estado.cloakProgress; },
    };
}
