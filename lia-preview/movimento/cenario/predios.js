// Prédios modulares padronizados e ultra-leves para mobile:
// - Visual minimalista (superfície limpa e uniforme com degradê suave de luz/AO e janelas simples)
// - Sem POM pesado (apenas Normal Map leve de perto -> só Albedo de longe)
// - Mesclagem de malhas estáticas por material (MergeMeshes) + freezeWorldMatrix() + material.freeze()
// - Ícones luminosos na ponta frontal com reflexo suave

export const PADRAO_ANDARES = Object.freeze({
    terreo: Object.freeze({ altura: 2.7, tipo: 'terreo', janelas: 2 }),
    padrao4: Object.freeze({ altura: 2.25, tipo: 'padrao4', janelas: 4 }),
    largo: Object.freeze({ altura: 2.25, tipo: 'largo', janelas: 3 }),
});

export const DISTANCIA_LOD_LONGE = 55;

const PALETAS = Object.freeze({
    escuro: Object.freeze({
        parede: '#2c313b',
        cantoAO: 'rgba(6, 8, 12, 0.26)',
        divisoriaAndar: 'rgba(10, 12, 18, 0.34)',
        janelaMoldura: '#191d25',
        vidroTopo: '#0c1017',
        vidroBase: '#141a24',
        soloAO1: 'rgba(6, 8, 12, 0.24)',
        soloAO2: 'rgba(4, 6, 10, 0.64)',
        tetoCor: '#262b34',
        aoBaseMin: 0.48,
        aoBaseGanho: 0.38,
        iconeCor: '#fff6df',
        iconeEmissivo: '#ffefc8',
        baseIcone: null,
    }),
    branco: Object.freeze({
        parede: '#bcc2cb',
        cantoAO: 'rgba(34, 40, 52, 0.20)',
        divisoriaAndar: 'rgba(60, 68, 82, 0.24)',
        janelaMoldura: '#6e7685',
        vidroTopo: '#18202d',
        vidroBase: '#232e40',
        soloAO1: 'rgba(26, 32, 42, 0.24)',
        soloAO2: 'rgba(14, 18, 26, 0.58)',
        tetoCor: '#b4bac3',
        aoBaseMin: 0.56,
        aoBaseGanho: 0.32,
        iconeCor: '#fff2cc',
        iconeEmissivo: '#ffdf8c',
        baseIcone: '#2c313b',
    }),
});

/**
 * Calcula a posição (x, z) de um novo módulo para encaixá-lo perfeitamente
 * ao lado de um prédio de referência, sem frestas nem sobreposição.
 */
export function encaixarPredio(referencia, novo, lado, alinhamento = 'centro', folga = 0) {
    let x = referencia.x;
    let z = referencia.z;
    const fator = alinhamento === 'inicio' ? -1 : alinhamento === 'fim' ? 1 : 0;

    if (lado === 'leste' || lado === 'oeste') {
        const sinal = lado === 'leste' ? 1 : -1;
        x = referencia.x + sinal * (referencia.w * 0.5 + novo.w * 0.5 + folga);
        z = referencia.z + fator * ((referencia.d - novo.d) * 0.5);
    } else {
        const sinal = lado === 'norte' ? 1 : -1;
        z = referencia.z + sinal * (referencia.d * 0.5 + novo.d * 0.5 + folga);
        x = referencia.x + fator * ((referencia.w - novo.w) * 0.5);
    }
    return { x, z };
}

