/**
 * Módulo de Pós-Processamento UE5 Cine-Motion Blur, Multi-Filter, Refração Sonora e FXAA.
 * Extraído fielmente da Seção 4.1 de camera.html (100% paridade de shader e uniforms).
 */

export interface ContextoPosProcesso {
    BABYLON: any;
    engine: any;
    scene: any;
    camera: any;
    playerRoot: any;
    camConfig: any;
    clima: any;
    atmosfera: any;
    escuridao: any;
    onAlterarPreferencia?: () => void;
}

export interface ControladorPosProcesso {
    atualizar: () => void;
    getMotionBlurAtivo: () => boolean;
    setMotionBlurAtivo: (ativo: boolean) => void;
    dispose: () => void;
}

const FRAGMENT_SHADER_UE5_CINE = `
    precision highp float;
    varying vec2 vUV;
    uniform sampler2D textureSampler;
    uniform vec2 blurVector;
    uniform float defocusAmount;
    uniform float chromaStrength;
    uniform int filterMode;
    uniform float timeSec;
    uniform vec2 playerScreenPos;
    uniform vec2 soundScreenPos;
    uniform float soundPower;
    uniform float nightDesat;
    uniform float nightVignette;
    uniform float nightGrade;
    uniform float atmoStrength;
    uniform vec3 atmoShadowTint;
    uniform vec3 atmoHighlightTint;
    uniform float atmoSunVeil;
    uniform vec3 atmoVeilColor;
    uniform float superSpeedFactor;
    uniform vec3 hudVignetteColor;
    uniform float hudVignetteStrength;

    float randGrain(vec2 co) {
        return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec3 aplicarAtmosfera(vec3 col, vec2 uv) {
        if (atmoStrength > 0.001) {
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            vec3 tint = mix(atmoShadowTint, atmoHighlightTint, smoothstep(0.15, 0.85, luma));
            col = mix(col, col * tint, atmoStrength * 0.75);
            if (atmoSunVeil > 0.001) {
                float altMask = smoothstep(0.05, 0.92, uv.y);
                col = mix(col, col + atmoVeilColor * 0.42, atmoSunVeil * altMask);
            }
        }
        return col;
    }

    vec3 aplicarClimaNoturno(vec3 col, vec2 uv) {
        if (nightDesat > 0.001) {
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            col = mix(col, vec3(luma), nightDesat);
        }
        if (nightGrade > 0.001) {
            col = pow(max(col, vec3(0.0)), vec3(1.0 + nightGrade * 0.24));
            col *= mix(vec3(1.0), vec3(0.84, 0.90, 1.06), nightGrade * 0.7);
        }
        if (nightVignette > 0.001) {
            vec2 c = (uv - vec2(0.5)) * vec2(1.15, 1.0);
            float d = length(c);
            float vig = 1.0 - smoothstep(0.22, 0.88, d) * nightVignette;
            col *= max(0.18, vig);
        }
        // Brilho vermelho (sendo visto), verde (regenerando) e escuro (limbo) direto no shader WebGL:
        // ZERO camada HTML fullscreen por cima do canvas e ZERO queda de FPS no celular!
        if (hudVignetteStrength > 0.001) {
            float hd = length((uv - vec2(0.5)) * vec2(2.0, 2.0));
            float hVig = smoothstep(0.56, 1.38, hd) * hudVignetteStrength;
            col = mix(col, hudVignetteColor, clamp(hVig, 0.0, 0.82));
        }
        return col;
    }

    void main(void) {
        vec2 baseUV = vUV;

        float acousticHighlight = 0.0;
        if (soundPower > 0.01 && soundScreenPos.x > -0.3 && soundScreenPos.x < 1.3) {
            vec2 sDiff = baseUV - soundScreenPos;
            sDiff.x *= 1.45;
            float sDist = length(sDiff);
            float maxRadius = 0.34;
            if (sDist < maxRadius) {
                float falloff = smoothstep(maxRadius, 0.02, sDist);
                float wave = sin(sDist * 58.0 - timeSec * 14.0);
                vec2 dirToSound = normalize(sDiff + vec2(0.0001));
                baseUV += dirToSound * (wave * 0.0065 * falloff * soundPower);
                acousticHighlight = max(0.0, wave) * falloff * soundPower;
            }
        }

        vec2 diff = baseUV - playerScreenPos;
        diff.x *= 1.35;
        float distFromPlayer = length(diff);
        float backgroundMask = smoothstep(0.12, 0.40, distFromPlayer);

        vec2 velocity = blurVector * backgroundMask * (0.75 + distFromPlayer * 0.95);

        if (filterMode == 2 && chromaStrength > 0.01) {
            vec2 radialDir = normalize(baseUV - playerScreenPos + vec2(0.0001));
            velocity += radialDir * (defocusAmount * 0.028 * chromaStrength * backgroundMask);
        }
        if (superSpeedFactor > 0.01) {
            vec2 radialFlash = normalize(baseUV - playerScreenPos + vec2(0.0001));
            velocity += radialFlash * (superSpeedFactor * 0.058 * backgroundMask);
        }

        float speedMag = length(velocity);

        if (speedMag < 0.0006 && defocusAmount < 0.012 && filterMode < 3 && superSpeedFactor < 0.01) {
            vec4 cleanCol = texture2D(textureSampler, clamp(baseUV, vec2(0.002), vec2(0.998)));
            cleanCol.rgb += vec3(0.08, 0.22, 0.32) * acousticHighlight * 0.35;
            cleanCol.rgb = aplicarAtmosfera(cleanCol.rgb, baseUV);
            cleanCol.rgb = aplicarClimaNoturno(cleanCol.rgb, baseUV);
            gl_FragColor = cleanCol;
            return;
        }

        vec4 accumColor = vec4(0.0);
        float totalWeight = 0.0;

        vec2 perp = (filterMode == 3)
            ? vec2(0.018 * chromaStrength * (0.3 + defocusAmount), 0.0) * backgroundMask
            : vec2(-velocity.y, velocity.x) * (0.22 * defocusAmount);

        for (int i = -4; i <= 4; i++) {
            float t = float(i) / 4.0;
            float weight = 1.0 - abs(t) * 0.42;
            vec2 sampleOffset = velocity * t + perp * sin(t * 3.14159);
            vec2 sampleUV = clamp(baseUV + sampleOffset, vec2(0.002), vec2(0.998));
            accumColor += texture2D(textureSampler, sampleUV) * weight;
            totalWeight += weight;
        }

        vec4 finalColor = accumColor / totalWeight;
        finalColor.rgb += vec3(0.08, 0.22, 0.32) * acousticHighlight * 0.35;
        if (superSpeedFactor > 0.01) {
            float edgeFlash = smoothstep(0.24, 0.90, distFromPlayer) * superSpeedFactor;
            vec2 flashShift = normalize(baseUV - playerScreenPos + vec2(0.0001)) * (0.0085 * edgeFlash);
            finalColor.b = texture2D(textureSampler, clamp(baseUV + flashShift, vec2(0.002), vec2(0.998))).b;
            finalColor.r = texture2D(textureSampler, clamp(baseUV - flashShift * 0.65, vec2(0.002), vec2(0.998))).r;
            finalColor.rgb += vec3(0.05, 0.42, 0.68) * edgeFlash * 0.34;
        }

        if (filterMode == 1 && chromaStrength > 0.01) {
            float chromaShift = (speedMag + defocusAmount * 0.025) * backgroundMask * chromaStrength;
            if (chromaShift > 0.0002) {
                vec2 chromaOffset = velocity * (0.85 * chromaStrength) + vec2(0.0035 * chromaStrength * defocusAmount, 0.0);
                finalColor.r = texture2D(textureSampler, clamp(baseUV + chromaOffset, vec2(0.002), vec2(0.998))).r;
                finalColor.b = texture2D(textureSampler, clamp(baseUV - chromaOffset, vec2(0.002), vec2(0.998))).b;
            }
        } else if (filterMode == 2 && chromaStrength > 0.01) {
            float edgeDarken = smoothstep(0.35, 0.95, distFromPlayer) * defocusAmount * 0.35 * chromaStrength;
            finalColor.rgb *= (1.0 - edgeDarken);
        } else if (filterMode == 3 && chromaStrength > 0.01) {
            float edgeFactor = smoothstep(0.20, 0.85, distFromPlayer) * chromaStrength;
            vec2 anamorphicShift = vec2(0.006 * edgeFactor * (0.4 + defocusAmount), 0.0);
            float blueFlare = texture2D(textureSampler, clamp(baseUV + anamorphicShift, vec2(0.002), vec2(0.998))).b;
            finalColor.b = mix(finalColor.b, max(finalColor.b, blueFlare * 1.12), 0.45 * min(1.0, chromaStrength));
            finalColor.rgb = pow(finalColor.rgb, vec3(1.0 + 0.08 * min(1.2, chromaStrength)));
        } else if (filterMode == 4 && chromaStrength > 0.01) {
            float grain = (randGrain(baseUV * (timeSec + 1.0)) - 0.5) * 0.09 * chromaStrength;
            float vig = smoothstep(0.92, 0.28, distFromPlayer * (0.45 * min(1.3, chromaStrength)));
            finalColor.rgb = (finalColor.rgb + vec3(grain)) * mix(1.0, vig, 0.55);
            finalColor.r *= (1.0 + 0.04 * chromaStrength);
        }

        finalColor.rgb = aplicarAtmosfera(finalColor.rgb, baseUV);
        finalColor.rgb = aplicarClimaNoturno(finalColor.rgb, baseUV);
        gl_FragColor = finalColor;
    }
`;

