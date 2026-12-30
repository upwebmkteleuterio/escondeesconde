/**
 * Motor Modular VFX de Absorção de Poderes (Babylon.js) — HIDEFALL.
 *
 * Refinado a partir do teste no Playground:
 * 1. Anel de Choque + Fumaça Radial no Chão (`hfAbsorbGround` GLSL) onde o Card foi coletado.
 * 2. Vórtice Espiral Ascendente (`hfAbsorbVortex` GLSL) — o giro luminoso em volta do personagem.
 * 3. Partículas / Bolinhas Mágicas que SE SOLTAM no lugar do Card:
 *    - Estouram e flutuam brevemente na posição onde o Card estava;
 *    - Em seguida voam em curva perseguindo o jogador em movimento (mesmo correndo para longe!)
 *      até mergulharem e serem absorvidas no centro do peito (`y + 1.05`).
 *    - Halo 100% circular suave em `ALPHA_ADD` com `emissiveTexture` (ZERO quadrado, ZERO borda).
 * 4. Luz dinâmica momentânea no asfalto acompanhando a absorção (SEM cápsula de remédio no corpo!).
 */

export type PoderVfxId = 'adrenalina' | 'invisibilidade' | 'raio_x' | 'clones' | 'supervelocidade';

export interface PowerAbsorptionVfxInstancia {
    disparar: (origem: { x: number; y: number; z: number }, poderId?: string) => void;
    atualizar: (dt: number, nowSec: number, velocidadeNorm: number) => void;
    destruir: () => void;
}

interface PaletaPoder {
    core: [number, number, number];
    mid: [number, number, number];
    edge: [number, number, number];
    smoke: [number, number, number];
}

const PALETAS_PODER: Record<PoderVfxId, PaletaPoder> = {
    adrenalina: {
        core: [1.0, 0.98, 0.82],
        mid: [1.0, 0.72, 0.12],
        edge: [0.92, 0.3, 0.04],
        smoke: [0.98, 0.82, 0.48],
    },
    invisibilidade: {
        core: [0.92, 1.0, 1.0],
        mid: [0.14, 0.86, 1.0],
        edge: [0.08, 0.32, 0.88],
        smoke: [0.58, 0.92, 1.0],
    },
    raio_x: {
        core: [0.96, 0.92, 1.0],
        mid: [0.66, 0.38, 1.0],
        edge: [0.34, 0.12, 0.85],
        smoke: [0.76, 0.62, 1.0],
    },
    clones: {
        core: [0.92, 1.0, 0.94],
        mid: [0.16, 0.9, 0.52],
        edge: [0.04, 0.48, 0.32],
        smoke: [0.54, 0.96, 0.74],
    },
    supervelocidade: {
        core: [0.94, 0.98, 1.0],
        mid: [0.08, 0.78, 0.96],
        edge: [0.22, 0.18, 0.86],
        smoke: [0.56, 0.88, 1.0],
    },
};

