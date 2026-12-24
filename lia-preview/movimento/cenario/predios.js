// Prédios modulares padronizados (estilo cidade utópica monocromática)
// com temas 'escuro' (grafite) e 'branco' (off-white arquitetônico sem estourar),
// Shader/Material LOD em 3 níveis (Perto: POM + Normal + Specular, Médio: Normal sem POM, Longe: só Albedo),
// degradê vertical de oclusão ambiente (AO) da base ao topo, encaixe lateral e ícones luminosos na ponta frontal.

export const PADRAO_ANDARES = Object.freeze({
    terreo: Object.freeze({ altura: 2.7, tipo: 'terreo', janelas: 2 }),
    padrao4: Object.freeze({ altura: 2.25, tipo: 'padrao4', janelas: 4 }),
    largo: Object.freeze({ altura: 2.25, tipo: 'largo', janelas: 3 }),
});

export const DISTANCIA_LOD_MEDIO = 20;
export const DISTANCIA_LOD_LONGE = 50;

const PALETAS = Object.freeze({
    escuro: Object.freeze({
        baseTopo: '#363b45',
        baseSombraLaje: '#22262f',
        baseMeio: '#2c313b',
        baseBaixo: '#242932',
        baseJunta: '#1a1e26',
        cantoAO: 'rgba(5, 7, 11, 0.34)',
        laje: '#3c424e',
        lajeSombra: 'rgba(4, 6, 10, 0.62)',
        lajeBase: '#1b1f27',
        juntaPainel: 'rgba(10, 12, 16, 0.25)',
        janelaAO: 'rgba(4, 5, 8, 0.72)',
        janelaMoldura: '#14171e',
        vidro0: '#090c12',
        vidro1: '#131924',
        vidro2: '#0d121b',
        vidro3: '#07090f',
        vidroReflexo: 'rgba(150, 175, 210, 0.14)',
        vidroSombraTopo: 'rgba(0, 0, 0, 0.65)',
        peitoril: '#3c424e',
        divisoriaLarga: '#262b35',
        marquise: '#474e5c',
        hall0: '#0c1018',
        hall1: '#151b26',
        hall2: '#12151c',
        portaLinha: 'rgba(180, 198, 224, 0.20)',
        portaCentro: '#222834',
        soloAO1: 'rgba(6, 8, 12, 0.28)',
        soloAO2: 'rgba(4, 6, 10, 0.68)',
        specParede: 'rgb(34, 38, 46)',
        specVidro: 'rgb(125, 140, 165)',
        specPorta: 'rgb(135, 150, 175)',
        tetoCor: '#282d36',
        aoBaseMin: 0.46,
        aoBaseGanho: 0.40,
        iconeCor: '#fff6df',
        iconeEmissivo: '#ffefc8',
        baseIcone: null,
    }),
    // Off-white arquitetônico controlado (nunca estoura sob o sol e mantém alto contraste com as janelas)
    branco: Object.freeze({
        baseTopo: '#c6cbd3',
        baseSombraLaje: '#9aa1ad',
        baseMeio: '#b9bfc8',
        baseBaixo: '#aeb5bf',
        baseJunta: '#8d94a1',
        cantoAO: 'rgba(32, 38, 50, 0.24)',
        laje: '#cfd4dc',
        lajeSombra: 'rgba(38, 44, 56, 0.40)',
        lajeBase: '#959ca8',
        juntaPainel: 'rgba(48, 56, 68, 0.22)',
        janelaAO: 'rgba(24, 30, 42, 0.52)',
        janelaMoldura: '#5c6472',
        vidro0: '#161d29',
        vidro1: '#232e40',
        vidro2: '#1b2433',
        vidro3: '#101620',
        vidroReflexo: 'rgba(205, 222, 245, 0.20)',
        vidroSombraTopo: 'rgba(8, 12, 20, 0.58)',
        peitoril: '#d6dbe2',
        divisoriaLarga: '#7b8391',
        marquise: '#d4d9e0',
        hall0: '#171e2a',
        hall1: '#252f40',
        hall2: '#1d2430',
        portaLinha: 'rgba(215, 226, 242, 0.28)',
        portaCentro: '#6c7482',
        soloAO1: 'rgba(26, 32, 42, 0.26)',
        soloAO2: 'rgba(14, 18, 26, 0.62)',
        specParede: 'rgb(28, 30, 36)',
        specVidro: 'rgb(145, 160, 185)',
        specPorta: 'rgb(155, 170, 195)',
        tetoCor: '#b5bbc4',
        aoBaseMin: 0.54,
        aoBaseGanho: 0.34,
        iconeCor: '#fff2cc',
        iconeEmissivo: '#ffdf8c',
        baseIcone: '#2c313b',
    }),
});

