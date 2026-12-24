// Módulo global reutilizável de Postes de Luz com iluminação híbrida otimizada para celular:
// 1) Todos os postes visíveis usam luminária emissiva + poça de luz radial no chão (mesclados, custo ~0).
// 2) Apenas 1 PointLight real reciclada acompanha o poste aceso mais próximo da Lia à noite.
// 3) Fornece consulta rápida de luz de poste (obterIluminacao) para integrar com escuridao.js.

export function criarSistemaPostes(scene) {
    const { StandardMaterial, DynamicTexture, Color3, PointLight, Vector3, Mesh, MeshBuilder } = BABYLON;

    const matPoste = new StandardMaterial('mat_poste_metal', scene);
    matPoste.diffuseColor = Color3.FromHexString('#252a33');
    matPoste.specularColor = new Color3(0.14, 0.16, 0.20);
    matPoste.specularPower = 24;
    matPoste.freeze();

    const matLampadaDia = new StandardMaterial('mat_poste_lamp_dia', scene);
    matLampadaDia.diffuseColor = Color3.FromHexString('#cfd6df');
    matLampadaDia.emissiveColor = new Color3(0.12, 0.13, 0.14);
    matLampadaDia.specularColor = Color3.Black();
    matLampadaDia.freeze();

    const matLampadaNoite = new StandardMaterial('mat_poste_lamp_noite', scene);
    matLampadaNoite.diffuseColor = Color3.FromHexString('#fff4d2');
    matLampadaNoite.emissiveColor = Color3.FromHexString('#ffe098');
    matLampadaNoite.specularColor = Color3.Black();
    matLampadaNoite.disableLighting = true;
    matLampadaNoite.freeze();

    // Poça de luz radial suave projetada na calçada/rua à noite (custo ~0 de GPU)
    const pocaTex = new DynamicTexture('poste_poca_luz_tex', 128, scene, true);
    const ctx = pocaTex.getContext();
    const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 63);
    grad.addColorStop(0.0, 'rgba(255, 224, 152, 0.56)');
    grad.addColorStop(0.38, 'rgba(255, 204, 118, 0.28)');
    grad.addColorStop(0.75, 'rgba(235, 172, 84, 0.08)');
    grad.addColorStop(1.0, 'rgba(235, 172, 84, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    pocaTex.hasAlpha = true;
    pocaTex.update(true);

    const matPoca = new StandardMaterial('mat_poste_poca_luz', scene);
    matPoca.diffuseTexture = pocaTex;
    matPoca.emissiveTexture = pocaTex;
    matPoca.useAlphaFromDiffuseTexture = true;
    matPoca.disableLighting = true;
    matPoca.backFaceCulling = false;
    matPoca.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matPoca.zOffset = -2;
    matPoca.freeze();

    // 1 única PointLight real reciclada para o poste mais próximo da Lia à noite.
    // FALLOFF_STANDARD garante que tanto a Lia (PBRMaterial) quanto o chão (StandardMaterial)
    // recebam iluminação amarelada real e visível ao entrar embaixo do poste!
    const luzProxima = new PointLight('luzPosteProximo', new Vector3(0, 4.2, 0), scene);
    luzProxima.falloffType = BABYLON.Light.FALLOFF_STANDARD;
    luzProxima.diffuse = Color3.FromHexString('#ffcb6e');
    luzProxima.specular = Color3.FromHexString('#ffd98a');
    luzProxima.range = 11.5;
    luzProxima.intensity = 0;

    const pontosDeLuz = []; // { x, y, z, raio }
    const malhasLampada = [];
    const malhasPoca = [];
    let noiteAtiva = false;

    /**
     * Cria um bloco mesclado de postes de luz e retorna seus colisores físicos.
     * @param {Array<{x:number, z:number, y?:number, angulo?:number}>} specs
     * @param {string} [prefixo='bloco']
     */
    function criarBlocoPostes(specs, prefixo = 'bloco') {
        const metais = [];
        const lampadas = [];
        const pocas = [];
        const obstaculosPostes = [];

        for (let i = 0; i < specs.length; i++) {
            const s = specs[i];
            const baseY = s.y || 0;
            const ang = s.angulo || 0;
            const altura = 4.55;
            const alcanceBraco = 0.88;
            const dirX = Math.cos(ang);
            const dirZ = Math.sin(ang);

            // Haste vertical
            const haste = MeshBuilder.CreateCylinder(`${prefixo}_ph_${i}`, {
                height: altura,
                diameterTop: 0.10,
                diameterBottom: 0.16,
                tessellation: 6,
            }, scene);
            haste.position.set(s.x, baseY + altura * 0.5, s.z);
            metais.push(haste);

            // Colisão física da haste do poste
            obstaculosPostes.push({ x: s.x, z: s.z, w: 0.28, d: 0.28, height: altura });

            // Braço superior voltado para a pista
            const braco = MeshBuilder.CreateBox(`${prefixo}_pb_${i}`, {
                width: alcanceBraco,
                height: 0.08,
                depth: 0.09,
            }, scene);
            braco.position.set(s.x + dirX * (alcanceBraco * 0.45), baseY + altura - 0.05, s.z + dirZ * (alcanceBraco * 0.45));
            braco.rotation.y = -ang;
            metais.push(braco);

            // Cabeça da luminária
            const lx = s.x + dirX * (alcanceBraco * 0.86);
            const lz = s.z + dirZ * (alcanceBraco * 0.86);
            const lamp = MeshBuilder.CreateBox(`${prefixo}_pl_${i}`, {
                width: 0.34,
                height: 0.10,
                depth: 0.18,
            }, scene);
            lamp.position.set(lx, baseY + altura - 0.12, lz);
            lamp.rotation.y = -ang;
            lampadas.push(lamp);

            // Poça de luz suave no chão/calçada logo abaixo da luminária
            const poca = MeshBuilder.CreateGround(`${prefixo}_pp_${i}`, { width: 7.4, height: 7.4 }, scene);
            poca.position.set(lx, baseY + 0.025, lz);
            pocas.push(poca);

            pontosDeLuz.push({ x: lx, y: baseY + altura - 0.35, z: lz, raio: 6.8 });
        }

        const malhasSombra = [];

        if (metais.length) {
            const mMetal = Mesh.MergeMeshes(metais, true, true, undefined, false, false);
            if (mMetal) {
                mMetal.name = `${prefixo}_postes_metal`;
                mMetal.material = matPoste;
                mMetal.isPickable = false;
                mMetal.freezeWorldMatrix();
                mMetal.doNotSyncBoundingInfo = true;
                malhasSombra.push(mMetal);
            }
        }

        if (lampadas.length) {
            const mLamp = Mesh.MergeMeshes(lampadas, true, true, undefined, false, false);
            if (mLamp) {
                mLamp.name = `${prefixo}_postes_lampadas`;
                mLamp.material = noiteAtiva ? matLampadaNoite : matLampadaDia;
                mLamp.isPickable = false;
                mLamp.freezeWorldMatrix();
                mLamp.doNotSyncBoundingInfo = true;
                malhasLampada.push(mLamp);
            }
        }

        if (pocas.length) {
            const mPoca = Mesh.MergeMeshes(pocas, true, true, undefined, false, false);
            if (mPoca) {
                mPoca.name = `${prefixo}_postes_pocas`;
                mPoca.material = matPoca;
                mPoca.isPickable = false;
                mPoca.freezeWorldMatrix();
                mPoca.doNotSyncBoundingInfo = true;
                mPoca.setEnabled(noiteAtiva);
                malhasPoca.push(mPoca);
            }
        }

        return { malhasSombra, obstaculosPostes };
    }

    function definirNoite(ativo) {
        if (noiteAtiva === ativo) return;
        noiteAtiva = ativo;
        for (const m of malhasLampada) m.material = ativo ? matLampadaNoite : matLampadaDia;
        for (const m of malhasPoca) m.setEnabled(ativo);
        if (!ativo) luzProxima.intensity = 0;
    }

    // Atualiza a única PointLight real para acompanhar o poste mais próximo da Lia à noite
    function atualizar(foco, ehNoite) {
        definirNoite(ehNoite);
        if (!ehNoite || !foco || !pontosDeLuz.length) {
            luzProxima.intensity = 0;
            return;
        }
        let melhor = null;
        let melhorDistSq = 18 * 18;
        for (let i = 0; i < pontosDeLuz.length; i++) {
            const p = pontosDeLuz[i];
            const dx = p.x - foco.x;
            const dz = p.z - foco.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < melhorDistSq) {
                melhorDistSq = d2;
                melhor = p;
            }
        }
        if (melhor) {
            luzProxima.position.set(melhor.x, melhor.y, melhor.z);
            const dist = Math.sqrt(melhorDistSq);
            const fade = Math.max(0, Math.min(1, 1 - (dist - 8) / 10));
            luzProxima.intensity = 2.6 * fade;
        } else {
            luzProxima.intensity = 0;
        }
    }

    // Retorna [0..1] indicando quanta luz de poste atinge o ponto (x, z) à noite (para escuridao.js)
    function obterIluminacao(x, z, ehNoite) {
        if (!ehNoite || !pontosDeLuz.length) return 0;
        let maxLuz = 0;
        for (let i = 0; i < pontosDeLuz.length; i++) {
            const p = pontosDeLuz[i];
            const d = Math.hypot(x - p.x, z - p.z);
            if (d >= p.raio) continue;
            const t = 1 - d / p.raio;
            const v = t * t;
            if (v > maxLuz) maxLuz = v;
        }
        return maxLuz;
    }

    return { criarBlocoPostes, atualizar, definirNoite, obterIluminacao };
}