function registrarShadersAbsorcao(BABYLON: any): void {
    if (!BABYLON.Effect.ShadersStore['hfAbsorbGroundVertexShader']) {
        BABYLON.Effect.ShadersStore['hfAbsorbGroundVertexShader'] = `
            precision highp float;
            attribute vec3 position;
            attribute vec2 uv;
            uniform mat4 worldViewProjection;
            varying vec2 vUV;
            void main(void) {
                vUV = uv;
                gl_Position = worldViewProjection * vec4(position, 1.0);
            }
        `;
        BABYLON.Effect.ShadersStore['hfAbsorbGroundFragmentShader'] = `
            precision highp float;
            varying vec2 vUV;
            uniform vec3 coreColor;
            uniform vec3 midColor;
            uniform vec3 smokeColor;
            uniform float progress;
            uniform float timeSec;

            float radialSmokeNoise(float ang, float r, float t) {
                float w1 = sin(ang * 5.0 + t * 2.2 + r * 6.0) * 0.5 + 0.5;
                float w2 = cos(ang * 9.0 - t * 3.1 + r * 9.0) * 0.5 + 0.5;
                float w3 = sin(ang * 14.0 + r * 14.0 - t * 4.0) * 0.5 + 0.5;
                return w1 * 0.50 + w2 * 0.32 + w3 * 0.18;
            }

            void main(void) {
                vec2 p = (vUV - vec2(0.5)) * 2.0;
                float r = length(p);
                if (r > 1.0) discard;
                float ang = atan(p.y, p.x);

                float ease = 1.0 - pow(1.0 - progress, 2.6);
                float smokeN = radialSmokeNoise(ang, r, timeSec);

                float smokeRadius = 0.16 + ease * 0.78 + (smokeN - 0.5) * 0.12;
                float smokeBand = smoothstep(smokeRadius - 0.36, smokeRadius - 0.06, r)
                                * (1.0 - smoothstep(smokeRadius - 0.04, smokeRadius + 0.14, r));
                float smokeAlpha = smokeBand * (0.55 + 0.45 * smokeN) * (1.0 - smoothstep(0.28, 1.0, progress)) * 0.72;

                float ringPos = 0.12 + ease * 0.80;
                float ringWidth = mix(0.14, 0.035, progress);
                float sharpRing = 1.0 - smoothstep(0.0, ringWidth, abs(r - ringPos));
                float ringFade = 1.0 - smoothstep(0.35, 0.92, progress);
                float ringAlpha = sharpRing * (0.75 + 0.25 * smokeN) * ringFade;

                float innerPos = 0.08 + ease * 0.46;
                float innerRing = (1.0 - smoothstep(0.0, 0.055, abs(r - innerPos)))
                                * step(0.35, sin(ang * 12.0 - timeSec * 5.0) * 0.5 + 0.5);
                float innerAlpha = innerRing * (1.0 - smoothstep(0.20, 0.78, progress)) * 0.65;

                float centerBurst = exp(-r * 6.5) * (1.0 - smoothstep(0.0, 0.30, progress));

                vec3 col = smokeColor * smokeAlpha * 0.95
                         + mix(midColor * 1.4, coreColor * 2.0, sharpRing) * ringAlpha
                         + midColor * 1.35 * innerAlpha
                         + coreColor * 2.0 * centerBurst;

                float totalAlpha = clamp(smokeAlpha + ringAlpha + innerAlpha + centerBurst, 0.0, 1.0);
                if (totalAlpha < 0.015) discard;
                gl_FragColor = vec4(col, totalAlpha);
            }
        `;
    }

    if (!BABYLON.Effect.ShadersStore['hfAbsorbVortexVertexShader']) {
        BABYLON.Effect.ShadersStore['hfAbsorbVortexVertexShader'] = `
            precision highp float;
            attribute vec3 position;
            attribute vec2 uv;
            uniform mat4 worldViewProjection;
            varying vec2 vUV;
            void main(void) {
                vUV = uv;
                gl_Position = worldViewProjection * vec4(position, 1.0);
            }
        `;
        BABYLON.Effect.ShadersStore['hfAbsorbVortexFragmentShader'] = `
            precision highp float;
            varying vec2 vUV;
            uniform vec3 coreColor;
            uniform vec3 midColor;
            uniform vec3 edgeColor;
            uniform float progress;
            uniform float timeSec;

            void main(void) {
                float spiral1 = sin((vUV.x * 6.28318 * 3.0) + vUV.y * 10.5 - timeSec * 12.0) * 0.5 + 0.5;
                float spiral2 = cos((vUV.x * 6.28318 * 5.0) + vUV.y * 14.0 - timeSec * 16.5) * 0.5 + 0.5;
                float ribbons = pow(spiral1, 2.2) * 0.72 + pow(spiral2, 3.0) * 0.55;

                float headCut = smoothstep(progress * 1.35 + 0.15, progress * 1.35 - 0.10, vUV.y);
                float tailCut = smoothstep(0.0, 0.18, vUV.y) * (1.0 - smoothstep(0.70, 1.0, vUV.y));
                float fadeOut = 1.0 - smoothstep(0.52, 1.0, progress);

                float dissolve = smoothstep(progress * 0.75, progress * 0.75 + 0.25, ribbons);
                float alpha = ribbons * headCut * tailCut * fadeOut * dissolve;
                if (alpha < 0.02) discard;

                vec3 col = mix(edgeColor * 1.2, midColor * 1.5, ribbons);
                col = mix(col, coreColor * 2.0, smoothstep(0.68, 0.98, ribbons));

                gl_FragColor = vec4(col, clamp(alpha * 1.15, 0.0, 0.92));
            }
        `;
    }
}

