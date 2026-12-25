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

export function criarMaterialGramaRealista(scene) {
    const { DynamicTexture, StandardMaterial, Texture, Color3 } = BABYLON;
    // 256x256 com mipmaps + AF 2x: mantém a mesma riqueza orgânica de perto e, de longe,
    // os próprios mipmaps da GPU fundem a grama em um verde suave uniforme (zero peso extra!)
    const S = 256;
    const tex = new DynamicTexture('grama_realista_tex', { width: S, height: S }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel = Math.min(2, scene.getEngine().getCaps().maxAnisotropy || 1);

    const ctx = tex.getContext();
    let seed = 48271;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    // Base verde-campo natural
    ctx.fillStyle = '#6f943e';
    ctx.fillRect(0, 0, S, S);

    // Helper para desenhar com wrap perfeito nas 4 bordas (tile sem emendas visíveis)
    const desenharMancha = (x, y, r, corCentro, corBorda) => {
        for (let ox = -S; ox <= S; ox += S) {
            for (let oy = -S; oy <= S; oy += S) {
                const cx = x + ox;
                const cy = y + oy;
                if (cx + r < 0 || cx - r > S || cy + r < 0 || cy - r > S) continue;
                const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
                g.addColorStop(0, corCentro);
                g.addColorStop(1, corBorda);
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    };

    // Camada 1: grandes manchas orgânicas (sol amarelo-oliva, verde-musgo sombreado, verde-folha e terra quente)
    const paletasManchas = [
        ['rgba(176, 186, 58, 0.34)', 'rgba(176, 186, 58, 0)'],
        ['rgba(52, 92, 42, 0.36)', 'rgba(52, 92, 42, 0)'],
        ['rgba(104, 146, 52, 0.30)', 'rgba(104, 146, 52, 0)'],
        ['rgba(148, 134, 58, 0.18)', 'rgba(148, 134, 58, 0)'],
    ];
    for (let i = 0; i < 48; i++) {
        const pal = paletasManchas[i % paletasManchas.length];
        desenharMancha(rand() * S, rand() * S, 18 + rand() * 36, pal[0], pal[1]);
    }

    // Camada 2: tufos médios para quebrar qualquer aspecto liso
    const paletasTufos = [
        ['rgba(190, 198, 72, 0.26)', 'rgba(190, 198, 72, 0)'],
        ['rgba(44, 80, 36, 0.28)', 'rgba(44, 80, 36, 0)'],
        ['rgba(122, 162, 58, 0.24)', 'rgba(122, 162, 58, 0)'],
    ];
    for (let i = 0; i < 95; i++) {
        const pal = paletasTufos[i % paletasTufos.length];
        desenharMancha(rand() * S, rand() * S, 6 + rand() * 13, pal[0], pal[1]);
    }

    // Camada 3: micro-fios de grama orgânicos (suaves, sem pixel art)
    const coresFios = [
        'rgba(202, 212, 86, 0.42)',
        'rgba(146, 182, 68, 0.40)',
        'rgba(62, 102, 44, 0.42)',
        'rgba(42, 72, 32, 0.38)',
        'rgba(168, 152, 72, 0.28)',
    ];
    ctx.lineCap = 'round';
    for (let i = 0; i < 1100; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const comp = 2.5 + rand() * 4.5;
        const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.3;
        const dx = Math.cos(ang) * comp;
        const dy = Math.sin(ang) * comp;
        ctx.strokeStyle = coresFios[Math.floor(rand() * coresFios.length)];
        ctx.lineWidth = 0.8 + rand() * 0.8;
        for (let ox = -S; ox <= S; ox += S) {
            for (let oy = -S; oy <= S; oy += S) {
                const x0 = x + ox;
                const y0 = y + oy;
                if (x0 < -8 || x0 > S + 8 || y0 < -8 || y0 > S + 8) continue;
                ctx.beginPath();
                ctx.moveTo(x0, y0);
                ctx.lineTo(x0 + dx, y0 + dy);
                ctx.stroke();
            }
        }
    }

    tex.update(true);

    const mat = new StandardMaterial('mat_grama_realista', scene);
    mat.diffuseTexture = tex;
    mat.diffuseColor = new Color3(0.68, 0.70, 0.66);
    mat.specularColor = Color3.Black();
    mat.freeze();
    return mat;
}

/**
 * Aplica escala de UV proporcional em metros reais para gramados (CreateGround ou CreateBox).
 */
export function aplicarUvGrama(mesh, largura, profundidade, tamanhoTile = 5.5) {
    const uv = mesh.getVerticesData(BABYLON.VertexBuffer.UVKind);
    if (!uv) return;
    const pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (!pos) return;
    for (let i = 0, p = 0; i < uv.length; i += 2, p += 3) {
        uv[i] = (pos[p] + largura * 0.5) / tamanhoTile;
        uv[i + 1] = (pos[p + 2] + profundidade * 0.5) / tamanhoTile;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uv);
}

export function criarCacheMobiliario(scene) {
    const { DynamicTexture, StandardMaterial, Texture, Color3 } = BABYLON;

    // Textura leve 128x128 de folhagem densa para as cercas vivas
    const S = 128;
    const texCerca = new DynamicTexture('cerca_viva_tex', { width: S, height: S }, scene, true);
    texCerca.wrapU = Texture.WRAP_ADDRESSMODE;
    texCerca.wrapV = Texture.WRAP_ADDRESSMODE;
    texCerca.anisotropicFilteringLevel = 1;
    const ctx = texCerca.getContext();
    let seed = 91823;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    ctx.fillStyle = '#4e7c3e';
    ctx.fillRect(0, 0, S, S);
    const coresFolha = ['#345c2c', '#487638', '#6a9944', '#8db34c', '#294a24'];
    for (let i = 0; i < 320; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const rx = 2.5 + rand() * 4.5;
        const ry = 2 + rand() * 3.5;
        const ang = rand() * Math.PI;
        ctx.fillStyle = coresFolha[Math.floor(rand() * coresFolha.length)];
        ctx.globalAlpha = 0.55;
        for (let ox = -S; ox <= S; ox += S) {
            for (let oy = -S; oy <= S; oy += S) {
                const cx = x + ox, cy = y + oy;
                if (cx < -8 || cx > S + 8 || cy < -8 || cy > S + 8) continue;
                ctx.beginPath();
                ctx.ellipse(cx, cy, rx, ry, ang, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.globalAlpha = 1;
    texCerca.update(true);

    const matCercaViva = new StandardMaterial('mat_mob_cerca_viva', scene);
    matCercaViva.diffuseTexture = texCerca;
    matCercaViva.diffuseColor = new Color3(0.66, 0.68, 0.64);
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