/**
 * Calcula a posição (x, z) de um novo módulo para encaixá-lo perfeitamente
 * ao lado de um prédio de referência, sem frestas nem sobreposição.
 *
 * @param {{x:number, z:number, w:number, d:number}} referencia
 * @param {{w:number, d:number}} novo
 * @param {'leste'|'oeste'|'norte'|'sul'} lado
 * @param {'inicio'|'centro'|'fim'} [alinhamento='centro']
 * @param {number} [folga=0]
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
 * Gera texturas procedurais compartilhadas (Albedo + Baked AO, Normal + Height p/ POM,
 * e Specular Map p/ reflexo seletivo nos vidros) para cada combinação de tema e padrão de andar.
 */
function criarConjuntoTexturas(scene, tema, tipo) {
    const p = PALETAS[tema] || PALETAS.escuro;
    const W = 512;
    const H = 256;

    const albedoTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_albedo`, { width: W, height: H }, scene, true);
    const bumpTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_bump`, { width: W, height: H }, scene, true);
    const specTex = new BABYLON.DynamicTexture(`fachada_${tema}_${tipo}_spec`, { width: W, height: H }, scene, true);

    const maxAniso = Math.min(8, scene.getEngine().getCaps().maxAnisotropy || 1);
    for (const tex of [albedoTex, bumpTex, specTex]) {
        tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
        tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
        tex.anisotropicFilteringLevel = maxAniso;
    }

    // Mapa de altura em [0..1] para gerar Normal Map preciso + canal Alpha do POM
    const altura = new Float32Array(W * H);
    altura.fill(0.76);

    const ctxA = albedoTex.getContext();
    const ctxS = specTex.getContext();

    // Base arquitetônica com gradiente vertical suave (mais escuro na base de cada andar)
    const baseGrad = ctxA.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0.0, p.baseTopo);
    baseGrad.addColorStop(0.11, p.baseSombraLaje);
    baseGrad.addColorStop(0.50, p.baseMeio);
    baseGrad.addColorStop(0.90, p.baseBaixo);
    baseGrad.addColorStop(1.0, p.baseJunta);
    ctxA.fillStyle = baseGrad;
    ctxA.fillRect(0, 0, W, H);

    // Sombra sutil nas quinas verticais laterais (AO de esquina do prédio)
    const cantoEsq = ctxA.createLinearGradient(0, 0, 26, 0);
    cantoEsq.addColorStop(0, p.cantoAO);
    cantoEsq.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctxA.fillStyle = cantoEsq;
    ctxA.fillRect(0, 0, 26, H);

    const cantoDir = ctxA.createLinearGradient(W - 26, 0, W, 0);
    cantoDir.addColorStop(0, 'rgba(0, 0, 0, 0)');
    cantoDir.addColorStop(1, p.cantoAO);
    ctxA.fillStyle = cantoDir;
    ctxA.fillRect(W - 26, 0, 26, H);

    // Specular suave na fachada fosca-acetinada
    ctxS.fillStyle = p.specParede;
    ctxS.fillRect(0, 0, W, H);

    // Textura sutil de concreto/painel arquitetônico
    for (let y = 0; y < H; y += 4) {
        for (let x = 0; x < W; x += 8) {
            const ruido = (((x * 37 + y * 91) ^ (x * 13)) & 15) - 7;
            if (Math.abs(ruido) > 4) {
                ctxA.fillStyle = ruido > 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.026)';
                ctxA.fillRect(x, y, 8, 4);
            }
        }
    }

    function marcarRetanguloAltura(x0, y0, w, h, valor, chanfro = 6) {
        const ix0 = Math.max(0, Math.floor(x0));
        const iy0 = Math.max(0, Math.floor(y0));
        const ix1 = Math.min(W, Math.ceil(x0 + w));
        const iy1 = Math.min(H, Math.ceil(y0 + h));
        for (let y = iy0; y < iy1; y++) {
            const dy = Math.min(y - iy0, iy1 - 1 - y);
            for (let x = ix0; x < ix1; x++) {
                const dx = Math.min(x - ix0, ix1 - 1 - x);
                const borda = Math.min(dx, dy);
                const t = chanfro > 0 ? Math.min(1, borda / chanfro) : 1;
                const atual = altura[y * W + x];
                altura[y * W + x] = atual + (valor - atual) * t;
            }
        }
    }

    // Laje horizontal superior e inferior em relevo (padroniza visualmente cada andar)
    ctxA.fillStyle = p.laje;
    ctxA.fillRect(0, 0, W, 16);
    ctxA.fillStyle = p.lajeSombra;
    ctxA.fillRect(0, 16, W, 11);
    ctxA.fillStyle = p.lajeBase;
    ctxA.fillRect(0, H - 12, W, 12);

    marcarRetanguloAltura(0, 0, W, 16, 0.98, 4);
    marcarRetanguloAltura(0, H - 12, W, 12, 0.90, 3);

    // Helper para desenhar uma janela rebaixada com vidro escuro de alto contraste + AO + altura POM
    function desenharJanela(x, y, w, h) {
        ctxA.fillStyle = p.janelaAO;
        ctxA.fillRect(x - 5, y - 5, w + 10, h + 10);

        ctxA.fillStyle = p.janelaMoldura;
        ctxA.fillRect(x - 2, y - 2, w + 4, h + 4);

        const glass = ctxA.createLinearGradient(x, y, x + w * 0.25, y + h);
        glass.addColorStop(0.0, p.vidro0);
        glass.addColorStop(0.35, p.vidro1);
        glass.addColorStop(0.55, p.vidro2);
        glass.addColorStop(1.0, p.vidro3);
        ctxA.fillStyle = glass;
        ctxA.fillRect(x, y, w, h);

        const reflexo = ctxA.createLinearGradient(x, y, x, y + h * 0.42);
        reflexo.addColorStop(0, p.vidroReflexo);
        reflexo.addColorStop(1, 'rgba(150, 175, 210, 0.0)');
        ctxA.fillStyle = reflexo;
        ctxA.fillRect(x + 2, y + 2, w - 4, h * 0.42);

        ctxA.fillStyle = p.vidroSombraTopo;
        ctxA.fillRect(x, y, w, 10);

        ctxA.fillStyle = p.peitoril;
        ctxA.fillRect(x - 3, y + h + 1, w + 6, 5);

        ctxS.fillStyle = p.specVidro;
        ctxS.fillRect(x, y, w, h);

        marcarRetanguloAltura(x - 2, y - 2, w + 4, h + 4, 0.14, 7);
        marcarRetanguloAltura(x - 3, y + h + 1, w + 6, 5, 0.94, 2);
    }

    if (tipo === 'padrao4') {
        const colunas = 4;
        const margemX = 34;
        const espaco = 26;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            const x = margemX + i * (largJanela + espaco);
            desenharJanela(x, 54, largJanela, 148);
        }
        ctxA.fillStyle = p.juntaPainel;
        for (let i = 1; i < colunas; i++) {
            const px = margemX + i * (largJanela + espaco) - espaco * 0.5;
            ctxA.fillRect(px - 1, 20, 2, H - 34);
            marcarRetanguloAltura(px - 1, 20, 2, H - 34, 0.62, 1);
        }
    } else if (tipo === 'largo') {
        const colunas = 3;
        const margemX = 28;
        const espaco = 22;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            const x = margemX + i * (largJanela + espaco);
            desenharJanela(x, 52, largJanela, 152);
            const meio = x + largJanela * 0.5;
            ctxA.fillStyle = p.divisoriaLarga;
            ctxA.fillRect(meio - 3, 52, 6, 152);
            marcarRetanguloAltura(meio - 3, 52, 6, 152, 0.56, 2);
        }
    } else if (tipo === 'terreo') {
        desenharJanela(32, 64, 118, 134);
        desenharJanela(W - 150, 64, 118, 134);

        const portaW = 132;
        const portaX = (W - portaW) * 0.5;
        const portaY = 58;
        const portaH = H - portaY;

        ctxA.fillStyle = p.marquise;
        ctxA.fillRect(portaX - 16, portaY - 14, portaW + 32, 14);
        marcarRetanguloAltura(portaX - 16, portaY - 14, portaW + 32, 14, 1.0, 3);

        const hall = ctxA.createLinearGradient(portaX, portaY, portaX, H);
        hall.addColorStop(0, p.hall0);
        hall.addColorStop(0.55, p.hall1);
        hall.addColorStop(1, p.hall2);
        ctxA.fillStyle = hall;
        ctxA.fillRect(portaX, portaY, portaW, portaH);

        ctxA.strokeStyle = p.portaLinha;
        ctxA.lineWidth = 3;
        ctxA.strokeRect(portaX + 4, portaY + 4, portaW - 8, portaH - 6);
        ctxA.fillStyle = p.portaCentro;
        ctxA.fillRect(W * 0.5 - 3, portaY, 6, portaH);

        ctxS.fillStyle = p.specPorta;
        ctxS.fillRect(portaX, portaY, portaW, portaH);
        marcarRetanguloAltura(portaX, portaY, portaW, portaH, 0.08, 8);

        // Degradê de oclusão de contato com o solo (AO) subindo da base do térreo
        const baseSolo = ctxA.createLinearGradient(0, H - 108, 0, H);
        baseSolo.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
        baseSolo.addColorStop(0.55, p.soloAO1);
        baseSolo.addColorStop(1.0, p.soloAO2);
        ctxA.fillStyle = baseSolo;
        ctxA.fillRect(0, H - 108, W, 108);
    }

    // Converte mapa de altura para Normal Map (RGB) + Height Map (Alpha, usado no POM)
    const ctxB = bumpTex.getContext();
    const imgB = ctxB.createImageData(W, H);
    const forcaNormal = 4.4;
    for (let y = 0; y < H; y++) {
        const ym = Math.max(0, y - 1);
        const yp = Math.min(H - 1, y + 1);
        for (let x = 0; x < W; x++) {
            const xm = (x - 1 + W) % W;
            const xp = (x + 1) % W;
            const dX = (altura[y * W + xp] - altura[y * W + xm]) * forcaNormal;
            const dY = (altura[yp * W + x] - altura[ym * W + x]) * forcaNormal;
            const invLen = 1 / Math.hypot(-dX, -dY, 1);
            const nx = -dX * invLen;
            const ny = -dY * invLen;
            const nz = invLen;
            const idx = (y * W + x) * 4;
            imgB.data[idx] = clampByte((nx * 0.5 + 0.5) * 255);
            imgB.data[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
            imgB.data[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
            imgB.data[idx + 3] = clampByte(altura[y * W + x] * 255);
        }
    }
    ctxB.putImageData(imgB, 0, 0);

    albedoTex.update(true);
    bumpTex.update(true);
    specTex.update(true);

    return { albedoTex, bumpTex, specTex };
}

/**
 * Cria os 3 níveis de material (Shader/Material LOD) com EXATA consistência de cor
 * entre perto, médio e longe:
 * - perto (0-20m): POM + Normal Map + Specular Map seletivo nos vidros
 * - medio (20-50m): Desliga POM e Specular Map, mantém Normal Map simples
 * - longe (>50m): Apenas albedo leve (sem bump, sem reflexo)
 */
function criarMateriaisAndar(scene, tema, tipo) {
    const { albedoTex, bumpTex, specTex } = criarConjuntoTexturas(scene, tema, tipo);
    const { StandardMaterial, Color3 } = BABYLON;

    const perto = new StandardMaterial(`mat_predio_${tema}_${tipo}_perto`, scene);
    perto.diffuseTexture = albedoTex;
    perto.bumpTexture = bumpTex;
    perto.bumpTexture.level = 0.9;
    perto.useParallax = true;
    perto.useParallaxOcclusion = true;
    perto.parallaxScaleBias = 0.045;
    perto.specularTexture = specTex;
    perto.specularColor = new Color3(0.42, 0.46, 0.52);
    perto.specularPower = 38;
    perto.emissiveColor = Color3.Black();

    const medio = new StandardMaterial(`mat_predio_${tema}_${tipo}_medio`, scene);
    medio.diffuseTexture = albedoTex;
    medio.bumpTexture = bumpTex;
    medio.bumpTexture.level = 0.7;
    medio.specularColor = new Color3(0.08, 0.09, 0.11);
    medio.specularPower = 24;
    medio.emissiveColor = Color3.Black();

    const longe = new StandardMaterial(`mat_predio_${tema}_${tipo}_longe`, scene);
    longe.diffuseTexture = albedoTex;
    longe.specularColor = Color3.Black();
    longe.emissiveColor = Color3.Black();

    return { perto, medio, longe };
}

/**
 * Cria materiais compartilhados de cobertura, ícone luminoso e reflexo para um tema.
 */
function criarMateriaisCobertura(scene, tema, glowMat) {
    const p = PALETAS[tema] || PALETAS.escuro;
    const { StandardMaterial, Color3 } = BABYLON;

    const tetoPerto = new StandardMaterial(`mat_predio_${tema}_teto_perto`, scene);
    tetoPerto.diffuseColor = Color3.FromHexString(p.tetoCor);
    tetoPerto.specularColor = new Color3(0.10, 0.12, 0.15);
    tetoPerto.specularPower = 28;
    tetoPerto.emissiveColor = Color3.Black();

    const tetoLonge = new StandardMaterial(`mat_predio_${tema}_teto_longe`, scene);
    tetoLonge.diffuseColor = Color3.FromHexString(p.tetoCor);
    tetoLonge.specularColor = Color3.Black();
    tetoLonge.emissiveColor = Color3.Black();

    const iconeMat = new StandardMaterial(`mat_predio_${tema}_icone_luz`, scene);
    iconeMat.diffuseColor = Color3.FromHexString(p.iconeCor);
    iconeMat.emissiveColor = Color3.FromHexString(p.iconeEmissivo);
    iconeMat.specularColor = Color3.Black();
    iconeMat.disableLighting = true;

    let baseIconeMat = null;
    if (p.baseIcone) {
        baseIconeMat = new StandardMaterial(`mat_predio_${tema}_icone_base`, scene);
        baseIconeMat.diffuseColor = Color3.FromHexString(p.baseIcone);
        baseIconeMat.specularColor = Color3.Black();
    }

    return { tetoPerto, tetoLonge, iconeMat, baseIconeMat, glowMat };
}

function criarMaterialGlowCompartilhado(scene) {
    const { StandardMaterial, DynamicTexture } = BABYLON;
    const glowTex = new DynamicTexture('predio_icone_reflexo_tex', 256, scene, true);
    const ctx = glowTex.getContext();
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0.0, 'rgba(255, 228, 165, 0.85)');
    grad.addColorStop(0.32, 'rgba(255, 206, 122, 0.45)');
    grad.addColorStop(0.68, 'rgba(240, 178, 96, 0.14)');
    grad.addColorStop(1.0, 'rgba(240, 178, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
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
    return glowMat;
}

/**
 * Aplica um degradê vertical de AO diretamente nas cores de vértice da malha:
 * mais escuro junto ao chão e suavemente mais claro conforme sobe para o céu.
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
 * Constrói um ícone 3D minimalista luminoso posicionado na PONTA FRONTAL do prédio
 * (virado para a fachada da entrada) para ficar bem visível olhando de baixo.
 */
function criarIconeCobertura(scene, tipo, frente, parent, yTopo, largura, profundidade, materiais) {
    const { MeshBuilder, Vector3 } = BABYLON;
    const grupo = new BABYLON.TransformNode(`icone_${tipo}`, scene);
    grupo.parent = parent;

    // Posiciona o símbolo na borda frontal (de frente para a entrada) e gira na direção correta
    const recuoBorda = 0.32;
    let posX = 0;
    let posZ = 0;
    let rotY = 0;
    let larguraFrente = largura;

    if (frente === 'norte') {
        posZ = profundidade * 0.5 - recuoBorda;
        rotY = Math.PI;
    } else if (frente === 'leste') {
        posX = largura * 0.5 - recuoBorda;
        rotY = -Math.PI * 0.5;
        larguraFrente = profundidade;
    } else if (frente === 'oeste') {
        posX = -(largura * 0.5 - recuoBorda);
        rotY = Math.PI * 0.5;
        larguraFrente = profundidade;
    } else {
        // 'sul' (-Z, padrão voltado para o jogador)
        posZ = -(profundidade * 0.5 - recuoBorda);
        rotY = 0;
    }

    grupo.position.set(posX, yTopo, posZ);
    grupo.rotation.y = rotY;

    const pecas = [];
    const escala = Math.min(1.18, Math.max(0.82, Math.min(largura, profundidade) / 3.5));

    // Plinto escuro discreto nos prédios brancos para destacar ainda mais o símbolo luminoso
    if (materiais.baseIconeMat) {
        const plinto = MeshBuilder.CreateBox('icone_plinto', {
            width: 1.05 * escala,
            height: 0.10 * escala,
            depth: 0.34 * escala,
        }, scene);
        plinto.position.y = 0.05 * escala;
        plinto.material = materiais.baseIconeMat;
        plinto.parent = grupo;
        plinto.isPickable = false;
    }

    if (tipo === 'fone') {
        const pontosArco = [];
        for (let i = 0; i <= 14; i++) {
            const ang = (i / 14) * Math.PI;
            pontosArco.push(new Vector3(Math.cos(ang) * 0.46 * escala, 0.56 * escala + Math.sin(ang) * 0.48 * escala, 0));
        }
        const haste = MeshBuilder.CreateTube('icone_fone_haste', {
            path: pontosArco,
            radius: 0.068 * escala,
            tessellation: 10,
            cap: BABYLON.Mesh.CAP_ALL,
        }, scene);
        pecas.push(haste);

        for (const lado of [-1, 1]) {
            const concha = MeshBuilder.CreateCylinder(`icone_fone_concha_${lado}`, {
                diameter: 0.35 * escala,
                height: 0.20 * escala,
                tessellation: 14,
            }, scene);
            concha.rotation.z = Math.PI * 0.5;
            concha.position.set(lado * 0.44 * escala, 0.46 * escala, 0);
            pecas.push(concha);
        }

        const suporte = MeshBuilder.CreateCylinder('icone_fone_base', {
            diameter: 0.06 * escala,
            height: 0.30 * escala,
            tessellation: 8,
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
        const cubo = MeshBuilder.CreateBox('icone_emblema', {
            size: 0.58 * escala,
        }, scene);
        cubo.position.y = 0.56 * escala;
        cubo.rotation.y = Math.PI * 0.25;
        pecas.push(cubo);
    }

    for (const p of pecas) {
        p.material = materiais.iconeMat;
        p.parent = grupo;
        p.isPickable = false;
    }

    // Reflexo difuso quente projetado no teto logo atrás/abaixo do ícone
    const reflexoTeto = MeshBuilder.CreateGround('icone_reflexo_teto', {
        width: Math.min(larguraFrente - 0.3, 2.6 * escala),
        height: Math.min(1.9 * escala, Math.min(largura, profundidade) * 0.55),
    }, scene);
    reflexoTeto.parent = grupo;
    reflexoTeto.position.set(0, 0.025, 0.45 * escala);
    reflexoTeto.material = materiais.glowMat;
    reflexoTeto.isPickable = false;

    // Halo quente vazando na parte superior da fachada frontal (bem abaixo do símbolo na ponta!)
    const reflexoBorda = MeshBuilder.CreatePlane('icone_reflexo_borda', {
        width: Math.min(larguraFrente * 0.86, 2.9 * escala),
        height: 1.15 * escala,
    }, scene);
    reflexoBorda.parent = grupo;
    reflexoBorda.position.set(0, -0.34 * escala, -(recuoBorda + 0.04));
    reflexoBorda.material = materiais.glowMat;
    reflexoBorda.isPickable = false;

    return grupo;
}

/**
 * Cria um andar padronizado com 3 níveis de Shader/Material LOD (0-20m, 20-50m, >50m)
 * e degradê vertical de AO aplicado em todos os níveis.
 */
function criarMalhaAndarComLOD(scene, nome, largura, altura, profundidade, materiaisAndar, paleta, parent, yBase, alturaTotal) {
    const { MeshBuilder, Vector4 } = BABYLON;
    const faceUV = [
        new Vector4(0, 0, 1, 1), // frente
        new Vector4(0, 0, 1, 1), // trás
        new Vector4(0, 0, 1, 1), // direita
        new Vector4(0, 0, 1, 1), // esquerda
        new Vector4(0, 0, 0.01, 0.01), // topo
        new Vector4(0, 0, 0.01, 0.01), // base
    ];

    const opts = { width: largura, height: altura, depth: profundidade, faceUV };
    const yTopo = yBase + altura;
    const yCentro = yBase + altura * 0.5;

    const malhaPerto = MeshBuilder.CreateBox(`${nome}_lod0`, opts, scene);
    malhaPerto.material = materiaisAndar.perto;
    malhaPerto.parent = parent;
    malhaPerto.position.y = yCentro;
    aplicarGradienteVerticalAO(malhaPerto, yBase, yTopo, alturaTotal, paleta);

    const malhaMedia = MeshBuilder.CreateBox(`${nome}_lod1`, opts, scene);
    malhaMedia.material = materiaisAndar.medio;
    malhaMedia.isPickable = false;
    aplicarGradienteVerticalAO(malhaMedia, yBase, yTopo, alturaTotal, paleta);

    const malhaLonge = MeshBuilder.CreateBox(`${nome}_lod2`, opts, scene);
    malhaLonge.material = materiaisAndar.longe;
    malhaLonge.isPickable = false;
    aplicarGradienteVerticalAO(malhaLonge, yBase, yTopo, alturaTotal, paleta);

    malhaPerto.addLODLevel(DISTANCIA_LOD_MEDIO, malhaMedia);
    malhaPerto.addLODLevel(DISTANCIA_LOD_LONGE, malhaLonge);

    return malhaPerto;
}

/**
 * Constrói um prédio modular completo a partir de uma lista padronizada de andares.
 */
export function criarPredioModular(scene, spec, cacheTemas) {
    const { MeshBuilder } = BABYLON;
    const tema = spec.tema === 'branco' ? 'branco' : 'escuro';
    const paleta = PALETAS[tema];
    const cacheMateriais = cacheTemas[tema];

    const raiz = new BABYLON.TransformNode(spec.nome, scene);
    raiz.position.set(spec.x, 0, spec.z);

    const alturaCobertura = 0.24;
    const alturaCorpo = spec.andares.reduce(
        (soma, chave) => soma + (PADRAO_ANDARES[chave] || PADRAO_ANDARES.padrao4).altura,
        0
    );
    const alturaTotal = alturaCorpo + alturaCobertura;

    const malhasVisuais = [];
    let yAtual = 0;

    spec.andares.forEach((chaveAndar, indice) => {
        const padrao = PADRAO_ANDARES[chaveAndar] || PADRAO_ANDARES.padrao4;
        const materiaisAndar = cacheMateriais.andares[padrao.tipo];
        const andarMesh = criarMalhaAndarComLOD(
            scene,
            `${spec.nome}_andar_${indice}_${padrao.tipo}`,
            spec.w,
            padrao.altura,
            spec.d,
            materiaisAndar,
            paleta,
            raiz,
            yAtual,
            alturaTotal
        );
        malhasVisuais.push(andarMesh);
        yAtual += padrao.altura;
    });

    // Platibanda / cobertura padronizada no topo do prédio
    const coberturaPerto = MeshBuilder.CreateBox(`${spec.nome}_cobertura_lod0`, {
        width: spec.w + 0.08,
        height: alturaCobertura,
        depth: spec.d + 0.08,
    }, scene);
    coberturaPerto.material = cacheMateriais.cobertura.tetoPerto;
    coberturaPerto.parent = raiz;
    coberturaPerto.position.y = yAtual + alturaCobertura * 0.5;

    const coberturaLonge = MeshBuilder.CreateBox(`${spec.nome}_cobertura_lod2`, {
        width: spec.w + 0.08,
        height: alturaCobertura,
        depth: spec.d + 0.08,
    }, scene);
    coberturaLonge.material = cacheMateriais.cobertura.tetoLonge;
    coberturaLonge.isPickable = false;
    coberturaPerto.addLODLevel(DISTANCIA_LOD_LONGE, coberturaLonge);
    malhasVisuais.push(coberturaPerto);

    if (spec.icone) {
        criarIconeCobertura(
            scene,
            spec.icone,
            spec.frente || 'sul',
            raiz,
            alturaTotal,
            spec.w,
            spec.d,
            cacheMateriais.cobertura
        );
    }

    // Caixa única invisível para colisão de câmera / raycast rápido
    const colisor = MeshBuilder.CreateBox(`${spec.nome}_colisor`, {
        width: spec.w,
        height: alturaTotal,
        depth: spec.d,
    }, scene);
    colisor.position.set(spec.x, alturaTotal * 0.5, spec.z);
    colisor.isVisible = false;
    colisor.isPickable = true;

    return {
        nome: spec.nome,
        raiz,
        colisor,
        malhas: malhasVisuais,
        dados: { x: spec.x, z: spec.z, w: spec.w, d: spec.d, height: alturaTotal },
    };
}

/**
 * Cria o conjunto de prédios de teste no playground:
 * - 4 prédios grafite escuro (incluindo dois encaixados lado a lado)
 * - 3 prédios brancos arquitetônicos (incluindo dois encaixados lado a lado)
 * Todos com símbolos puxados para a ponta frontal (de frente para a entrada/praça).
 */
export function criarPrediosPlayground(scene, { buildingData, cameraObstacleMeshes, sombras }) {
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

    // === PRÉDIOS ESCUROS (GRAFITE) ===
    // 1) Torre fina "Loja de Música" (4 janelas por andar + fone luminoso na ponta frontal)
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

    // 2) Bloco baixo e largo com janelas amplas (frente voltada para a praça/leste)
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

    // 3) Torre padrão do lado leste (3 andares + ícone de gráfico na ponta voltada para a praça)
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

    // 4) Ala larga encaixada perfeitamente ao sul da Torre Leste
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

    // === PRÉDIOS BRANCOS (OFF-WHITE ARQUITETÔNICO) ===
    // 5) Torre branca ao fundo norte (bem visível de frente logo ao abrir o playground)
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

    // 6) Bloco largo branco encaixado perfeitamente ao lado leste da torre branca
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

    // 7) Torre branca no quadrante sudeste (de frente para o bloco escuro do lado oeste p/ comparar contraste)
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
    const predios = [];

    for (const spec of specs) {
        const predio = criarPredioModular(scene, spec, cacheTemas);
        predios.push(predio);
        buildingData.push(predio.dados);
        cameraObstacleMeshes.push(predio.colisor);
        sombras?.registrar(predio.malhas, true);
    }

    return {
        predios,
        cacheTemas,
        criarPredio: (spec) => criarPredioModular(scene, spec, cacheTemas),
    };
}