export function criarPosProcessoUE5(ctx: ContextoPosProcesso): ControladorPosProcesso {
    const { BABYLON, engine, scene, camera, playerRoot, camConfig, clima, atmosfera, escuridao } = ctx;

    BABYLON.Effect.ShadersStore['ue5CineBlurFragmentShader'] = FRAGMENT_SHADER_UE5_CINE;

    let motionBlurAtivo = true;
    const toggleMotionBlurBtn = document.getElementById('toggleMotionBlurBtn');

    function sincronizarBtnBlur() {
        if (!toggleMotionBlurBtn) return;
        toggleMotionBlurBtn.setAttribute('aria-pressed', String(motionBlurAtivo));
        toggleMotionBlurBtn.textContent = motionBlurAtivo ? 'Blur: ligado' : 'Blur: desligado';
    }

    const aoClicarBlur = () => {
        motionBlurAtivo = !motionBlurAtivo;
        sincronizarBtnBlur();
        ctx.onAlterarPreferencia?.();
    };
    toggleMotionBlurBtn?.addEventListener('click', aoClicarBlur);
    sincronizarBtnBlur();

    const ue5PostProcess = new BABYLON.PostProcess(
        'ue5CineBlur',
        'ue5CineBlur',
        [
            'blurVector',
            'defocusAmount',
            'chromaStrength',
            'filterMode',
            'timeSec',
            'playerScreenPos',
            'soundScreenPos',
            'soundPower',
            'nightDesat',
            'nightVignette',
            'nightGrade',
            'atmoStrength',
            'atmoShadowTint',
            'atmoHighlightTint',
            'atmoSunVeil',
            'atmoVeilColor',
            'superSpeedFactor',
            'hudVignetteColor',
            'hudVignetteStrength',
        ],
        null,
        1.0,
        camera,
        BABYLON.Texture.BILINEAR_SAMPLINGMODE,
        engine,
        false
    );

    const fxaa = new BABYLON.FxaaPostProcess('Suavização FXAA', 1, camera);
    let cineAtivo = true;
    const centerTmp = new BABYLON.Vector3();
    const identityMat = BABYLON.Matrix.Identity();

    function atualizar() {
        const ehNoite = clima.modo === 'noite';
        const gradeClima = clima.obterPosProcesso();
        const gradeAtmo = atmosfera.obterPosProcesso(ehNoite);
        const vinhetaTotal = Math.min(0.85, gradeClima.vinheta + escuridao.obterVinhetaBeco(ehNoite));
        const precisaDeCine =
            motionBlurAtivo ||
            camConfig.filterMode >= 3 ||
            camConfig.soundDistortPower > 0.001 ||
            (camConfig.superSpeedFactor || 0) > 0.005 ||
            (camConfig.hudVignetteStrength || 0) > 0.005 ||
            gradeClima.desat > 0.001 ||
            vinhetaTotal > 0.001 ||
            gradeAtmo.forca > 0.001;
        if (cineAtivo === precisaDeCine) return;
        if (precisaDeCine) camera.attachPostProcess(ue5PostProcess, 0);
        else camera.detachPostProcess(ue5PostProcess);
        cineAtivo = precisaDeCine;
    }

    ue5PostProcess.onApply = (effect: any) => {
        const ehNoite = clima.modo === 'noite';
        const gradeClima = clima.obterPosProcesso();
        const gradeAtmo = atmosfera.obterPosProcesso(ehNoite);
        const vinhetaTotal = Math.min(0.85, gradeClima.vinheta + escuridao.obterVinhetaBeco(ehNoite));
        effect.setFloat2(
            'blurVector',
            motionBlurAtivo ? camConfig.currentBlurVelX : 0,
            motionBlurAtivo ? camConfig.currentBlurVelY : 0
        );
        effect.setFloat('defocusAmount', motionBlurAtivo ? camConfig.whipPanFocusLoss : 0);
        effect.setFloat('chromaStrength', camConfig.chromaStrengthMultiplier);
        effect.setInt('filterMode', camConfig.filterMode);
        effect.setFloat('timeSec', (performance.now() * 0.001) % 100.0);
        const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
        centerTmp.set(playerRoot.position.x, playerRoot.position.y + 0.92, playerRoot.position.z);
        const projected = BABYLON.Vector3.Project(
            centerTmp,
            identityMat,
            scene.getTransformMatrix(),
            viewport
        );
        effect.setFloat2('playerScreenPos', projected.x / viewport.width, 1 - projected.y / viewport.height);
        effect.setFloat2('soundScreenPos', camConfig.soundScreenUV.x, camConfig.soundScreenUV.y);
        effect.setFloat('soundPower', camConfig.soundDistortPower);
        effect.setFloat('nightDesat', gradeClima.desat);
        effect.setFloat('nightVignette', vinhetaTotal);
        effect.setFloat('nightGrade', gradeClima.tomNoturno);
        effect.setFloat('atmoStrength', gradeAtmo.forca);
        effect.setFloat3('atmoShadowTint', gradeAtmo.sombraCor[0], gradeAtmo.sombraCor[1], gradeAtmo.sombraCor[2]);
        effect.setFloat3('atmoHighlightTint', gradeAtmo.luzCor[0], gradeAtmo.luzCor[1], gradeAtmo.luzCor[2]);
        effect.setFloat('atmoSunVeil', gradeAtmo.veuSolar);
        effect.setFloat3('atmoVeilColor', gradeAtmo.corVeu[0], gradeAtmo.corVeu[1], gradeAtmo.corVeu[2]);
        effect.setFloat('superSpeedFactor', camConfig.superSpeedFactor || 0);
        const hCol = camConfig.hudVignetteColor || [0.94, 0.27, 0.27];
        effect.setFloat3('hudVignetteColor', hCol[0], hCol[1], hCol[2]);
        effect.setFloat('hudVignetteStrength', camConfig.hudVignetteStrength || 0);
    };

    return {
        atualizar,
        getMotionBlurAtivo: () => motionBlurAtivo,
        setMotionBlurAtivo: (ativo: boolean) => {
            motionBlurAtivo = Boolean(ativo);
            sincronizarBtnBlur();
        },
        dispose: () => {
            toggleMotionBlurBtn?.removeEventListener('click', aoClicarBlur);
            try {
                ue5PostProcess.dispose(camera);
                fxaa.dispose(camera);
            } catch {
                // ignora se cena já foi descartada
            }
        },
    };
}
