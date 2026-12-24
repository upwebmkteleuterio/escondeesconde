// Prédios modulares padronizados (estilo cidade utópica monocromática)
// com Shader/Material LOD em 3 níveis (Perto: PBR+POM+Normal, Médio: Normal sem POM, Longe: Standard só albedo),
// sistema de encaixe lateral e ícones luminosos de cobertura com reflexo difuso.

export const PADRAO_ANDARES = Object.freeze({
    terreo: Object.freeze({ altura: 2.7, tipo: 'terreo', janelas: 2 }),
    padrao4: Object.freeze({ altura: 2.25, tipo: 'padrao4', janelas: 4 }),
    largo: Object.freeze({ altura: 2.25, tipo: 'largo', janelas: 3 }),
});

export const DISTANCIA_LOD_MEDIO = 20;
export const DISTANCIA_LOD_LONGE = 50;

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
 * e Metallic/Roughness) para cada padrão de andar padronizado.
 */
function criarConjuntoTexturas(scene, tipo) {
    const W = 512;
    const H = 256;

    const albedoTex = new BABYLON.DynamicTexture(`fachada_${tipo}_albedo`, { width: W, height: H }, scene, true);
    const bumpTex = new BABYLON.DynamicTexture(`fachada_${tipo}_bump`, { width: W, height: H }, scene, true);
    const mrTex = new BABYLON.DynamicTexture(`fachada_${tipo}_mr`, { width: W, height: H }, scene, true);

    const maxAniso = Math.min(8, scene.getEngine().getCaps().maxAnisotropy || 1);
    for (const tex of [albedoTex, bumpTex, mrTex]) {
        tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
        tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
        tex.anisotropicFilteringLevel = maxAniso;
    }

    // Mapa de altura em [0..1] para gerar Normal Map preciso + canal Alpha do POM
    const altura = new Float32Array(W * H);
    altura.fill(0.76);

    const ctxA = albedoTex.getContext();
    const ctxMR = mrTex.getContext();

    // Base cinza-grafite escuro fosco-acetinado (estilo maquete utópica do print)
    const baseGrad = ctxA.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0.0, '#363b45');   // Borda superior da laje pegando luz do céu
    baseGrad.addColorStop(0.11, '#20242c');  // Sombra sutil logo abaixo da laje (Baked AO)
    baseGrad.addColorStop(0.50, '#2a2f39');  // Corpo principal do painel
    baseGrad.addColorStop(0.90, '#232730');  // Base do andar
    baseGrad.addColorStop(1.0, '#181b22');   // Junta inferior (Baked AO)
    ctxA.fillStyle = baseGrad;
    ctxA.fillRect(0, 0, W, H);

    // Metallic (B) e Roughness (G) padrão para fachada arquitetônica fosca-acetinada
    // Em Babylon PBR: metallicTexture usa G = roughness, B = metallic
    ctxMR.fillStyle = 'rgb(255, 178, 28)'; // roughness ~0.70, metallic ~0.11
    ctxMR.fillRect(0, 0, W, H);

    // Textura sutil de concreto/painel arquitetônico
    for (let y = 0; y < H; y += 4) {
        for (let x = 0; x < W; x += 8) {
            const ruido = (((x * 37 + y * 91) ^ (x * 13)) & 15) - 7;
            if (Math.abs(ruido) > 4) {
                ctxA.fillStyle = ruido > 0 ? 'rgba(255,255,255,0.016)' : 'rgba(0,0,0,0.03)';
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
    ctxA.fillStyle = '#3b414c';
    ctxA.fillRect(0, 0, W, 16);
    ctxA.fillStyle = 'rgba(4, 6, 10, 0.62)';
    ctxA.fillRect(0, 16, W, 11); // Sombra assada sob a cornija
    ctxA.fillStyle = '#1b1f27';
    ctxA.fillRect(0, H - 12, W, 12);

    marcarRetanguloAltura(0, 0, W, 16, 0.98, 4);
    marcarRetanguloAltura(0, H - 12, W, 12, 0.90, 3);

    // Helper para desenhar uma janela rebaixada com vidro escuro profundo + AO + altura POM
    function desenharJanela(x, y, w, h, aquecida = false) {
        // Sombra externa de oclusão na moldura (Baked AO)
        ctxA.fillStyle = 'rgba(4, 5, 8, 0.72)';
        ctxA.fillRect(x - 5, y - 5, w + 10, h + 10);

        // Moldura chanfrada grafite escuro
        ctxA.fillStyle = '#14171e';
        ctxA.fillRect(x - 2, y - 2, w + 4, h + 4);

        // Vidro escuro profundo com reflexo sutil
        const glass = ctxA.createLinearGradient(x, y, x + w * 0.25, y + h);
        if (aquecida) {
            glass.addColorStop(0.0, '#1a1a1d');
            glass.addColorStop(0.45, '#2b261d');
            glass.addColorStop(1.0, '#12141a');
        } else {
            glass.addColorStop(0.0, '#090c12');
            glass.addColorStop(0.35, '#131924');
            glass.addColorStop(0.55, '#0d121b');
            glass.addColorStop(1.0, '#07090f');
        }
        ctxA.fillStyle = glass;
        ctxA.fillRect(x, y, w, h);

        // Brilho sutil de céu refletido na parte superior do vidro
        const reflexo = ctxA.createLinearGradient(x, y, x, y + h * 0.42);
        reflexo.addColorStop(0, 'rgba(150, 175, 210, 0.14)');
        reflexo.addColorStop(1, 'rgba(150, 175, 210, 0.0)');
        ctxA.fillStyle = reflexo;
        ctxA.fillRect(x + 2, y + 2, w - 4, h * 0.42);

        // Sombra forte no topo interno do vão da janela (profundidade)
        ctxA.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctxA.fillRect(x, y, w, 10);

        // Peitoril inferior levemente iluminado
        ctxA.fillStyle = '#3c424e';
        ctxA.fillRect(x - 3, y + h + 1, w + 6, 5);

        // Vidro tem roughness baixo (mais refletivo) e metallic levemente maior
        ctxMR.fillStyle = 'rgb(255, 42, 62)'; // roughness ~0.16, metallic ~0.24
        ctxMR.fillRect(x, y, w, h);

        // Rebaixo profundo no mapa de altura (efeito Parallax Occlusion Mapping)
        marcarRetanguloAltura(x - 2, y - 2, w + 4, h + 4, 0.14, 7);
        marcarRetanguloAltura(x - 3, y + h + 1, w + 6, 5, 0.94, 2);
    }

    if (tipo === 'padrao4') {
        // Andar padrão com 4 janelas verticais simétricas
        const colunas = 4;
        const margemX = 34;
        const espaco = 26;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            const x = margemX + i * (largJanela + espaco);
            desenharJanela(x, 54, largJanela, 148, false);
        }
        // Linhas verticais sutis de junta entre painéis
        ctxA.fillStyle = 'rgba(10, 12, 16, 0.25)';
        for (let i = 1; i < colunas; i++) {
            const px = margemX + i * (largJanela + espaco) - espaco * 0.5;
            ctxA.fillRect(px - 1, 20, 2, H - 34);
            marcarRetanguloAltura(px - 1, 20, 2, H - 34, 0.62, 1);
        }
    } else if (tipo === 'largo') {
        // Andar mais largo com 3 janelas panorâmicas amplas (como nos blocos horizontais do print)
        const colunas = 3;
        const margemX = 28;
        const espaco = 22;
        const largJanela = (W - margemX * 2 - espaco * (colunas - 1)) / colunas;
        for (let i = 0; i < colunas; i++) {
            const x = margemX + i * (largJanela + espaco);
            desenharJanela(x, 52, largJanela, 152, false);
            // Divisória fina de esquadria no meio da janela larga
            const meio = x + largJanela * 0.5;
            ctxA.fillStyle = '#262b35';
            ctxA.fillRect(meio - 3, 52, 6, 152);
            marcarRetanguloAltura(meio - 3, 52, 6, 152, 0.56, 2);
        }
    } else if (tipo === 'terreo') {
        // Andar térreo: base mais escura (AO do solo), porta central ampla + vitrines laterais
        const baseSolo = ctxA.createLinearGradient(0, H - 70, 0, H);
        baseSolo.addColorStop(0, 'rgba(10, 12, 16, 0)');
        baseSolo.addColorStop(1, 'rgba(10, 12, 16, 0.55)');
        ctxA.fillStyle = baseSolo;
        ctxA.fillRect(0, H - 70, W, 70);

        // Vitrines laterais
        desenharJanela(32, 64, 118, 134, false);
        desenharJanela(W - 150, 64, 118, 134, false);

        // Portal central de entrada (até a base do térreo)
        const portaW = 132;
        const portaX = (W - portaW) * 0.5;
        const portaY = 58;
        const portaH = H - portaY;

        // Marquise / moldura saliente sobre a entrada
        ctxA.fillStyle = '#535b6a';
        ctxA.fillRect(portaX - 16, portaY - 14, portaW + 32, 14);
        marcarRetanguloAltura(portaX - 16, portaY - 14, portaW + 32, 14, 1.0, 3);

        // Vão da entrada com leve brilho interno acolhedor
        const hall = ctxA.createLinearGradient(portaX, portaY, portaX, H);
        hall.addColorStop(0, '#141821');
        hall.addColorStop(0.55, '#1f2633');
        hall.addColorStop(1, '#2a2926');
        ctxA.fillStyle = hall;
        ctxA.fillRect(portaX, portaY, portaW, portaH);

        // Folhas da porta de vidro + linha central
        ctxA.strokeStyle = 'rgba(195, 210, 232, 0.22)';
        ctxA.lineWidth = 3;
        ctxA.strokeRect(portaX + 4, portaY + 4, portaW - 8, portaH - 6);
        ctxA.fillStyle = '#2c3340';
        ctxA.fillRect(W * 0.5 - 3, portaY, 6, portaH);

        // Reflexo suave no vidro da porta
        ctxMR.fillStyle = 'rgb(255, 42, 64)';
        ctxMR.fillRect(portaX, portaY, portaW, portaH);
        marcarRetanguloAltura(portaX, portaY, portaW, portaH, 0.08, 8);
    }

    // Converte mapa de altura para Normal Map (RGB) + Height Map (Alpha, usado no POM)
    const ctxB = bumpTex.getContext();
    const imgB = ctxB.createImageData(W, H);
    const forcaNormal = 4.2;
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
    mrTex.update(true);

    return { albedoTex, bumpTex, mrTex };
}

/**
 * Cria os 3 níveis de material (Shader/Material LOD) para um padrão de andar:
 * - perto (0-20m): PBR completo + POM + Normal Map + reflexo acetinado difuso
 * - medio (20-50m): Desliga POM, mantém Normal Map + PBR leve
 * - longe (>50m): StandardMaterial simples apenas com albedo (fachada)
 */
function criarMateriaisAndar(scene, tipo) {
    const { albedoTex, bumpTex, mrTex } = criarConjuntoTexturas(scene, tipo);
    const { PBRMaterial, StandardMaterial, Color3 } = BABYLON;

    // LOD 0 — Perto (0m a 20m): PBR completo + Parallax Occlusion Mapping + Normal Map + sheen difuso
    const perto = new PBRMaterial(`mat_predio_${tipo}_perto`, scene);
    perto.albedoTexture = albedoTex;
    perto.albedoColor = new Color3(0.88, 0.90, 0.94);
    perto.bumpTexture = bumpTex;
    perto.bumpTexture.level = 0.9;
    perto.useParallax = true;
    perto.useParallaxOcclusion = true;
    perto.parallaxScaleBias = 0.045;
    perto.metallicTexture = mrTex;
    perto.useRoughnessFromMetallicTextureAlpha = false;
    perto.useRoughnessFromMetallicTextureGreen = true;
    perto.useMetallnessFromMetallicTextureBlue = true;
    perto.metallic = 1.0;
    perto.roughness = 1.0;
    perto.directIntensity = 1.15;
    perto.specularIntensity = 0.78;
    // Em PBR o emissiveColor é linear: valor bem sutil preserva o grafite profundo sem lavar o preto.
    perto.emissiveColor = new Color3(0.007, 0.008, 0.011);
    perto.sheen.isEnabled = true;
    perto.sheen.intensity = 0.24;
    perto.sheen.color = new Color3(0.54, 0.59, 0.68);
    perto.sheen.roughness = 0.62;

    // LOD 1 — Médio (20m a 50m): Desliga POM e sheen, fica só o Normal Map simples
    const medio = new StandardMaterial(`mat_predio_${tipo}_medio`, scene);
    medio.diffuseTexture = albedoTex;
    medio.bumpTexture = bumpTex;
    medio.bumpTexture.level = 0.7;
    medio.specularColor = new Color3(0.14, 0.16, 0.20);
    medio.specularPower = 26;
    medio.emissiveColor = new Color3(0.018, 0.020, 0.026);

    // LOD 2 — Longe (>50m): StandardMaterial leve apenas com albedo
    const longe = new StandardMaterial(`mat_predio_${tipo}_longe`, scene);
    longe.diffuseTexture = albedoTex;
    longe.specularColor = Color3.Black();
    longe.emissiveColor = new Color3(0.018, 0.020, 0.026);

    return { perto, medio, longe };
}

/**
 * Cria materiais compartilhados para a cobertura (teto), o ícone luminoso
 * e o brilho refletido sobre o teto e borda superior do prédio.
 */
function criarMateriaisCobertura(scene) {
    const { PBRMaterial, StandardMaterial, DynamicTexture, Color3 } = BABYLON;

    const tetoPerto = new PBRMaterial('mat_predio_teto_perto', scene);
    tetoPerto.albedoColor = Color3.FromHexString('#262a33');
    tetoPerto.metallic = 0.14;
    tetoPerto.roughness = 0.56;
    tetoPerto.directIntensity = 1.15;
    tetoPerto.emissiveColor = new Color3(0.006, 0.007, 0.010);
    tetoPerto.sheen.isEnabled = true;
    tetoPerto.sheen.intensity = 0.22;
    tetoPerto.sheen.color = new Color3(0.54, 0.59, 0.68);
    tetoPerto.sheen.roughness = 0.60;

    const tetoLonge = new StandardMaterial('mat_predio_teto_longe', scene);
    tetoLonge.diffuseColor = Color3.FromHexString('#262a33');
    tetoLonge.specularColor = Color3.Black();
    tetoLonge.emissiveColor = new Color3(0.016, 0.018, 0.024);

    const iconeMat = new StandardMaterial('mat_predio_icone_luz', scene);
    iconeMat.diffuseColor = Color3.FromHexString('#fff6df');
    iconeMat.emissiveColor = Color3.FromHexString('#ffefc8');
    iconeMat.specularColor = Color3.Black();
    iconeMat.disableLighting = true;

    // Textura radial de brilho refletido no teto sob o ícone (zero luz dinâmica extra)
    const glowTex = new DynamicTexture('predio_icone_reflexo_tex', 256, scene, true);
    const ctx = glowTex.getContext();
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0.0, 'rgba(255, 232, 178, 0.82)');
    grad.addColorStop(0.32, 'rgba(255, 214, 140, 0.42)');
    grad.addColorStop(0.68, 'rgba(240, 186, 112, 0.12)');
    grad.addColorStop(1.0, 'rgba(240, 186, 112, 0.0)');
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

    return { tetoPerto, tetoLonge, iconeMat, glowMat };
}

