// Módulo global reutilizável de Mobiliário Urbano e Paisagismo:
// - Divisórias de grama / cercas vivas retangulares (hedges)
// - Bancos / cadeiras de praça estilizados (ferro + ripas de madeira)
// - Textura procedural de calçada com divisórias de blocos de cimento (custo ~0 de geometria)
// Todas as malhas estáticas são mescladas por material em cada bloco e congeladas.

export function criarMaterialCalcadaBlocos(scene) {
    const { DynamicTexture, StandardMaterial, Texture, Color3 } = BABYLON;
    const S = 256;
    const tex = new DynamicTexture('calcada_blocos_tex', { width: S, height: S }, scene, true);
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel = Math.min(4, scene.getEngine().getCaps().maxAnisotropy || 1);

    const ctx = tex.getContext();
    // 2x2 blocos de cimento por tile (cada bloco ~1.5m x 1.5m no mundo)
    const tons = ['#aeb4bd', '#a6adb6', '#a8afb8', '#b1b7c0'];
    const metade = S / 2;
    for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
            const x0 = gx * metade;
            const y0 = gy * metade;
            ctx.fillStyle = tons[gy * 2 + gx];
            ctx.fillRect(x0, y0, metade, metade);

            // Borda interna sutil de luz no topo/esquerda de cada bloco
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.fillRect(x0 + 2, y0 + 2, metade - 4, 2);
            ctx.fillRect(x0 + 2, y0 + 2, 2, metade - 4);
        }
    }

    // Juntas de dilatação (divisórias finas entre os blocos de cimento)
    ctx.fillStyle = 'rgba(42, 48, 58, 0.42)';
    ctx.fillRect(0, 0, S, 3);
    ctx.fillRect(0, metade - 1, S, 3);
    ctx.fillRect(0, 0, 3, S);
    ctx.fillRect(metade - 1, 0, 3, S);

    tex.update(true);

    const mat = new StandardMaterial('mat_calcada_blocos', scene);
    mat.diffuseTexture = tex;
    mat.diffuseColor = new Color3(0.76, 0.78, 0.81);
    mat.specularColor = Color3.Black();
    mat.freeze();
    return mat;
}

/**
 * Aplica escala de UV proporcional às dimensões reais da calçada (1 bloco ≈ 1.5m x 1.5m).
 */
export function aplicarUvCalcadaBlocos(mesh, largura, profundidade, tamanhoBloco = 3.0) {
    const uv = mesh.getVerticesData(BABYLON.VertexBuffer.UVKind);
    if (!uv) return;
    const pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (!pos) return;
    // Mapeia o topo (e laterais) usando coordenadas de mundo locais em metros
    for (let i = 0, p = 0; i < uv.length; i += 2, p += 3) {
        const vx = pos[p];
        const vy = pos[p + 1];
        const vz = pos[p + 2];
        if (vy > 0) {
            uv[i] = (vx + largura * 0.5) / tamanhoBloco;
            uv[i + 1] = (vz + profundidade * 0.5) / tamanhoBloco;
        }
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uv);
}

export function criarCacheMobiliario(scene) {
    const { StandardMaterial, Color3 } = BABYLON;

    const matCercaViva = new StandardMaterial('mat_mob_cerca_viva', scene);
    matCercaViva.diffuseColor = Color3.FromHexString('#588749').scale(0.56);
    matCercaViva.specularColor = Color3.Black();
    matCercaViva.freeze();

    const matCercaBorda = new StandardMaterial('mat_mob_cerca_topo', scene);
    matCercaBorda.diffuseColor = Color3.FromHexString('#6c9d58').scale(0.56);
    matCercaBorda.specularColor = Color3.Black();
    matCercaBorda.freeze();

    const matMadeiraBanco = new StandardMaterial('mat_mob_banco_madeira', scene);
    matMadeiraBanco.diffuseColor = Color3.FromHexString('#b38458').scale(0.62);
    matMadeiraBanco.specularColor = Color3.Black();
    matMadeiraBanco.freeze();

    const matFerroBanco = new StandardMaterial('mat_mob_banco_ferro', scene);
    matFerroBanco.diffuseColor = Color3.FromHexString('#262b34');
    matFerroBanco.specularColor = new Color3(0.10, 0.12, 0.14);
    matFerroBanco.specularPower = 20;
    matFerroBanco.freeze();

    return { matCercaViva, matCercaBorda, matMadeiraBanco, matFerroBanco };
}

/**
 * Monta um bloco mesclado de cercas vivas (divisórias de grama) e bancos de praça.
 * @param {BABYLON.Scene} scene
 * @param {{ cercas?: Array<{x:number, z:number, y?:number, w:number, d:number, h?:number}>, bancos?: Array<{x:number, z:number, y?:number, rotacao?:number}> }} specs
 * @param {ReturnType<typeof criarCacheMobiliario>} cache
 * @param {string} [prefixo='mob']
 */