function clampByte(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Gera texturas minimalistas leves (256x128: 4x menos memória/banda no celular):
 * - Albedo limpo em cor uniforme com janelas retangulares simples e AO suave
 * - Normal Map sutil apenas para dar o rebaixo limpo das janelas (sem POM)
 */
function criarConjuntoTexturas(scene, tema, tipo) {
    const p = PALETAS[tema] || PALETAS.escuro;
    const W = 256;
    const H = 128;

    const albedoTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_albedo`, { width: W, height: H }, scene, true);
    const bumpTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_bump`, { width: W, height: H }, scene, true);
    const specTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_spec`, { width: W, height: H }, scene, true);

    const maxAniso = Math.min(4, scene.getEngine().getCaps().maxAnisotropy || 1);
    for (const tex of [albedoTex, bumpTex, specTex]) {
        tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
        tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
        tex.anisotropicFilteringLevel = maxAniso;
    }

    const altura = new Float32Array(W * H);
    altura.fill(0.82);

    const ctxA = albedoTex.getContext();
    const ctxS = specTex.getContext();
    ctxS.fillStyle = '#000000';
    ctxS.fillRect(0, 0, W, H);

    // Superfície limpa e uniforme (estilo minimalista do print)
    ctxA.fillStyle = p.parede;
    ctxA.fillRect(0, 0, W, H);

    // Linha bem discreta separando o andar
    ctxA.fillStyle = p.divisoriaAndar;
    ctxA.fillRect(0, 0, W, 3);

    // AO bem suave nas quinas verticais
    const cantoEsq = ctxA.createLinearGradient(0, 0, 14, 0);
    cantoEsq.addColorStop(0, p.cantoAO);
    cantoEsq.addColorStop(1, 'rgba(0,0,0,0)');
    ctxA.fillStyle = cantoEsq;
    ctxA.fillRect(0, 0, 14, H);

    const cantoDir = ctxA.createLinearGradient(W - 14, 0, W, 0);
    cantoDir.addColorStop(0, 'rgba(0,0,0,0)');
    cantoDir.addColorStop(1, p.cantoAO);
    ctxA.fillStyle = cantoDir;
    ctxA.fillRect(W - 14, 0, 14, H);

    function marcarRebaixo(x0, y0, w, h, valor = 0.25) {
        const ix0 = Math.max(0, Math.floor(x0));
        const iy0 = Math.max(0, Math.floor(y0));
        const ix1 = Math.min(W, Math.ceil(x0 + w));
        const iy1 = Math.min(H, Math.ceil(y0 + h));
        for (let y = iy0; y < iy1; y++) {
            const dy = Math.min(y - iy0, iy1 - 1 - y);
            for (let x = ix0; x < ix1; x++) {
                const dx = Math.min(x - ix0, ix1 - 1 - x);
                const t = Math.min(1, Math.min(dx, dy) / 3);
                const atual = altura[y * W + x];
                altura[y * W + x] = atual + (valor - atual) * t;
            }
        }
    }

    function desenharJanelaSimples(x, y, w, h) {
        ctxA.fillStyle = p.janelaMoldura;
        ctxA.fillRect(x - 1, y - 1, w + 2, h + 2);

        const grad = ctxA.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, p.vidroTopo);
        grad.addColorStop(1, p.vidroBase);
        ctxA.fillStyle = grad;
        ctxA.fillRect(x, y, w, h);

        // Máscara especular/reflexo exclusiva dos vidros (parede de concreto fica 0 = fosca)
        const sGrad = ctxS.createLinearGradient(x, y, x, y + h);
        sGrad.addColorStop(0.0, '#ffffff');
        sGrad.addColorStop(0.65, '#d6d6d6');
        sGrad.addColorStop(1.0, '#787878');
        ctxS.fillStyle = sGrad;
        ctxS.fillRect(x, y, w, h);

        marcarRebaixo(x - 1, y - 1, w + 2, h + 2, 0.25);
    }

    if (tipo === 'padrao4') {
        const colunas = 4;
        const margemX = 18;
        const espaco = 14;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            desenharJanelaSimples(margemX + i * (largJanela + espaco), 24, largJanela, 78);
        }
    } else if (tipo === 'largo') {
        const colunas = 3;
        const margemX = 16;
        const espaco = 12;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            desenharJanelaSimples(margemX + i * (largJanela + espaco), 24, largJanela, 78);
        }
    } else if (tipo === 'terreo') {
        // Duas janelas simples laterais + entrada retangular limpa ao centro
        desenharJanelaSimples(16, 30, 56, 66);
        desenharJanelaSimples(W - 72, 30, 56, 66);

        const portaW = 64;
        const portaX = (W - portaW) * 0.5;
        const portaY = 28;
        desenharJanelaSimples(portaX, portaY, portaW, H - portaY);

        // Degradê suave de contato com o asfalto na base do térreo
        const baseSolo = ctxA.createLinearGradient(0, H - 56, 0, H);
        baseSolo.addColorStop(0.0, 'rgba(0,0,0,0)');
        baseSolo.addColorStop(0.55, p.soloAO1);
        baseSolo.addColorStop(1.0, p.soloAO2);
        ctxA.fillStyle = baseSolo;
        ctxA.fillRect(0, H - 56, W, 56);
    }

    // Normal Map leve para profundidade limpa das janelas (sem POM)
    const ctxB = bumpTex.getContext();
    const imgB = ctxB.createImageData(W, H);
    const forcaNormal = 3.2;
    for (let y = 0; y < H; y++) {
        const ym = Math.max(0, y - 1);
        const yp = Math.min(H - 1, y + 1);
        for (let x = 0; x < W; x++) {
            const xm = (x - 1 + W) % W;
            const xp = (x + 1) % W;
            const dX = (altura[y * W + xp] - altura[y * W + xm]) * forcaNormal;
            const dY = (altura[yp * W + x] - altura[ym * W + x]) * forcaNormal;
            const invLen = 1 / Math.hypot(-dX, -dY, 1);
            const idx = (y * W + x) * 4;
            imgB.data[idx] = clampByte((-dX * invLen * 0.5 + 0.5) * 255);
            imgB.data[idx + 1] = clampByte((-dY * invLen * 0.5 + 0.5) * 255);
            imgB.data[idx + 2] = clampByte((invLen * 0.5 + 0.5) * 255);
            imgB.data[idx + 3] = 255;
        }
    }
    ctxB.putImageData(imgB, 0, 0);

    albedoTex.update(true);
    bumpTex.update(true);
    specTex.update(true);

    return { albedoTex, bumpTex, specTex };
}

/**
 * Materiais ultra-leves (sem POM):
 * - perto (0-30m): Albedo + Normal Map sutil + máscara especular/reflexo exclusiva dos vidros
 * - longe (>30m): Apenas Albedo (zero bump, zero specular)
 * Ambos congelados via material.freeze() após criação.
 */
function criarMateriaisAndar(scene, tema, tipo) {
    const { albedoTex, bumpTex, specTex } = criarConjuntoTexturas(scene, tema, tipo);
    const { StandardMaterial, Color3 } = BABYLON;

    const perto = new StandardMaterial(`mat_predio_${tema}_${tipo}_perto`, scene);
    perto.diffuseTexture = albedoTex;
    perto.bumpTexture = bumpTex;
    perto.bumpTexture.level = 0.65;
    perto.specularTexture = specTex;
    perto.emissiveTexture = specTex;
    perto.specularColor = new Color3(0.18, 0.20, 0.24);
    perto.specularPower = 22;
    perto.emissiveColor = Color3.Black();
    perto.freeze();

    const longe = new StandardMaterial(`mat_predio_${tema}_${tipo}_longe`, scene);
    longe.diffuseTexture = albedoTex;
    longe.emissiveTexture = specTex;
    longe.specularColor = new Color3(0.18, 0.20, 0.24);
    longe.specularPower = 22;
    longe.emissiveColor = Color3.Black();
    longe.freeze();

    return { perto, longe };
}

/**
 * Atualiza o reflexo quente do pôr do sol exclusivamente nos vidros dos prédios
 * (descongela -> atualiza -> recongela apenas quando o controle muda, custo ~0 FPS).
 */
export function atualizarReflexoVidrosPredios(scene, intensidade = 0, corHex = '#ff9838') {
    if (!scene || !scene.materials) return;
    const { Color3 } = BABYLON;
    const f = Math.max(0, Math.min(1, intensidade));
    const corSol = Color3.FromHexString(corHex);

    for (let i = 0; i < scene.materials.length; i++) {
        const mat = scene.materials[i];
        if (!mat || !mat.name || !mat.name.startsWith('mat_predio_')) continue;
        if (!mat.name.endsWith('_perto') && !mat.name.endsWith('_longe')) continue;
        const estavaCongelado = mat.isFrozen;
        if (estavaCongelado) mat.unfreeze();

        mat.specularColor.set(
            0.18 + (corSol.r * 1.15 - 0.18) * f,
            0.20 + (corSol.g * 1.05 - 0.20) * f,
            0.24 + (corSol.b * 0.90 - 0.24) * f
        );
        mat.specularPower = 22 - f * 8;
        mat.emissiveColor.set(
            corSol.r * 0.28 * f,
            corSol.g * 0.22 * f,
            corSol.b * 0.14 * f
        );

        if (estavaCongelado) mat.freeze();
    }
}

function criarMateriaisCobertura(scene, tema, glowMat) {
    const p = PALETAS[tema] || PALETAS.escuro;
    const { StandardMaterial, Color3 } = BABYLON;

    const teto = new StandardMaterial(`mat_predio_${tema}_teto`, scene);
    teto.diffuseColor = Color3.FromHexString(p.tetoCor);
    teto.specularColor = new Color3(0.06, 0.07, 0.09);
    teto.specularPower = 22;
    teto.emissiveColor = Color3.Black();
    teto.freeze();

    const rodape = new StandardMaterial(`mat_predio_${tema}_rodape`, scene);
    rodape.diffuseColor = Color3.FromHexString(tema === 'branco' ? '#8c93a0' : '#1d222a');
    rodape.specularColor = new Color3(0.05, 0.06, 0.08);
    rodape.specularPower = 20;
    rodape.emissiveColor = Color3.Black();
    rodape.freeze();

    const iconeMat = new StandardMaterial(`mat_predio_${tema}_icone_luz`, scene);
    iconeMat.diffuseColor = Color3.FromHexString(p.iconeCor);
    iconeMat.emissiveColor = Color3.FromHexString(p.iconeEmissivo);
    iconeMat.specularColor = Color3.Black();
    iconeMat.disableLighting = true;
    iconeMat.freeze();

    let baseIconeMat = null;
    if (p.baseIcone) {
        baseIconeMat = new StandardMaterial(`mat_predio_${tema}_icone_base`, scene);
        baseIconeMat.diffuseColor = Color3.FromHexString(p.baseIcone);
        baseIconeMat.specularColor = Color3.Black();
        baseIconeMat.freeze();
    }

    return { teto, rodape, iconeMat, baseIconeMat, glowMat };
}

function criarMaterialGlowCompartilhado(scene) {
    const { StandardMaterial, DynamicTexture } = BABYLON;
    const glowTex = new DynamicTexture('predio_icone_reflexo_tex', 128, scene, true);
    const ctx = glowTex.getContext();
    const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 63);
    grad.addColorStop(0.0, 'rgba(255, 228, 165, 0.85)');
    grad.addColorStop(0.35, 'rgba(255, 206, 122, 0.42)');
    grad.addColorStop(0.70, 'rgba(240, 178, 96, 0.12)');
    grad.addColorStop(1.0, 'rgba(240, 178, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    glowTex.hasAlpha = true;
    glowTex.update(true);

    const glowMat = new StandardMaterial('mat_predio_icone_reflexo', scene);
    glowMat.diffuseTexture = glowTex;
    glowMat.emissiveTexture = glowTex;
    glowMat.useAlphaFromDiffuseTexture = true;
    glowMat.disableLighting = true;
    glowMat.backFaceCulling = false;
    glowMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
    glowMat.zOffset = -2;
    glowMat.freeze();
    return glowMat;
}

/**
 * Aplica degradê vertical contínuo de AO nas cores de vértice (escuro na base, claro no topo).
 */
function aplicarGradienteVerticalAO(mesh, yBase, yTopo, alturaTotal, paleta) {
    const posicoes = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (!posicoes) return;
    const alturaAndar = yTopo - yBase;
    const cores = new Float32Array((posicoes.length / 3) * 4);
    for (let i = 0, c = 0; i < posicoes.length; i += 3, c += 4) {
        const yLocal = posicoes[i + 1];
        const yMundo = yBase + (yLocal + alturaAndar * 0.5);
        const tSolo = Math.min(1, Math.max(0, yMundo / 3.4));
        const fatorSolo = paleta.aoBaseMin + paleta.aoBaseGanho * (tSolo * (2 - tSolo));
        const tAltura = alturaTotal > 0 ? Math.min(1, Math.max(0, yMundo / alturaTotal)) : 1;
        const tom = Math.min(1, fatorSolo + (1 - paleta.aoBaseMin - paleta.aoBaseGanho) * tAltura);
        cores[c] = tom;
        cores[c + 1] = tom;
        cores[c + 2] = tom;
        cores[c + 3] = 1;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind, cores);
}

/**
 * Coleta peças de um ícone 3D minimalista posicionado na ponta frontal do prédio
 * para serem mescladas em 1 única malha por material ao final da montagem.
 */
function coletarIconeCobertura(scene, tipo, frente, spec, yTopo, materiais, grupos) {
    const { MeshBuilder, Vector3 } = BABYLON;
    const { x, z, w: largura, d: profundidade } = spec;

    const recuoBorda = 0.32;
    let posX = x;
    let posZ = z;
    let rotY = 0;
    let larguraFrente = largura;

    if (frente === 'norte') {
        posZ = z + (profundidade * 0.5 - recuoBorda);
        rotY = Math.PI;
    } else if (frente === 'leste') {
        posX = x + (largura * 0.5 - recuoBorda);
        rotY = -Math.PI * 0.5;
        larguraFrente = profundidade;
    } else if (frente === 'oeste') {
        posX = x - (largura * 0.5 - recuoBorda);
        rotY = Math.PI * 0.5;
        larguraFrente = profundidade;
    } else {
        posZ = z - (profundidade * 0.5 - recuoBorda);
        rotY = 0;
    }

    const ancora = new BABYLON.TransformNode(`ancora_icone_${spec.nome}`, scene);
    ancora.position.set(posX, yTopo, posZ);
    ancora.rotation.y = rotY;

    const escala = Math.min(1.18, Math.max(0.82, Math.min(largura, profundidade) / 3.5));

    function prepararParaMerge(mesh, lista) {
        mesh.parent = ancora;
        mesh.computeWorldMatrix(true);
        mesh.bakeCurrentTransformIntoVertices();
        mesh.parent = null;
        lista.push(mesh);
    }

    if (materiais.baseIconeMat) {
        const plinto = MeshBuilder.CreateBox('icone_plinto', {
            width: 1.05 * escala,
            height: 0.10 * escala,
            depth: 0.34 * escala,
        }, scene);
        plinto.position.y = 0.05 * escala;
        prepararParaMerge(plinto, grupos.get(materiais.baseIconeMat));
    }

    const pecas = [];
    if (tipo === 'fone') {
        const pontosArco = [];
        for (let i = 0; i <= 10; i++) {
            const ang = (i / 10) * Math.PI;
            pontosArco.push(new Vector3(Math.cos(ang) * 0.46 * escala, 0.56 * escala + Math.sin(ang) * 0.48 * escala, 0));
        }
        pecas.push(MeshBuilder.CreateTube('icone_fone_haste', {
            path: pontosArco,
            radius: 0.068 * escala,
            tessellation: 8,
            cap: BABYLON.Mesh.CAP_ALL,
        }, scene));

        for (const lado of [-1, 1]) {
            const concha = MeshBuilder.CreateCylinder(`icone_fone_concha_${lado}`, {
                diameter: 0.35 * escala,
                height: 0.20 * escala,
                tessellation: 10,
            }, scene);
            concha.rotation.z = Math.PI * 0.5;
            concha.position.set(lado * 0.44 * escala, 0.46 * escala, 0);
            pecas.push(concha);
        }

        const suporte = MeshBuilder.CreateCylinder('icone_fone_base', {
            diameter: 0.06 * escala,
            height: 0.30 * escala,
            tessellation: 6,
        }, scene);
        suporte.position.set(0, 0.16 * escala, 0);
        pecas.push(suporte);
    } else if (tipo === 'balao') {
        const corpo = MeshBuilder.CreateBox('icone_balao_corpo', {
            width: 0.98 * escala,
            height: 0.64 * escala,
            depth: 0.18 * escala,
        }, scene);
        corpo.position.y = 0.64 * escala;
        pecas.push(corpo);

        const ponta = MeshBuilder.CreateBox('icone_balao_ponta', {
            width: 0.24 * escala,
            height: 0.24 * escala,
            depth: 0.16 * escala,
        }, scene);
        ponta.position.set(-0.22 * escala, 0.30 * escala, 0);
        ponta.rotation.z = Math.PI * 0.25;
        pecas.push(ponta);
    } else if (tipo === 'grafico') {
        const alturas = [0.36, 0.58, 0.86];
        alturas.forEach((h, idx) => {
            const barra = MeshBuilder.CreateBox(`icone_graf_${idx}`, {
                width: 0.23 * escala,
                height: h * escala,
                depth: 0.18 * escala,
            }, scene);
            barra.position.set((idx - 1) * 0.31 * escala, (0.14 + h * 0.5) * escala, 0);
            pecas.push(barra);
        });
    } else {
        const cubo = MeshBuilder.CreateBox('icone_emblema', { size: 0.58 * escala }, scene);
        cubo.position.y = 0.56 * escala;
        cubo.rotation.y = Math.PI * 0.25;
        pecas.push(cubo);
    }

    const listaIcone = grupos.get(materiais.iconeMat);
    for (const p of pecas) prepararParaMerge(p, listaIcone);

    const listaGlow = grupos.get(materiais.glowMat);
    const reflexoTeto = MeshBuilder.CreateGround('icone_reflexo_teto', {
        width: Math.min(larguraFrente - 0.3, 2.5 * escala),
        height: Math.min(1.8 * escala, Math.min(largura, profundidade) * 0.55),
    }, scene);
    reflexoTeto.position.set(0, 0.025, 0.42 * escala);
    prepararParaMerge(reflexoTeto, listaGlow);

    const reflexoBorda = MeshBuilder.CreatePlane('icone_reflexo_borda', {
        width: Math.min(larguraFrente * 0.86, 2.8 * escala),
        height: 1.10 * escala,
    }, scene);
    reflexoBorda.position.set(0, -0.34 * escala, -(recuoBorda + 0.04));
    prepararParaMerge(reflexoBorda, listaGlow);

    ancora.dispose();
}

function prepararRodapes(specs) {
    const saliencia = 0.10;
    const meiaJunta = 0.001;
    const bases = specs.map(({ x, z, w, d }) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 }));
    const rodapes = bases.map(({ minX, maxX, minZ, maxZ }) => ({
        minX: minX - saliencia, maxX: maxX + saliencia,
        minZ: minZ - saliencia, maxZ: maxZ + saliencia,
    }));

    for (let i = 0; i < specs.length; i++) {
        for (let j = i + 1; j < specs.length; j++) {
            const a = bases[i];
            const b = bases[j];
            const sobreX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
            const sobreZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
            if (sobreX <= -2 * saliencia || sobreZ <= -2 * saliencia) continue;

            // Particiona os volumes na junta entre os prédios. Só o lado em
            // contato perde a saliência; as demais faces mantêm o acabamento.
            const separarEmX = sobreX < sobreZ;
            const max = separarEmX ? 'maxX' : 'maxZ';
            const min = separarEmX ? 'minX' : 'minZ';
            const primeiro = a[min] <= b[min] ? i : j;
            const segundo = primeiro === i ? j : i;
            const junta = (bases[primeiro][max] + bases[segundo][min]) / 2;
            rodapes[primeiro][max] = Math.min(rodapes[primeiro][max], junta - meiaJunta);
            rodapes[segundo][min] = Math.max(rodapes[segundo][min], junta + meiaJunta);
        }
    }
    return rodapes;
}

/**
 * Monta um grupo/quarteirão de prédios modulares e MESCLA todas as malhas estáticas
 * que compartilham o mesmo material (reduzindo dezenas de draw calls para ~10 no total),
 * além de congelar matrizes (freezeWorldMatrix) e aplicar LOD por grupo.
 */
export function criarBlocoPredios(scene, specs, cacheTemas) {
    const { Mesh, MeshBuilder, Vector4 } = BABYLON;
    const faceUV = [
        new Vector4(0, 0, 1, 1),
        new Vector4(0, 0, 1, 1),
        new Vector4(0, 0, 1, 1),
        new Vector4(0, 0, 1, 1),
        new Vector4(0, 0, 0.01, 0.01),
        new Vector4(0, 0, 0.01, 0.01),
    ];

    // Mapeia material -> { listas de malhas, materialLonge, projetaSombra }
    const grupos = new Map();
    const metaGrupo = new Map();

    function registrarGrupo(matPerto, matLonge, projetaSombra) {
        if (!grupos.has(matPerto)) {
            grupos.set(matPerto, []);
            metaGrupo.set(matPerto, { matLonge, projetaSombra });
        }
        return grupos.get(matPerto);
    }

    for (const tema of ['escuro', 'branco']) {
        const ct = cacheTemas[tema];
        for (const tipo of ['terreo', 'padrao4', 'largo']) {
            registrarGrupo(ct.andares[tipo].perto, ct.andares[tipo].longe, true);
        }
        registrarGrupo(ct.cobertura.teto, null, true);
        registrarGrupo(ct.cobertura.rodape, null, true);
        registrarGrupo(ct.cobertura.iconeMat, null, false);
        if (ct.cobertura.baseIconeMat) registrarGrupo(ct.cobertura.baseIconeMat, null, false);
        registrarGrupo(ct.cobertura.glowMat, null, false);
    }

    const colisores = [];
    const dadosPredios = [];

    const rodapes = prepararRodapes(specs);
    for (const [indice, spec] of specs.entries()) {
        const tema = spec.tema === 'branco' ? 'branco' : 'escuro';
        const paleta = PALETAS[tema];
        const ct = cacheTemas[tema];

        const alturaCobertura = 0.22;
        const alturaCorpo = spec.andares.reduce(
            (soma, chave) => soma + (PADRAO_ANDARES[chave] || PADRAO_ANDARES.padrao4).altura,
            0
        );
        const alturaTotal = alturaCorpo + alturaCobertura;

        // Rodapé arquitetônico saliente em volta da base do prédio (dá acabamento de chão)
        const alturaRodape = 0.42;
        const { minX, maxX, minZ, maxZ } = rodapes[indice];
        const rodape = MeshBuilder.CreateBox(`${spec.nome}_rodape`, {
            width: maxX - minX,
            height: alturaRodape,
            depth: maxZ - minZ,
        }, scene);
        rodape.position.set((minX + maxX) / 2, alturaRodape / 2, (minZ + maxZ) / 2);
        grupos.get(ct.cobertura.rodape).push(rodape);

        let yAtual = 0;
        for (const chaveAndar of spec.andares) {
            const padrao = PADRAO_ANDARES[chaveAndar] || PADRAO_ANDARES.padrao4;
            const yTopo = yAtual + padrao.altura;
            const box = MeshBuilder.CreateBox(`${spec.nome}_${padrao.tipo}`, {
                width: spec.w,
                height: padrao.altura,
                depth: spec.d,
                faceUV,
            }, scene);
            box.position.set(spec.x, yAtual + padrao.altura * 0.5, spec.z);
            aplicarGradienteVerticalAO(box, yAtual, yTopo, alturaTotal, paleta);
            grupos.get(ct.andares[padrao.tipo].perto).push(box);
            yAtual = yTopo;
        }

        const teto = MeshBuilder.CreateBox(`${spec.nome}_teto`, {
            width: spec.w + 0.06,
            height: alturaCobertura,
            depth: spec.d + 0.06,
        }, scene);
        teto.position.set(spec.x, yAtual + alturaCobertura * 0.5, spec.z);
        grupos.get(ct.cobertura.teto).push(teto);

        if (spec.icone) {
            coletarIconeCobertura(scene, spec.icone, spec.frente || 'sul', spec, alturaTotal, ct.cobertura, grupos);
        }

        // Caixa única invisível por prédio para colisão de câmera e raycast rápido
        const colisor = MeshBuilder.CreateBox(`${spec.nome}_colisor`, {
            width: spec.w,
            height: alturaTotal,
            depth: spec.d,
        }, scene);
        colisor.position.set(spec.x, alturaTotal * 0.5, spec.z);
        colisor.isVisible = false;
        colisor.isPickable = true;
        colisor.freezeWorldMatrix();
        colisores.push(colisor);

        dadosPredios.push({ x: spec.x, z: spec.z, w: spec.w, d: spec.d, height: alturaTotal });
    }

    // Mescla todas as malhas de cada material em 1 única malha estática congelada
    const malhasComSombra = [];
    const todasMalhas = [];

    for (const [matPerto, lista] of grupos.entries()) {
        if (!lista.length) continue;
        const { matLonge, projetaSombra } = metaGrupo.get(matPerto);
        const mesclada = Mesh.MergeMeshes(lista, true, true, undefined, false, false);
        if (!mesclada) continue;
        mesclada.name = `bloco_${matPerto.name}`;
        mesclada.material = matPerto;
        mesclada.isPickable = false;
        mesclada.freezeWorldMatrix();
        mesclada.doNotSyncBoundingInfo = true;

        if (matLonge) {
            const lodLonge = mesclada.clone(`${mesclada.name}_longe`);
            lodLonge.material = matLonge;
            lodLonge.isPickable = false;
            lodLonge.receiveShadows = projetaSombra;
            lodLonge.freezeWorldMatrix();
            lodLonge.doNotSyncBoundingInfo = true;
            mesclada.addLODLevel(DISTANCIA_LOD_LONGE, lodLonge);
        }

        todasMalhas.push(mesclada);
        if (projetaSombra) malhasComSombra.push(mesclada);
    }

    return { colisores, dadosPredios, malhasComSombra, todasMalhas };
}

export function criarCachePredios(scene) {
    const glowMat = criarMaterialGlowCompartilhado(scene);
    const cacheTemas = {};
    for (const tema of ['escuro', 'branco']) {
        cacheTemas[tema] = {
            andares: {
                terreo: criarMateriaisAndar(scene, tema, 'terreo'),
                padrao4: criarMateriaisAndar(scene, tema, 'padrao4'),
                largo: criarMateriaisAndar(scene, tema, 'largo'),
            },
            cobertura: criarMateriaisCobertura(scene, tema, glowMat),
        };
    }
    return cacheTemas;
}

/**
 * Cria os prédios de teste no playground (4 grafite + 3 brancos), todos mesclados por material.
 */
export function criarPrediosPlayground(scene, { buildingData, cameraObstacleMeshes, sombras }) {
    const cacheTemas = criarCachePredios(scene);

    // === PRÉDIOS ESCUROS (GRAFITE) ===
    const specMusica = {
        nome: 'predioMusica',
        tema: 'escuro',
        x: -8.6,
        z: 6.2,
        w: 3.6,
        d: 3.6,
        andares: ['terreo', 'padrao4', 'padrao4', 'padrao4'],
        icone: 'fone',
        frente: 'sul',
    };

    const specGaleria = {
        nome: 'predioGaleria',
        tema: 'escuro',
        x: -8.2,
        z: -5.4,
        w: 5.6,
        d: 3.6,
        andares: ['terreo', 'largo'],
        icone: 'balao',
        frente: 'leste',
    };

    const specTorreLeste = {
        nome: 'predioTorreLeste',
        tema: 'escuro',
        x: 8.6,
        z: 5.2,
        w: 3.8,
        d: 3.8,
        andares: ['terreo', 'padrao4', 'padrao4'],
        icone: 'grafico',
        frente: 'oeste',
    };

    const dimAnexo = { w: 3.8, d: 5.0 };
    const posAnexo = encaixarPredio(specTorreLeste, dimAnexo, 'sul', 'centro');
    const specAnexoLeste = {
        nome: 'predioAnexoLeste',
        tema: 'escuro',
        x: posAnexo.x,
        z: posAnexo.z,
        w: dimAnexo.w,
        d: dimAnexo.d,
        andares: ['terreo', 'largo'],
        icone: 'fone',
        frente: 'oeste',
    };

    // === PRÉDIOS BRANCOS (OFF-WHITE MINIMALISTA) ===
    const specBrancoNorte = {
        nome: 'predioBrancoNorte',
        tema: 'branco',
        x: -2.0,
        z: 10.6,
        w: 3.6,
        d: 3.4,
        andares: ['terreo', 'padrao4', 'padrao4'],
        icone: 'fone',
        frente: 'sul',
    };

    const dimBrancoAnexo = { w: 4.8, d: 3.4 };
    const posBrancoAnexo = encaixarPredio(specBrancoNorte, dimBrancoAnexo, 'leste', 'centro');
    const specBrancoAnexo = {
        nome: 'predioBrancoAnexo',
        tema: 'branco',
        x: posBrancoAnexo.x,
        z: posBrancoAnexo.z,
        w: dimBrancoAnexo.w,
        d: dimBrancoAnexo.d,
        andares: ['terreo', 'largo'],
        icone: 'balao',
        frente: 'sul',
    };

    const specBrancoSul = {
        nome: 'predioBrancoSul',
        tema: 'branco',
        x: 7.4,
        z: -6.4,
        w: 3.8,
        d: 3.6,
        andares: ['terreo', 'padrao4', 'padrao4'],
        icone: 'grafico',
        frente: 'oeste',
    };

    const specs = [
        specMusica,
        specGaleria,
        specTorreLeste,
        specAnexoLeste,
        specBrancoNorte,
        specBrancoAnexo,
        specBrancoSul,
    ];

    const bloco = criarBlocoPredios(scene, specs, cacheTemas);
    for (const dados of bloco.dadosPredios) buildingData.push(dados);
    for (const colisor of bloco.colisores) cameraObstacleMeshes.push(colisor);
    sombras?.registrar(bloco.malhasComSombra, true);

    return {
        bloco,
        cacheTemas,
        criarBloco: (listaSpecs) => criarBlocoPredios(scene, listaSpecs, cacheTemas),
    };
}