/**
 * Constrói um ícone 3D minimalista luminoso no topo do prédio + plano de reflexo
 * difuso no teto e halo na borda superior da fachada.
 */
function criarIconeCobertura(scene, tipo, parent, yTopo, largura, profundidade, materiais) {
    const { MeshBuilder, Vector3 } = BABYLON;
    const grupo = new BABYLON.TransformNode(`icone_${tipo}`, scene);
    grupo.parent = parent;
    grupo.position.y = yTopo;

    const pecas = [];
    const escala = Math.min(1.15, Math.max(0.75, Math.min(largura, profundidade) / 3.8));

    if (tipo === 'fone') {
        // Fone de ouvido minimalista (loja de música do print de referência)
        const arco = MeshBuilder.CreateTorus('icone_fone_arco', {
            diameter: 1.05 * escala,
            thickness: 0.12 * escala,
            tessellation: 20,
        }, scene);
        arco.scaling.y = 1.05;
        arco.position.y = 0.72 * escala;
        arco.rotation.x = Math.PI * 0.5;
        // Mantém só a metade superior visível embutindo a base ou usando cápsulas laterais
        // Melhor: construir arco superior real via Tube para não sobrar metade inferior
        arco.dispose();

        const pontosArco = [];
        for (let i = 0; i <= 14; i++) {
            const ang = (i / 14) * Math.PI;
            pontosArco.push(new Vector3(Math.cos(ang) * 0.46 * escala, 0.54 * escala + Math.sin(ang) * 0.48 * escala, 0));
        }
        const haste = MeshBuilder.CreateTube('icone_fone_haste', {
            path: pontosArco,
            radius: 0.065 * escala,
            tessellation: 10,
            cap: BABYLON.Mesh.CAP_ALL,
        }, scene);
        pecas.push(haste);

        for (const lado of [-1, 1]) {
            const concha = MeshBuilder.CreateCylinder(`icone_fone_concha_${lado}`, {
                diameter: 0.34 * escala,
                height: 0.20 * escala,
                tessellation: 14,
            }, scene);
            concha.rotation.z = Math.PI * 0.5;
            concha.position.set(lado * 0.44 * escala, 0.44 * escala, 0);
            pecas.push(concha);
        }

        // Haste discreta ligando à cobertura
        const suporte = MeshBuilder.CreateCylinder('icone_fone_base', {
            diameter: 0.06 * escala,
            height: 0.30 * escala,
            tessellation: 8,
        }, scene);
        suporte.position.set(0, 0.15 * escala, 0);
        pecas.push(suporte);
    } else if (tipo === 'balao') {
        // Balão de fala minimalista (como no print de referência)
        const corpo = MeshBuilder.CreateBox('icone_balao_corpo', {
            width: 0.96 * escala,
            height: 0.64 * escala,
            depth: 0.18 * escala,
        }, scene);
        corpo.position.y = 0.62 * escala;
        pecas.push(corpo);

        const ponta = MeshBuilder.CreateBox('icone_balao_ponta', {
            width: 0.24 * escala,
            height: 0.24 * escala,
            depth: 0.16 * escala,
        }, scene);
        ponta.position.set(-0.22 * escala, 0.28 * escala, 0);
        ponta.rotation.z = Math.PI * 0.25;
        pecas.push(ponta);
    } else if (tipo === 'grafico') {
        // Três barras crescentes minimalistas (como no prédio alto do print)
        const alturas = [0.36, 0.58, 0.84];
        alturas.forEach((h, idx) => {
            const barra = MeshBuilder.CreateBox(`icone_graf_${idx}`, {
                width: 0.22 * escala,
                height: h * escala,
                depth: 0.18 * escala,
            }, scene);
            barra.position.set((idx - 1) * 0.30 * escala, (0.14 + h * 0.5) * escala, 0);
            pecas.push(barra);
        });
    } else {
        // Cubo/emblema luminoso simples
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

    // Reflexo difuso quente projetado sobre o teto logo abaixo do ícone
    const reflexoTeto = MeshBuilder.CreateGround('icone_reflexo_teto', {
        width: Math.min(largura - 0.18, 3.4 * escala),
        height: Math.min(profundidade - 0.18, 3.4 * escala),
    }, scene);
    reflexoTeto.parent = grupo;
    reflexoTeto.position.y = 0.025;
    reflexoTeto.material = materiais.glowMat;
    reflexoTeto.isPickable = false;

    // Halo sutil vazando na parte superior da fachada frontal (para ser perceptível também olhando de baixo)
    const reflexoBorda = MeshBuilder.CreatePlane('icone_reflexo_borda', {
        width: Math.min(largura * 0.88, 3.0 * escala),
        height: 1.05 * escala,
    }, scene);
    reflexoBorda.parent = grupo;
    reflexoBorda.position.set(0, -0.36 * escala, -profundidade * 0.5 - 0.02);
    reflexoBorda.material = materiais.glowMat;
    reflexoBorda.isPickable = false;

    return grupo;
}

/**
 * Cria um andar padronizado com 3 níveis de Shader/Material LOD (0-20m, 20-50m, >50m).
 * A malha base (LOD 0) recebe as malhas de LOD 1 e LOD 2 via addLODLevel.
 */
function criarMalhaAndarComLOD(scene, nome, largura, altura, profundidade, materiaisAndar, parent, yCentro) {
    const { MeshBuilder, Vector4 } = BABYLON;
    // Mapeia a textura de fachada nas 4 faces laterais (topo e base usam cor limpa)
    const faceUV = [
        new Vector4(0, 0, 1, 1), // frente
        new Vector4(0, 0, 1, 1), // trás
        new Vector4(0, 0, 1, 1), // direita
        new Vector4(0, 0, 1, 1), // esquerda
        new Vector4(0, 0, 0.01, 0.01), // topo
        new Vector4(0, 0, 0.01, 0.01), // base
    ];

    const opts = { width: largura, height: altura, depth: profundidade, faceUV };

    const malhaPerto = MeshBuilder.CreateBox(`${nome}_lod0`, opts, scene);
    malhaPerto.material = materiaisAndar.perto;
    malhaPerto.parent = parent;
    malhaPerto.position.y = yCentro;

    const malhaMedia = MeshBuilder.CreateBox(`${nome}_lod1`, opts, scene);
    malhaMedia.material = materiaisAndar.medio;
    malhaMedia.isPickable = false;

    const malhaLonge = MeshBuilder.CreateBox(`${nome}_lod2`, opts, scene);
    malhaLonge.material = materiaisAndar.longe;
    malhaLonge.isPickable = false;

    malhaPerto.addLODLevel(DISTANCIA_LOD_MEDIO, malhaMedia);
    malhaPerto.addLODLevel(DISTANCIA_LOD_LONGE, malhaLonge);

    return malhaPerto;
}

/**
 * Constrói um prédio modular completo a partir de uma lista padronizada de andares.
 */
export function criarPredioModular(scene, spec, cacheMateriais) {
    const { MeshBuilder } = BABYLON;
    const raiz = new BABYLON.TransformNode(spec.nome, scene);
    raiz.position.set(spec.x, 0, spec.z);

    const malhasVisuais = [];
    let yAtual = 0;

    spec.andares.forEach((chaveAndar, indice) => {
        const padrao = PADRAO_ANDARES[chaveAndar] || PADRAO_ANDARES.padrao4;
        const materiaisAndar = cacheMateriais.andares[padrao.tipo];
        const yCentro = yAtual + padrao.altura * 0.5;
        const andarMesh = criarMalhaAndarComLOD(
            scene,
            `${spec.nome}_andar_${indice}_${padrao.tipo}`,
            spec.w,
            padrao.altura,
            spec.d,
            materiaisAndar,
            raiz,
            yCentro
        );
        malhasVisuais.push(andarMesh);
        yAtual += padrao.altura;
    });

    // Platibanda / cobertura padronizada no topo do prédio
    const alturaCobertura = 0.24;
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

    const alturaTotal = yAtual + alturaCobertura;

    if (spec.icone) {
        criarIconeCobertura(
            scene,
            spec.icone,
            raiz,
            alturaTotal,
            spec.w,
            spec.d,
            cacheMateriais.cobertura
        );
    }

    // Caixa única invisível para colisão de câmera / raycast rápido (evita testar andar por andar)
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
 * Cria o conjunto de 4 prédios de teste no playground (incluindo dois encaixados
 * lado a lado com encaixarPredio), registrando colisores, dados e sombras.
 */
export function criarPrediosPlayground(scene, { buildingData, cameraObstacleMeshes, sombras }) {
    const cacheMateriais = {
        andares: {
            terreo: criarMateriaisAndar(scene, 'terreo'),
            padrao4: criarMateriaisAndar(scene, 'padrao4'),
            largo: criarMateriaisAndar(scene, 'largo'),
        },
        cobertura: criarMateriaisCobertura(scene),
    };

    // 1) Torre fina "Loja de Música" (4 janelas por andar + fone luminoso no topo com reflexo)
    const specMusica = {
        nome: 'predioMusica',
        x: -8.6,
        z: 6.2,
        w: 3.6,
        d: 3.6,
        andares: ['terreo', 'padrao4', 'padrao4', 'padrao4'],
        icone: 'fone',
    };

    // 2) Bloco baixo e largo com janelas mais amplas (fácil de ver o brilho do ícone de cima/ângulo)
    const specGaleria = {
        nome: 'predioGaleria',
        x: -8.2,
        z: -5.4,
        w: 5.6,
        d: 3.6,
        andares: ['terreo', 'largo'],
        icone: 'balao',
    };

    // 3) Torre padrão do lado leste (3 andares + ícone de gráfico)
    const specTorreLeste = {
        nome: 'predioTorreLeste',
        x: 8.6,
        z: 5.2,
        w: 3.8,
        d: 3.8,
        andares: ['terreo', 'padrao4', 'padrao4'],
        icone: 'grafico',
    };

    // 4) Ala larga encaixada perfeitamente ao sul da Torre Leste (demonstra encaixe modular)
    const dimAnexo = { w: 3.8, d: 5.0 };
    const posAnexo = encaixarPredio(specTorreLeste, dimAnexo, 'sul', 'centro');
    const specAnexoLeste = {
        nome: 'predioAnexoLeste',
        x: posAnexo.x,
        z: posAnexo.z,
        w: dimAnexo.w,
        d: dimAnexo.d,
        andares: ['terreo', 'largo'],
        icone: 'fone',
    };

    const specs = [specMusica, specGaleria, specTorreLeste, specAnexoLeste];
    const predios = [];

    for (const spec of specs) {
        const predio = criarPredioModular(scene, spec, cacheMateriais);
        predios.push(predio);
        buildingData.push(predio.dados);
        cameraObstacleMeshes.push(predio.colisor);
        sombras?.registrar(predio.malhas, true);
    }

    return {
        predios,
        cacheMateriais,
        criarPredio: (spec) => criarPredioModular(scene, spec, cacheMateriais),
    };
}
