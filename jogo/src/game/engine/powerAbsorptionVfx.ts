/**
 * Motor Modular VFX de Absorção de Poderes em 5 Camadas (Babylon.js) — HIDEFALL.
 *
 * Portado de forma limpa e otimizada para mobile (sem GlowLayer extra, sem AudioContext duplicado,
 * sem conflito de FOV e com limpeza completa no dispose):
 *
 * 1. Camada 1 (`absorbGround` GLSL): Anel de choque + fumaça radial estilizada + anel rúnico no chão.
 * 2. Camada 2 (`suctionStreaks`): 16 feixes luminosos em curva Bézier do Card até o peito em movimento.
 * 3. Camada 3 (`absorbVortex` GLSL): 2 cilindros espirais contra-rotativos (UV scroll + dissolve) no jogador.
 * 4. Camada 4 (`absorbedOrbs` + micro-faíscas): 18 bolinhas com halo aveludado que saem do Card,
 *    perseguem o jogador em movimento (rastro elástico) e ESPIRALAM PARA DENTRO do centro do corpo
 *    até serem totalmente absorvidas (zero "efeito mosca").
 * 5. Camada 5 (`absorbShell` GLSL + PointLight): Pulso Fresnel varrendo o corpo + luz momentânea no chão.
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

    if (!BABYLON.Effect.ShadersStore['hfAbsorbShellVertexShader']) {
        BABYLON.Effect.ShadersStore['hfAbsorbShellVertexShader'] = `
            precision highp float;
            attribute vec3 position;
            attribute vec3 normal;
            uniform mat4 world;
            uniform mat4 worldViewProjection;
            uniform float inflate;
            varying vec3 vWorldPos;
            varying vec3 vWorldNormal;
            varying float vLocalY;
            void main(void) {
                vec3 displaced = position + normal * inflate;
                vec4 wp = world * vec4(displaced, 1.0);
                vWorldPos = wp.xyz;
                vWorldNormal = normalize(mat3(world) * normal);
                vLocalY = position.y;
                gl_Position = worldViewProjection * vec4(displaced, 1.0);
            }
        `;
        BABYLON.Effect.ShadersStore['hfAbsorbShellFragmentShader'] = `
            precision highp float;
            varying vec3 vWorldPos;
            varying vec3 vWorldNormal;
            varying float vLocalY;
            uniform vec3 cameraPos;
            uniform vec3 coreColor;
            uniform vec3 midColor;
            uniform float scanY;
            uniform float intensity;

            void main(void) {
                if (intensity <= 0.01) discard;
                vec3 N = normalize(vWorldNormal);
                vec3 V = normalize(cameraPos - vWorldPos);
                float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);

                float band = exp(-pow((vLocalY - scanY) * 5.2, 2.0));
                float alpha = (fresnel * 0.72 + band * 0.85) * intensity;
                if (alpha < 0.02) discard;

                vec3 col = mix(midColor * 1.5, coreColor * 2.1, clamp(band * 0.85 + fresnel * 0.35, 0.0, 1.0));
                gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
            }
        `;
    }
}

export function criarPowerAbsorptionVfx(
    BABYLON: any,
    scene: any,
    targetRootNode: any,
    camera?: any
): PowerAbsorptionVfxInstancia {
    registrarShadersAbsorcao(BABYLON);

    const glowDotTex = new BABYLON.DynamicTexture('hfAbsorbGlowDotTex', { width: 64, height: 64 }, scene, true);
    glowDotTex.hasAlpha = true;
    {
        const ctx = glowDotTex.getContext();
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.78)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.24)');
        g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(32, 32, 30, 0, Math.PI * 2);
        ctx.fill();
        glowDotTex.update();
    }

    const groundWaves: Array<{ mesh: any; mat: any; age: number; duration: number }> = [];
    const suctionStreaks: Array<{
        mesh: any;
        mat: any;
        isMatOwner: boolean;
        startPos: any;
        apexOffset: any;
        delay: number;
        age: number;
        duration: number;
    }> = [];
    const vortexes: Array<{ mesh: any; mat: any; heightOff: number; rotSpd: number; age: number; duration: number }> = [];
    const absorbedOrbs: Array<{
        mesh: any;
        mat: any;
        haloMat: any;
        isMatOwner: boolean;
        angle: number;
        angularSpeed: number;
        initialRadius: number;
        initialHeight: number;
        delay: number;
        age: number;
        duration: number;
        followRate: number;
    }> = [];

    let buffTimeLeft = 0;
    let bodyPulseTimer = 0;
    const BODY_PULSE_DUR = 1.25;

    // Luz dinâmica momentânea que ilumina o chão sob o personagem durante a absorção
    const absorbLight = new BABYLON.PointLight('hfAbsorbDynLight', new BABYLON.Vector3(0, 1.3, 0), scene);
    absorbLight.range = 9.5;
    absorbLight.intensity = 0;

    // Camada 5: Casca Fresnel no corpo do jogador
    const shellMat = new BABYLON.ShaderMaterial(
        'hfAbsorbBodyShellMat',
        scene,
        { vertex: 'hfAbsorbShell', fragment: 'hfAbsorbShell' },
        {
            attributes: ['position', 'normal'],
            uniforms: ['world', 'worldViewProjection', 'cameraPos', 'coreColor', 'midColor', 'inflate', 'scanY', 'intensity'],
            needAlphaBlending: true,
        }
    );
    shellMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
    shellMat.backFaceCulling = true;
    shellMat.disableDepthWrite = true;
    shellMat.setFloat('inflate', 0.045);
    shellMat.setFloat('intensity', 0);

    const shellMesh = BABYLON.MeshBuilder.CreateCapsule(
        'hfAbsorbBodyShell',
        { radius: 0.36, height: 1.72, tessellation: 14, subdivisions: 6 },
        scene
    );
    shellMesh.position.set(0, 1.02, 0);
    shellMesh.parent = targetRootNode;
    shellMesh.material = shellMat;
    shellMesh.isVisible = false;
    shellMesh.isPickable = false;

    // Camada 4B: Rastro leve de micro-faíscas durante a absorção
    const trailPs = new BABYLON.ParticleSystem('hfAbsorbTrailPs', 110, scene);
    trailPs.particleTexture = glowDotTex;
    trailPs.emitter = targetRootNode;
    trailPs.minEmitBox = new BABYLON.Vector3(-0.32, 0.45, -0.32);
    trailPs.maxEmitBox = new BABYLON.Vector3(0.32, 1.35, 0.32);
    trailPs.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    trailPs.minSize = 0.06;
    trailPs.maxSize = 0.16;
    trailPs.minLifeTime = 0.32;
    trailPs.maxLifeTime = 0.72;
    trailPs.direction1 = new BABYLON.Vector3(-0.28, 0.25, -0.28);
    trailPs.direction2 = new BABYLON.Vector3(0.28, 0.85, 0.28);
    trailPs.minEmitPower = 0.25;
    trailPs.maxEmitPower = 0.75;
    trailPs.emitRate = 0;
    trailPs.start();

    const chestTmp = new BABYLON.Vector3();
    const prevTmp = new BABYLON.Vector3();
    const lookTmp = new BABYLON.Vector3();
    const p1Tmp = new BABYLON.Vector3();

    function limparOrbs(): void {
        for (let i = 0; i < absorbedOrbs.length; i++) {
            const o = absorbedOrbs[i];
            o.mesh.dispose();
            if (o.isMatOwner) {
                o.mat.dispose();
                o.haloMat.dispose();
            }
        }
        absorbedOrbs.length = 0;
    }

    function disparar(origem: { x: number; y: number; z: number }, poderId?: string): void {
        const chave = (poderId && poderId in PALETAS_PODER ? poderId : 'adrenalina') as PoderVfxId;
        const pal = PALETAS_PODER[chave];
        const cCore = new BABYLON.Color3(...pal.core);
        const cMid = new BABYLON.Color3(...pal.mid);
        const cEdge = new BABYLON.Color3(...pal.edge);
        const cSmoke = new BABYLON.Color3(...pal.smoke);
        const uid = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;

        buffTimeLeft = 1.9;

        // ---- CAMADA 1: Onda de Choque + Fumaça Radial no Chão ----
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

        const disc = BABYLON.MeshBuilder.CreateGround(`hfGWDisc_${uid}`, { width: 6.8, height: 6.8 }, scene);
        disc.position.set(origem.x, (origem.y || 0) + 0.055, origem.z);
        disc.material = gMat;
        disc.isPickable = false;
        groundWaves.push({ mesh: disc, mat: gMat, age: 0, duration: 1.05 });

        // ---- CAMADA 2: 16 Feixes de Sucção do Card -> Peito em Movimento ----
        const streakMat = new BABYLON.StandardMaterial(`hfStrMat_${uid}`, scene);
        streakMat.emissiveColor = cCore.scale(0.6).add(cMid.scale(0.9));
        streakMat.disableLighting = true;
        streakMat.alpha = 0.95;

        const streakCount = 16;
        for (let i = 0; i < streakCount; i++) {
            const ang = (i / streakCount) * Math.PI * 2 + Math.random() * 0.4;
            const spreadR = 1.15 + Math.random() * 1.3;
            const spreadY = 0.45 + Math.random() * 1.5;

            const mesh = BABYLON.MeshBuilder.CreateSphere(`hfStr_${uid}_${i}`, { diameter: 0.13, segments: 6 }, scene);
            mesh.scaling.set(0.65, 0.65, 2.2);
            mesh.position.set(origem.x, (origem.y || 0) + 1.05, origem.z);
            mesh.material = streakMat;
            mesh.isPickable = false;

            suctionStreaks.push({
                mesh,
                mat: streakMat,
                isMatOwner: i === 0,
                startPos: new BABYLON.Vector3(origem.x, (origem.y || 0) + 1.05, origem.z),
                apexOffset: new BABYLON.Vector3(Math.cos(ang) * spreadR, spreadY, Math.sin(ang) * spreadR),
                delay: Math.random() * 0.14,
                age: 0,
                duration: 0.52 + Math.random() * 0.22,
            });
        }

        // ---- CAMADA 3: Vórtice Espiral Ascendente (Acompanha o Jogador) ----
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

        // ---- CAMADA 4: 18 Bolinhas Mágicas que SEGUEM e são SUGADAS para o CENTRO DO CORPO! ----
        limparOrbs();
        const orbMat = new BABYLON.StandardMaterial(`hfOrbMat_${uid}`, scene);
        orbMat.emissiveColor = cCore.scale(0.6).add(cMid.scale(0.95));
        orbMat.disableLighting = true;

        const haloMat = new BABYLON.StandardMaterial(`hfOrbHalo_${uid}`, scene);
        haloMat.diffuseTexture = glowDotTex;
        haloMat.emissiveColor = cMid;
        haloMat.useAlphaFromDiffuseTexture = true;
        haloMat.disableLighting = true;
        haloMat.disableDepthWrite = true;
        haloMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
        haloMat.backFaceCulling = false;

        const totalOrbs = 18;
        for (let i = 0; i < totalOrbs; i++) {
            const size = 0.08 + (i % 4) * 0.026;
            const orb = BABYLON.MeshBuilder.CreateSphere(`hfOrb_${uid}_${i}`, { diameter: size, segments: 8 }, scene);
            orb.material = orbMat;
            orb.isPickable = false;

            const halo = BABYLON.MeshBuilder.CreatePlane(`hfOrbH_${uid}_${i}`, { size: size * 3.8 }, scene);
            halo.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
            halo.material = haloMat;
            halo.parent = orb;
            halo.isPickable = false;

            // Saem da carta no instante da coleta e espiralam sendo sugadas até o peito do jogador!
            const startAng = (i / totalOrbs) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            orb.position.set(
                origem.x + Math.cos(startAng) * 0.35,
                (origem.y || 0) + 0.85 + (Math.random() - 0.5) * 0.55,
                origem.z + Math.sin(startAng) * 0.35
            );

            absorbedOrbs.push({
                mesh: orb,
                mat: orbMat,
                haloMat,
                isMatOwner: i === 0,
                angle: startAng,
                angularSpeed: (3.2 + (i % 5) * 0.65) * (i % 2 === 0 ? 1 : -1),
                initialRadius: 1.15 + (i % 4) * 0.32,
                initialHeight: 0.35 + (i / totalOrbs) * 1.55,
                // Escalonamento suave para parecer um fluxo contínuo de energia entrando no corpo
                delay: (i / totalOrbs) * 0.32,
                age: 0,
                duration: 1.15 + (i % 4) * 0.16,
                followRate: 5.5 + (i % 5) * 1.1,
            });
        }

        trailPs.color1 = new BABYLON.Color4(cCore.r, cCore.g, cCore.b, 0.95);
        trailPs.color2 = new BABYLON.Color4(cMid.r, cMid.g, cMid.b, 0.78);
        trailPs.colorDead = new BABYLON.Color4(cEdge.r, cEdge.g, cEdge.b, 0.0);

        // ---- CAMADA 5: Pulso Fresnel no Corpo + Luz no Asfalto ----
        bodyPulseTimer = BODY_PULSE_DUR;
        absorbLight.diffuse = cMid;
        absorbLight.intensity = 3.8;
        shellMat.setColor3('coreColor', cCore);
        shellMat.setColor3('midColor', cMid);
        shellMesh.isVisible = true;
    }

    function atualizar(dt: number, nowSec: number, velocidadeNorm: number): void {
        const targetPos = targetRootNode.position;
        chestTmp.set(targetPos.x, targetPos.y + 1.08, targetPos.z);

        // 1) Ondas de Choque + Fumaça no Chão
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

        // 2) Feixes de Sucção em curva Bézier até o peito em movimento
        for (let i = suctionStreaks.length - 1; i >= 0; i--) {
            const st = suctionStreaks[i];
            if (st.delay > 0) {
                st.delay -= dt;
                st.mesh.isVisible = false;
                continue;
            }
            st.mesh.isVisible = true;
            st.age += dt;
            const t = Math.min(1, st.age / st.duration);

            const p0 = st.startPos;
            p1Tmp.set(p0.x + st.apexOffset.x, p0.y + st.apexOffset.y, p0.z + st.apexOffset.z);
            const inv = 1 - t;
            const nx = inv * inv * p0.x + 2 * inv * t * p1Tmp.x + t * t * chestTmp.x;
            const ny = inv * inv * p0.y + 2 * inv * t * p1Tmp.y + t * t * chestTmp.y;
            const nz = inv * inv * p0.z + 2 * inv * t * p1Tmp.z + t * t * chestTmp.z;

            prevTmp.copyFrom(st.mesh.position);
            st.mesh.position.set(nx, ny, nz);
            if (BABYLON.Vector3.DistanceSquared(prevTmp, st.mesh.position) > 0.00001) {
                lookTmp.set(nx + (nx - prevTmp.x), ny + (ny - prevTmp.y), nz + (nz - prevTmp.z));
                st.mesh.lookAt(lookTmp);
            }
            const sc = Math.sin(t * Math.PI) * 1.15;
            st.mesh.scaling.set(0.65 * sc, 0.65 * sc, 2.5 * sc);

            if (t >= 1) {
                st.mesh.dispose();
                if (st.isMatOwner) st.mat.dispose();
                suctionStreaks.splice(i, 1);
            }
        }

        // 3) Vórtice Espiral grudado no jogador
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

        // 4) Bolinhas Mágicas: abrem da carta, perseguem o jogador e são SUGADAS em espiral para o centro do corpo!
        for (let i = absorbedOrbs.length - 1; i >= 0; i--) {
            const orb = absorbedOrbs[i];
            if (orb.delay > 0) {
                orb.delay -= dt;
                orb.mesh.isVisible = false;
                continue;
            }
            orb.mesh.isVisible = true;
            orb.age += dt;
            const t = Math.min(1, orb.age / orb.duration); // 0 -> 1 (absorvido!)

            // Fase 1 (0 -> 0.28): abre em arco ao redor do jogador; Fase 2 (0.28 -> 1.0): suga acelerando até raio 0 no peito!
            let radiusNow: number;
            let heightTarget: number;
            if (t < 0.28) {
                const k = t / 0.28;
                const easeOut = 1 - (1 - k) * (1 - k);
                radiusNow = 0.35 + (orb.initialRadius - 0.35) * easeOut;
                heightTarget = targetPos.y + orb.initialHeight;
            } else {
                const k = (t - 0.28) / 0.72; // 0 -> 1
                const pullEase = k * k; // acelera conforme entra no corpo!
                radiusNow = orb.initialRadius * (1 - pullEase);
                heightTarget = targetPos.y + orb.initialHeight * (1 - pullEase) + 1.08 * pullEase;
            }

            // Gira cada vez mais rápido conforme é puxada para dentro (efeito redemoinho de absorção!)
            orb.angle += orb.angularSpeed * (1 + t * 2.2 + velocidadeNorm * 0.5) * dt;
            const goalX = targetPos.x + Math.cos(orb.angle) * radiusNow;
            const goalZ = targetPos.z + Math.sin(orb.angle) * radiusNow;

            // Elasticidade maior no início (rastro ao correr) e puxão firme no final para entrar no peito mesmo correndo!
            const pullRate = orb.followRate + t * t * 14.0;
            const alpha = 1 - Math.exp(-pullRate * dt);
            orb.mesh.position.x += (goalX - orb.mesh.position.x) * alpha;
            orb.mesh.position.y += (heightTarget - orb.mesh.position.y) * alpha;
            orb.mesh.position.z += (goalZ - orb.mesh.position.z) * alpha;

            // Cresce ao nascer e encolhe nos últimos 18% ao mergulhar dentro do peito
            const fadeIn = Math.min(1, t / 0.14);
            const sinkScale = t > 0.82 ? Math.max(0.05, 1 - (t - 0.82) / 0.18) : 1.0;
            orb.mesh.scaling.setAll(fadeIn * sinkScale);

            if (t >= 1) {
                orb.mesh.dispose();
                if (orb.isMatOwner) {
                    orb.mat.dispose();
                    orb.haloMat.dispose();
                }
                absorbedOrbs.splice(i, 1);
            }
        }

        // Micro-faíscas ativas enquanto a magia está sendo absorvida
        if (buffTimeLeft > 0) {
            buffTimeLeft = Math.max(0, buffTimeLeft - dt);
            trailPs.emitRate = Math.round(16 + velocidadeNorm * 34);
        } else {
            trailPs.emitRate = 0;
        }

        // 5) Pulso Fresnel no Corpo + Luz no Asfalto
        absorbLight.position.set(targetPos.x, targetPos.y + 1.3, targetPos.z);
        const alvoLuz = buffTimeLeft > 0 ? 1.25 : 0;
        absorbLight.intensity = BABYLON.Scalar.Lerp(absorbLight.intensity, alvoLuz, Math.min(1, dt * 4.5));

        if (bodyPulseTimer > 0) {
            bodyPulseTimer = Math.max(0, bodyPulseTimer - dt);
            const p = 1 - bodyPulseTimer / BODY_PULSE_DUR;
            const scanY = -0.85 + p * 1.95;
            const env = Math.sin(p * Math.PI);
            const camAtiva = camera || scene.activeCamera;
            if (camAtiva?.position) {
                shellMat.setVector3('cameraPos', camAtiva.position);
            }
            shellMat.setFloat('scanY', scanY);
            shellMat.setFloat('intensity', env * 0.92);
            shellMesh.isVisible = true;
        } else {
            shellMesh.isVisible = false;
        }
    }

    function destruir(): void {
        for (const gw of groundWaves) {
            gw.mesh.dispose();
            gw.mat.dispose();
        }
        groundWaves.length = 0;
        for (const st of suctionStreaks) {
            st.mesh.dispose();
            if (st.isMatOwner) st.mat.dispose();
        }
        suctionStreaks.length = 0;
        for (const vx of vortexes) {
            vx.mesh.dispose();
            vx.mat.dispose();
        }
        vortexes.length = 0;
        limparOrbs();
        trailPs.stop();
        trailPs.dispose();
        shellMesh.dispose();
        shellMat.dispose();
        absorbLight.dispose();
        glowDotTex.dispose();
    }

    return {
        disparar,
        atualizar,
        destruir,
    };
}