export function criarPowerAbsorptionVfx(
    BABYLON: any,
    scene: any,
    targetRootNode: any
): PowerAbsorptionVfxInstancia {
    registrarShadersAbsorcao(BABYLON);

    // Textura radial 100% circular com borda preta/transparente (em ALPHA_ADD preto = 100% invisível, zero quadrado!)
    const glowDotTex = new BABYLON.DynamicTexture('hfAbsorbGlowDotTex', { width: 64, height: 64 }, scene, true);
    glowDotTex.hasAlpha = true;
    {
        const ctx = glowDotTex.getContext();
        ctx.clearRect(0, 0, 64, 64);
        const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
        g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
        g.addColorStop(0.32, 'rgba(255,255,255,0.72)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
        g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(32, 32, 30, 0, Math.PI * 2);
        ctx.fill();
        glowDotTex.update();
    }

    const groundWaves: Array<{ mesh: any; mat: any; age: number; duration: number }> = [];
    const vortexes: Array<{ mesh: any; mat: any; heightOff: number; rotSpd: number; age: number; duration: number }> = [];

    // Bolinhas luminosas que se soltam na posição do Card, flutuam brevemente e depois voam
    // perseguindo o centro do corpo do jogador até serem absorvidas!
    const cardMotes: Array<{
        mesh: any;
        mat: any;
        haloMat: any;
        isMatOwner: boolean;
        cardOrigin: any;
        floatOffset: any;
        curveOffset: any;
        hoverDuration: number;
        flyDuration: number;
        age: number;
        bobPhase: number;
    }> = [];

    let buffTimeLeft = 0;

    // Luz dinâmica momentânea que ilumina o chão sob o personagem durante a absorção
    const absorbLight = new BABYLON.PointLight('hfAbsorbDynLight', new BABYLON.Vector3(0, 1.3, 0), scene);
    absorbLight.range = 9.5;
    absorbLight.intensity = 0;

    // Micro-faíscas sutis que acompanham o momento da absorção
    const trailPs = new BABYLON.ParticleSystem('hfAbsorbTrailPs', 90, scene);
    trailPs.particleTexture = glowDotTex;
    trailPs.emitter = targetRootNode;
    trailPs.minEmitBox = new BABYLON.Vector3(-0.3, 0.5, -0.3);
    trailPs.maxEmitBox = new BABYLON.Vector3(0.3, 1.35, 0.3);
    trailPs.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    trailPs.minSize = 0.05;
    trailPs.maxSize = 0.14;
    trailPs.minLifeTime = 0.28;
    trailPs.maxLifeTime = 0.65;
    trailPs.direction1 = new BABYLON.Vector3(-0.25, 0.25, -0.25);
    trailPs.direction2 = new BABYLON.Vector3(0.25, 0.85, 0.25);
    trailPs.minEmitPower = 0.2;
    trailPs.maxEmitPower = 0.65;
    trailPs.emitRate = 0;
    trailPs.start();

    const chestTmp = new BABYLON.Vector3();
    const p0Tmp = new BABYLON.Vector3();
    const p1Tmp = new BABYLON.Vector3();

    function disparar(origem: { x: number; y: number; z: number }, poderId?: string): void {
        const chave = (poderId && poderId in PALETAS_PODER ? poderId : 'adrenalina') as PoderVfxId;
        const pal = PALETAS_PODER[chave];
        const cCore = new BABYLON.Color3(...pal.core);
        const cMid = new BABYLON.Color3(...pal.mid);
        const cEdge = new BABYLON.Color3(...pal.edge);
        const cSmoke = new BABYLON.Color3(...pal.smoke);
        const uid = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;

        buffTimeLeft = 1.65;

        // ---- 1. ANEL DE CHOQUE + FUMAÇA RADIAL NO CHÃO DO CARD ----
        const gMat = new BABYLON.ShaderMaterial(
            `hfGW_${uid}`,
            scene,
            { vertex: 'hfAbsorbGround', fragment: 'hfAbsorbGround' },
            {
                attributes: ['position', 'uv'],
                uniforms: ['worldViewProjection', 'coreColor', 'midColor', 'smokeColor', 'progress', 'timeSec'],
                needAlphaBlending: true,
            }
        );
        gMat.setColor3('coreColor', cCore);
        gMat.setColor3('midColor', cMid);
        gMat.setColor3('smokeColor', cSmoke);
        gMat.setFloat('progress', 0);
        gMat.backFaceCulling = false;
        gMat.disableDepthWrite = true;
        gMat.alphaMode = BABYLON.Engine.ALPHA_ADD;

        const disc = BABYLON.MeshBuilder.CreateGround(`hfGWDisc_${uid}`, { width: 6.4, height: 6.4 }, scene);
        disc.position.set(origem.x, (origem.y || 0) + 0.055, origem.z);
        disc.material = gMat;
        disc.isPickable = false;
        groundWaves.push({ mesh: disc, mat: gMat, age: 0, duration: 1.0 });

        // ---- 2. VÓRTICE ESPIRAL (O GIRO LUMINOSO EM VOLTA DO PERSONAGEM) ----
        [
            { rBot: 0.68, rTop: 1.22, h: 2.3, rotSpd: 3.8, dur: 1.05 },
            { rBot: 0.46, rTop: 0.84, h: 2.0, rotSpd: -5.2, dur: 0.9 },
        ].forEach((vDef, idx) => {
            const vMat = new BABYLON.ShaderMaterial(
                `hfVx_${uid}_${idx}`,
                scene,
                { vertex: 'hfAbsorbVortex', fragment: 'hfAbsorbVortex' },
                {
                    attributes: ['position', 'uv'],
                    uniforms: ['worldViewProjection', 'coreColor', 'midColor', 'edgeColor', 'progress', 'timeSec'],
                    needAlphaBlending: true,
                }
            );
            vMat.setColor3('coreColor', cCore);
            vMat.setColor3('midColor', cMid);
            vMat.setColor3('edgeColor', cEdge);
            vMat.backFaceCulling = false;
            vMat.disableDepthWrite = true;
            vMat.alphaMode = BABYLON.Engine.ALPHA_ADD;

            const cyl = BABYLON.MeshBuilder.CreateCylinder(
                `hfVxCyl_${uid}_${idx}`,
                {
                    diameterBottom: vDef.rBot * 2,
                    diameterTop: vDef.rTop * 2,
                    height: vDef.h,
                    tessellation: 22,
                    cap: BABYLON.Mesh.NO_CAP,
                },
                scene
            );
            cyl.position.set(targetRootNode.position.x, targetRootNode.position.y + vDef.h * 0.46, targetRootNode.position.z);
            cyl.material = vMat;
            cyl.isPickable = false;
            vortexes.push({ mesh: cyl, mat: vMat, heightOff: vDef.h * 0.46, rotSpd: vDef.rotSpd, age: 0, duration: vDef.dur });
        });

        // ---- 3. BOLINHAS MÁGICAS QUE SE SOLTAM DO CARD E VOAM PARA DENTRO DO CENTRO DO JOGADOR ----
        const orbMat = new BABYLON.StandardMaterial(`hfMoteCore_${uid}`, scene);
        orbMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
        orbMat.emissiveColor = cCore.scale(0.65).add(cMid.scale(0.85));
        orbMat.disableLighting = true;

        // Halo 100% circular usando emissiveTexture + diffuseColor preto + ALPHA_ADD (ZERO quadrado!)
        const haloMat = new BABYLON.StandardMaterial(`hfMoteHalo_${uid}`, scene);
        haloMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
        haloMat.specularColor = new BABYLON.Color3(0, 0, 0);
        haloMat.emissiveTexture = glowDotTex;
        haloMat.emissiveColor = cMid;
        haloMat.opacityTexture = glowDotTex;
        haloMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
        haloMat.disableLighting = true;
        haloMat.disableDepthWrite = true;
        haloMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
        haloMat.backFaceCulling = false;

        const totalMotes = 20;
        const cardOrigin = new BABYLON.Vector3(origem.x, (origem.y || 0) + 1.05, origem.z);

        for (let i = 0; i < totalMotes; i++) {
            const size = 0.065 + (i % 4) * 0.022;
            const orb = BABYLON.MeshBuilder.CreateSphere(`hfMote_${uid}_${i}`, { diameter: size, segments: 8 }, scene);
            orb.material = orbMat;
            orb.isPickable = false;

            const halo = BABYLON.MeshBuilder.CreatePlane(`hfMoteH_${uid}_${i}`, { size: size * 3.6 }, scene);
            halo.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
            halo.material = haloMat;
            halo.parent = orb;
            halo.isPickable = false;

            // Espalhamento natural em volta do lugar onde o Card estava
            const ang = (i / totalMotes) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
            const rSpread = 0.65 + Math.random() * 1.15;
            const ySpread = -0.35 + Math.random() * 1.15;

            const floatOffset = new BABYLON.Vector3(
                Math.cos(ang) * rSpread,
                ySpread,
                Math.sin(ang) * rSpread
            );

            // Ponto de curva lateral para cada bolinha fazer um arco mágico bonito até o peito do jogador
            const curveAng = ang + (i % 2 === 0 ? 0.75 : -0.75);
            const curveOffset = new BABYLON.Vector3(
                Math.cos(curveAng) * (0.9 + Math.random() * 0.9),
                0.35 + Math.random() * 0.85,
                Math.sin(curveAng) * (0.9 + Math.random() * 0.9)
            );

            orb.position.copyFrom(cardOrigin);

            cardMotes.push({
                mesh: orb,
                mat: orbMat,
                haloMat,
                isMatOwner: i === 0,
                cardOrigin: cardOrigin.clone(),
                floatOffset,
                curveOffset,
                // Ficam flutuando brevemente onde o card estava (0.18s -> 0.58s escalonado) e depois voam p/ o jogador!
                hoverDuration: 0.18 + (i / totalMotes) * 0.42,
                flyDuration: 0.55 + (i % 5) * 0.11,
                age: 0,
                bobPhase: Math.random() * Math.PI * 2,
            });
        }

        trailPs.color1 = new BABYLON.Color4(cCore.r, cCore.g, cCore.b, 0.95);
        trailPs.color2 = new BABYLON.Color4(cMid.r, cMid.g, cMid.b, 0.78);
        trailPs.colorDead = new BABYLON.Color4(cEdge.r, cEdge.g, cEdge.b, 0.0);

        // ---- 4. LUZ MOMENTÂNEA NO ASFALTO ----
        absorbLight.diffuse = cMid;
        absorbLight.intensity = 3.4;
    }

    function atualizar(dt: number, nowSec: number, velocidadeNorm: number): void {
        const targetPos = targetRootNode.position;
        chestTmp.set(targetPos.x, targetPos.y + 1.06, targetPos.z);

        // 1) Ondas de Choque + Fumaça no Chão do Card
        for (let i = groundWaves.length - 1; i >= 0; i--) {
            const gw = groundWaves[i];
            gw.age += dt;
            const prog = Math.min(1, gw.age / gw.duration);
            gw.mat.setFloat('progress', prog);
            gw.mat.setFloat('timeSec', nowSec);
            if (gw.age >= gw.duration) {
                gw.mesh.dispose();
                gw.mat.dispose();
                groundWaves.splice(i, 1);
            }
        }

        // 2) Vórtice Espiral acompanhando o jogador
        for (let i = vortexes.length - 1; i >= 0; i--) {
            const vx = vortexes[i];
            vx.age += dt;
            const prog = Math.min(1, vx.age / vx.duration);
            vx.mesh.position.set(targetPos.x, targetPos.y + vx.heightOff, targetPos.z);
            vx.mesh.rotation.y += vx.rotSpd * dt;
            const pulseScale = 0.72 + Math.sin(prog * Math.PI * 0.75) * 0.45;
            vx.mesh.scaling.set(pulseScale, 1.0, pulseScale);
            vx.mat.setFloat('progress', prog);
            vx.mat.setFloat('timeSec', nowSec);
            if (vx.age >= vx.duration) {
                vx.mesh.dispose();
                vx.mat.dispose();
                vortexes.splice(i, 1);
            }
        }

        // 3) Bolinhas que se soltaram no Card -> flutuam lá -> voam perseguindo o centro do corpo!
        for (let i = cardMotes.length - 1; i >= 0; i--) {
            const m = cardMotes[i];
            m.age += dt;

            if (m.age <= m.hoverDuration) {
                // Fase 1: Solta do Card e flutua levemente na posição onde o Card estava
                const tH = Math.min(1, m.age / m.hoverDuration);
                const burst = 1 - Math.pow(1 - tH, 2.5);
                const bobY = Math.sin(nowSec * 5.2 + m.bobPhase) * 0.08;
                m.mesh.position.set(
                    m.cardOrigin.x + m.floatOffset.x * burst,
                    m.cardOrigin.y + m.floatOffset.y * burst + bobY,
                    m.cardOrigin.z + m.floatOffset.z * burst
                );
                const popIn = Math.min(1, m.age / 0.12);
                m.mesh.scaling.setAll(popIn);
            } else {
                // Fase 2: Voa em curva Bézier da posição onde estava perto do Card até o peito VIVO do jogador!
                const tFlyRaw = Math.min(1, (m.age - m.hoverDuration) / m.flyDuration);
                // Ease-in suave: acelera conforme é sugada para dentro do corpo!
                const t = tFlyRaw * tFlyRaw * (2.2 - 1.2 * tFlyRaw);
                const inv = 1 - t;

                p0Tmp.set(
                    m.cardOrigin.x + m.floatOffset.x,
                    m.cardOrigin.y + m.floatOffset.y,
                    m.cardOrigin.z + m.floatOffset.z
                );
                // Ponto de controle no meio do caminho (acompanha o movimento do jogador!)
                p1Tmp.set(
                    (p0Tmp.x + chestTmp.x) * 0.5 + m.curveOffset.x * 0.65,
                    (p0Tmp.y + chestTmp.y) * 0.5 + m.curveOffset.y * 0.65,
                    (p0Tmp.z + chestTmp.z) * 0.5 + m.curveOffset.z * 0.65
                );

                const nx = inv * inv * p0Tmp.x + 2 * inv * t * p1Tmp.x + t * t * chestTmp.x;
                const ny = inv * inv * p0Tmp.y + 2 * inv * t * p1Tmp.y + t * t * chestTmp.y;
                const nz = inv * inv * p0Tmp.z + 2 * inv * t * p1Tmp.z + t * t * chestTmp.z;
                m.mesh.position.set(nx, ny, nz);

                // Encolhe nos últimos 20% ao entrar dentro do corpo
                const sinkScale = tFlyRaw > 0.8 ? Math.max(0.05, 1 - (tFlyRaw - 0.8) / 0.2) : 1.0;
                m.mesh.scaling.setAll(sinkScale);

                if (tFlyRaw >= 1) {
                    m.mesh.dispose();
                    if (m.isMatOwner) {
                        m.mat.dispose();
                        m.haloMat.dispose();
                    }
                    cardMotes.splice(i, 1);
                }
            }
        }

        // Micro-faíscas sutis durante a absorção
        if (buffTimeLeft > 0) {
            buffTimeLeft = Math.max(0, buffTimeLeft - dt);
            trailPs.emitRate = Math.round(12 + velocidadeNorm * 28);
        } else {
            trailPs.emitRate = 0;
        }

        // Luz momentânea acompanhando o jogador
        absorbLight.position.set(targetPos.x, targetPos.y + 1.3, targetPos.z);
        const alvoLuz = buffTimeLeft > 0 ? 1.1 : 0;
        absorbLight.intensity = BABYLON.Scalar.Lerp(absorbLight.intensity, alvoLuz, Math.min(1, dt * 4.5));
    }

    function destruir(): void {
        for (const gw of groundWaves) {
            gw.mesh.dispose();
            gw.mat.dispose();
        }
        groundWaves.length = 0;
        for (const vx of vortexes) {
            vx.mesh.dispose();
            vx.mat.dispose();
        }
        vortexes.length = 0;
        for (const m of cardMotes) {
            m.mesh.dispose();
            if (m.isMatOwner) {
                m.mat.dispose();
                m.haloMat.dispose();
            }
        }
        cardMotes.length = 0;
        trailPs.stop();
        trailPs.dispose();
        absorbLight.dispose();
        glowDotTex.dispose();
    }

    return {
        disparar,
        atualizar,
        destruir,
    };
}