export function criarBlocoMobiliario(scene, { cercas = [], bancos = [] }, cache, prefixo = 'mob') {
    const { Mesh, MeshBuilder, TransformNode } = BABYLON;
    const listaCerca = [];
    const listaMadeira = [];
    const listaFerro = [];
    const colisoes = [];
    const superficies = [];

    // 1) Divisórias de grama / cercas vivas retangulares (puláveis e subíveis!)
    for (let i = 0; i < cercas.length; i++) {
        const c = cercas[i];
        const h = c.h || 0.42;
        const baseY = c.y || 0;
        const box = MeshBuilder.CreateBox(`${prefixo}_cv_${i}`, {
            width: c.w,
            height: h,
            depth: c.d,
        }, scene);
        box.position.set(c.x, baseY + h * 0.5, c.z);
        listaCerca.push(box);
        colisoes.push({ x: c.x, z: c.z, w: c.w, d: c.d, baseY, height: h });
        superficies.push({ x: c.x, z: c.z, rx: c.w * 0.5, rz: c.d * 0.5, topo: baseY + h });
    }

    // 2) Bancos / cadeiras de praça estilizados (pés metálicos + assento subível + encosto)
    for (let i = 0; i < bancos.length; i++) {
        const b = bancos[i];
        const baseY = b.y || 0;
        const rot = b.rotacao || 0;

        const ancora = new TransformNode(`${prefixo}_anc_b_${i}`, scene);
        ancora.position.set(b.x, baseY, b.z);
        ancora.rotation.y = rot;

        function coletar(mesh, destino) {
            mesh.parent = ancora;
            mesh.computeWorldMatrix(true);
            mesh.bakeCurrentTransformIntoVertices();
            mesh.parent = null;
            destino.push(mesh);
        }

        const larg = 1.48;
        // Pernas + suportes do encosto (ferro escuro)
        for (const sx of [-0.56, 0.56]) {
            const peFrente = MeshBuilder.CreateBox('b_pf', { width: 0.07, height: 0.44, depth: 0.07 }, scene);
            peFrente.position.set(sx, 0.22, 0.18);
            coletar(peFrente, listaFerro);

            const peTras = MeshBuilder.CreateBox('b_pt', { width: 0.07, height: 0.84, depth: 0.07 }, scene);
            peTras.position.set(sx, 0.42, -0.20);
            coletar(peTras, listaFerro);

            const travessa = MeshBuilder.CreateBox('b_tr', { width: 0.06, height: 0.06, depth: 0.42 }, scene);
            travessa.position.set(sx, 0.42, -0.01);
            coletar(travessa, listaFerro);
        }

        // 2 ripas do assento (madeira quente, topo em baseY + 0.49m)
        for (const sz of [0.13, -0.06]) {
            const ripa = MeshBuilder.CreateBox('b_ass', { width: larg, height: 0.055, depth: 0.16 }, scene);
            ripa.position.set(0, 0.46, sz);
            coletar(ripa, listaMadeira);
        }

        // 2 ripas do encosto (levemente inclinadas)
        for (const sy of [0.64, 0.80]) {
            const enc = MeshBuilder.CreateBox('b_enc', { width: larg, height: 0.12, depth: 0.05 }, scene);
            enc.position.set(0, sy, -0.21);
            enc.rotation.x = -0.14;
            coletar(enc, listaMadeira);
        }

        ancora.dispose();

        // Colisão na altura do assento (0.49m) + superfície reta subível onde o jogador pode ficar em pé!
        const cosA = Math.abs(Math.cos(rot));
        const sinA = Math.abs(Math.sin(rot));
        const wCol = larg * cosA + 0.46 * sinA;
        const dCol = larg * sinA + 0.46 * cosA;
        const alturaAssento = 0.49;
        colisoes.push({
            x: b.x,
            z: b.z,
            w: wCol,
            d: dCol,
            baseY,
            height: alturaAssento,
        });
        superficies.push({
            x: b.x,
            z: b.z,
            rx: wCol * 0.5,
            rz: dCol * 0.5,
            topo: baseY + alturaAssento,
        });
    }

    const todasMalhas = [];
    const malhasSombra = [];

    function fecharGrupo(lista, nome, mat) {
        if (!lista.length) return;
        const m = Mesh.MergeMeshes(lista, true, true, undefined, false, false);
        if (!m) return;
        m.name = `${prefixo}_${nome}`;
        m.material = mat;
        m.isPickable = false;
        m.freezeWorldMatrix();
        m.doNotSyncBoundingInfo = true;
        todasMalhas.push(m);
        malhasSombra.push(m);
    }

    fecharGrupo(listaCerca, 'cercas_vivas', cache.matCercaViva);
    fecharGrupo(listaMadeira, 'bancos_madeira', cache.matMadeiraBanco);
    fecharGrupo(listaFerro, 'bancos_ferro', cache.matFerroBanco);

    return { todasMalhas, malhasSombra, colisoes, superficies };
}
