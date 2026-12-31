// Fase Cidade — construída 100% com os módulos globais reutilizáveis (predios.js, arvores.js, postes.js).
// Layout simétrico esquerda/direita a partir da avenida central larga mão dupla,
// ruas laterais menores com faixas de pedestres antes da entrada na avenida principal,
// quadras com calçada elevada + meio-fio branco + gramado, prédios altos no centro e baixos nas bordas,
// tudo mesclado por quarteirão (Chunk) p/ Frustum Culling + Fog Culling (penumbra) no celular.

import { criarCachePredios, criarBlocoPredios, encaixarPredio } from './predios.js';
import { criarMontanhasHorizonte } from './montanhas.js';
import { criarCacheArvores, criarBlocoArvores } from './arvores.js';
import {
    criarMaterialCalcadaBlocos,
    aplicarUvCalcadaBlocos,
    criarMaterialGramaRealista,
    aplicarUvGrama,
    criarCacheMobiliario,
    criarBlocoMobiliario,
} from './mobiliario.js';

const { abs, min, max } = Math;
const clamp = BABYLON.Scalar.Clamp;

function criarTexturaAsfaltoBase(scene, nome) {
    const { Texture } = BABYLON;
    const url = new URL('./' + nome + '.webp', import.meta.url).href;
    const tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    tex.anisotropicFilteringLevel = Math.min(8, scene.getEngine().getCaps().maxAnisotropy || 1);
    return tex;
}

function criarSuperficieAndavel(quadras, superficiesExtras = []) {
    const alturaCalcada = 0.14;
    const inset = (q, x, z) => min(q.rx - abs(x - q.x), q.rz - abs(z - q.z));
    const floor = (x, z) => {
        let y = 0;
        for (let i = 0; i < quadras.length; i++) {
            if (inset(quadras[i], x, z) >= 0) { y = alturaCalcada; break; }
        }
        for (let i = 0; i < superficiesExtras.length; i++) {
            const s = superficiesExtras[i];
            if (inset(s, x, z) >= 0.02) y = max(y, s.topo);
        }
        return y;
    };
    floor.nearSteps = (x, z) => {
        for (let i = 0; i < quadras.length; i++) {
            const d = inset(quadras[i], x, z);
            if (d > -0.45 && d < 0.45) return true;
        }
        return false;
    };
    floor.guide = (x, z) => {
        let y = 0;
        for (let i = 0; i < quadras.length; i++) {
            const f = clamp(0.5 + inset(quadras[i], x, z) / 0.45, 0, 1);
            if (f > 0) y = max(y, alturaCalcada * f);
        }
        for (let i = 0; i < superficiesExtras.length; i++) {
            const s = superficiesExtras[i];
            if (inset(s, x, z) >= 0.02) y = max(y, s.topo);
        }
        return y;
    };
    // Retorna 'grama' assim que o personagem sai da calçada (1.6m) e pisa no gramado,
    // ignorando quando está em cima de banco ou cerca viva.
    floor.surfaceType = (x, z) => {
        for (let i = 0; i < superficiesExtras.length; i++) {
            if (inset(superficiesExtras[i], x, z) >= 0.02) return 'concreto';
        }
        for (let i = 0; i < quadras.length; i++) {
            if (inset(quadras[i], x, z) >= 1.75) return 'grama';
        }
        return 'concreto';
    };
    return floor;
}

export function criarFaseCidade(scene, { buildingData, cameraObstacleMeshes, sombras, postes }) {
    const { Mesh, MeshBuilder, StandardMaterial, Color3, VertexBuffer } = BABYLON;

    // === 1. PISO ASFÁLTICO DA CIDADE (reutilizando asfalto.webp + relevo.webp globais) ===
    const normalAsfalto = criarTexturaAsfaltoBase(scene, 'relevo');
    normalAsfalto.level = 0.58;
    const matAsfalto = new StandardMaterial('cidade_asfalto', scene);
    matAsfalto.diffuseTexture = criarTexturaAsfaltoBase(scene, 'asfalto');
    matAsfalto.bumpTexture = normalAsfalto;
    matAsfalto.specularColor = new Color3(0.018, 0.018, 0.018);
    matAsfalto.specularPower = 16;

    const larguraMundo = 124;
    const profMundo = 116;
    const piso = MeshBuilder.CreateGround('CidadeAsfalto', { width: larguraMundo, height: profMundo }, scene);
    const uv = piso.getVerticesData(VertexBuffer.UVKind);
    for (let i = 0; i < uv.length; i += 2) {
        uv[i] *= larguraMundo / 4;
        uv[i + 1] *= profMundo / 4;
    }
    piso.setVerticesData(VertexBuffer.UVKind, uv);
    piso.material = matAsfalto;
    piso.freezeWorldMatrix();
    sombras?.registrar([piso], false);

    // === 2. SINALIZAÇÃO VIÁRIA COM TEXTURA MIPMAPPED (anti-aliasing por hardware: elimina 100% o picotado no horizonte!) ===
    // AF 2x + receiveShadows = false nas fitas transparentes evita overdraw de sombra na GPU do celular
    const maxAniso = Math.min(2, scene.getEngine().getCaps().maxAnisotropy || 1);

    // Textura da faixa amarela dupla (fita larga de 0.72m com 2 faixas suaves + bordas transparentes)
    const texAmarela = new BABYLON.DynamicTexture('cidade_faixa_amarela_tex', { width: 128, height: 8 }, scene, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    texAmarela.hasAlpha = true;
    texAmarela.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    texAmarela.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    texAmarela.anisotropicFilteringLevel = maxAniso;
    {
        const ctx = texAmarela.getContext();
        ctx.clearRect(0, 0, 128, 8);
        const desenharFaixaSuave = (x0, x1) => {
            const g = ctx.createLinearGradient(x0 - 2, 0, x1 + 2, 0);
            g.addColorStop(0.0, 'rgba(229, 180, 42, 0)');
            g.addColorStop(0.12, 'rgba(229, 180, 42, 0.96)');
            g.addColorStop(0.88, 'rgba(229, 180, 42, 0.96)');
            g.addColorStop(1.0, 'rgba(229, 180, 42, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(x0 - 2, 0, (x1 - x0) + 4, 8);
        };
        // Duas faixas de ~0.14m dentro de uma fita de 0.72m (centro transparente de ~0.13m)
        desenharFaixaSuave(29, 53);
        desenharFaixaSuave(75, 99);
        texAmarela.update(true);
    }
    const matAmarelo = new StandardMaterial('cidade_faixa_amarela', scene);
    matAmarelo.diffuseTexture = texAmarela;
    matAmarelo.useAlphaFromDiffuseTexture = true;
    matAmarelo.diffuseColor = Color3.White();
    matAmarelo.specularColor = Color3.Black();
    matAmarelo.freeze();

    // Textura suave mipmapped para traços brancos tracejados (evita picotado lateral/distante)
    const texTracoBranco = new BABYLON.DynamicTexture('cidade_traco_branco_tex', { width: 64, height: 64 }, scene, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    texTracoBranco.hasAlpha = true;
    texTracoBranco.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    texTracoBranco.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    texTracoBranco.anisotropicFilteringLevel = maxAniso;
    {
        const ctx = texTracoBranco.getContext();
        ctx.clearRect(0, 0, 64, 64);
        const g = ctx.createLinearGradient(18, 0, 46, 0);
        g.addColorStop(0.0, 'rgba(220, 225, 232, 0)');
        g.addColorStop(0.18, 'rgba(220, 225, 232, 0.96)');
        g.addColorStop(0.82, 'rgba(220, 225, 232, 0.96)');
        g.addColorStop(1.0, 'rgba(220, 225, 232, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(18, 5, 28, 54);
        texTracoBranco.update(true);
    }
    const matTracoBranco = new StandardMaterial('cidade_traco_branco', scene);
    matTracoBranco.diffuseTexture = texTracoBranco;
    matTracoBranco.useAlphaFromDiffuseTexture = true;
    matTracoBranco.diffuseColor = Color3.White();
    matTracoBranco.specularColor = Color3.Black();
    matTracoBranco.freeze();

    const matBrancoViario = new StandardMaterial('cidade_faixa_branca', scene);
    matBrancoViario.diffuseColor = Color3.FromHexString('#dce1e8');
    matBrancoViario.specularColor = Color3.Black();
    matBrancoViario.freeze();

    const pecasTracos = [];
    const pecasBrancas = [];

    // Avenida central larga (X = 0, largura 11m: de -5.5 a +5.5), mão dupla em 1 única fita mipmapped!
    const yMarca = 0.014;
    const malhaAmarela = MeshBuilder.CreateGround('CidadeFaixasAmarelas', { width: 0.72, height: 102 }, scene);
    malhaAmarela.position.set(0, yMarca, 0);
    malhaAmarela.material = matAmarelo;
    malhaAmarela.isPickable = false;
    malhaAmarela.receiveShadows = false;
    malhaAmarela.doNotSyncBoundingInfo = true;
    malhaAmarela.freezeWorldMatrix();

    // Faixas brancas tracejadas separando as 2 faixas de cada sentido da avenida central
    for (const xFaixa of [-2.75, 2.75]) {
        for (let z = -48; z <= 48; z += 4.6) {
            if (Math.abs(z) < 3.4 || Math.abs(z - 22) < 3.4 || Math.abs(z + 22) < 3.4) continue;
            const traco = MeshBuilder.CreateGround('av_traco', { width: 0.36, height: 2.45 }, scene);
            traco.position.set(xFaixa, yMarca, z);
            pecasTracos.push(traco);
        }
    }

    // Ruas laterais menores (em Z = -22, 0, +22; largura 6.2m) + FAIXAS DE PEDESTRES antes de entrar na avenida principal!
    const zRuasLaterais = [-22, 0, 22];
    for (const zRua of zRuasLaterais) {
        // Linha central tracejada nas pistas menores (esquerda e direita)
        for (const lado of [-1, 1]) {
            for (let x = 9.5; x <= 46; x += 4.2) {
                if (Math.abs(x - 25.5) < 3.0) continue;
                const traco = MeshBuilder.CreateGround('rua_traco', { width: 0.32, height: 2.2 }, scene);
                traco.rotation.y = Math.PI * 0.5;
                traco.position.set(lado * x, yMarca, zRua);
                pecasTracos.push(traco);
            }

            // FAIXA DE PEDESTRES cruzando a pista menor (X = ±6.75), simbolizando parada antes da avenida principal!
            const xZebra = lado * 6.75;
            const numListras = 6;
            const larguraTotalZebra = 5.0;
            const passoZ = larguraTotalZebra / numListras;
            for (let k = 0; k < numListras; k++) {
                const lz = zRua - larguraTotalZebra * 0.5 + (k + 0.5) * passoZ;
                const listra = MeshBuilder.CreateGround('zebra', { width: 1.85, height: 0.42 }, scene);
                listra.position.set(xZebra, yMarca + 0.002, lz);
                pecasBrancas.push(listra);
            }
            // Linha de retenção (pare) logo antes da faixa de pedestres para quem vem da pista menor
            const retencao = MeshBuilder.CreateGround('pare', { width: 0.22, height: 2.6 }, scene);
            retencao.position.set(lado * 8.15, yMarca + 0.002, zRua + (lado === 1 ? -1.4 : 1.4));
            pecasBrancas.push(retencao);
        }
    }

    const malhaTracos = Mesh.MergeMeshes(pecasTracos, true, true, undefined, false, false);
    if (malhaTracos) {
        malhaTracos.name = 'CidadeTracosBrancos';
        malhaTracos.material = matTracoBranco;
        malhaTracos.isPickable = false;
        malhaTracos.receiveShadows = false;
        malhaTracos.doNotSyncBoundingInfo = true;
        malhaTracos.freezeWorldMatrix();
    }

    const malhaBranca = Mesh.MergeMeshes(pecasBrancas, true, true, undefined, false, false);
    if (malhaBranca) {
        malhaBranca.name = 'CidadeFaixasBrancas';
        malhaBranca.material = matBrancoViario;
        malhaBranca.isPickable = false;
        malhaBranca.receiveShadows = true;
        malhaBranca.freezeWorldMatrix();
    }

    // === 3. MATERIAIS COMPARTILHADOS DAS QUADRAS (Calçada em blocos de cimento, meio-fio branco, grama) ===
    const matCalcada = criarMaterialCalcadaBlocos(scene);

    const matMeioFio = new StandardMaterial('cidade_meio_fio_branco', scene);
    matMeioFio.diffuseColor = Color3.FromHexString('#dde2ea').scale(0.76);
    matMeioFio.specularColor = Color3.Black();
    matMeioFio.freeze();

    const matGrama = criarMaterialGramaRealista(scene);

    const cachePredios = criarCachePredios(scene);
    const cacheArvores = criarCacheArvores(scene);
    const cacheMob = criarCacheMobiliario(scene);

    // === 4. QUADRAS SIMÉTRICAS (Esquerda e Direita espelhadas em X a partir da avenida central!) ===
    const colunas = [
        { cx: 14.0, w: 17.0, interna: true },
        { cx: 36.5, w: 16.0, interna: false },
    ];
    const linhasZ = [-33, -11, 11, 33];
    const dQuadra = 15.8;
    const hCalcada = 0.14;

    const quadrasAndaveis = [];
    const superficiesMob = [];
    const superficesSolo = [piso];
    const blocosCidade = []; // { x, z, malhas, ativo }

    for (const lado of [-1, 1]) {
        const prefixoLado = lado < 0 ? 'E' : 'D';
        const frenteAvenida = lado < 0 ? 'leste' : 'oeste';
        const anguloPosteAv = lado < 0 ? 0 : Math.PI;
        const rotBancoAv = lado < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        for (let c = 0; c < colunas.length; c++) {
            const col = colunas[c];
            const qx = lado * col.cx;

            for (let r = 0; r < linhasZ.length; r++) {
                const qz = linhasZ[r];
                const idBloco = `Q_${prefixoLado}_C${c}_L${r}`;
                const malhasBloco = [];

                quadrasAndaveis.push({ x: qx, z: qz, rx: col.w * 0.5, rz: dQuadra * 0.5 });

                // --- Calçada elevada com divisórias de blocos de cimento + meio-fio branco + gramado ---
                const calcada = MeshBuilder.CreateBox(`${idBloco}_calc`, { width: col.w, height: hCalcada, depth: dQuadra }, scene);
                calcada.position.set(qx, hCalcada * 0.5, qz);
                aplicarUvCalcadaBlocos(calcada, col.w, dQuadra);
                calcada.material = matCalcada;
                calcada.isPickable = false;
                calcada.receiveShadows = true;
                calcada.freezeWorldMatrix();
                malhasBloco.push(calcada);

                // Pintura branca em volta da borda da calçada (meio-fio pintado)
                const bordas = [];
                const espBorda = 0.24;
                const yBorda = hCalcada + 0.008;
                for (const sz of [-1, 1]) {
                    const b = MeshBuilder.CreateGround(`${idBloco}_bfz`, { width: col.w, height: espBorda }, scene);
                    b.position.set(qx, yBorda, qz + sz * (dQuadra * 0.5 - espBorda * 0.5));
                    bordas.push(b);
                }
                for (const sx of [-1, 1]) {
                    const b = MeshBuilder.CreateGround(`${idBloco}_bfx`, { width: espBorda, height: dQuadra - espBorda * 2 }, scene);
                    b.position.set(qx + sx * (col.w * 0.5 - espBorda * 0.5), yBorda, qz);
                    bordas.push(b);
                }
                const mBorda = Mesh.MergeMeshes(bordas, true, true, undefined, false, false);
                if (mBorda) {
                    mBorda.name = `${idBloco}_meiofio`;
                    mBorda.material = matMeioFio;
                    mBorda.isPickable = false;
                    mBorda.receiveShadows = true;
                    mBorda.freezeWorldMatrix();
                    malhasBloco.push(mBorda);
                }

                // Gramado interno ao redor dos prédios (deixa 1.6m de calçada livre em toda a volta)
                const grama = MeshBuilder.CreateGround(`${idBloco}_grama`, {
                    width: col.w - 3.2,
                    height: dQuadra - 3.2,
                }, scene);
                grama.position.set(qx, hCalcada + 0.006, qz);
                aplicarUvGrama(grama, col.w - 3.2, dQuadra - 3.2, 5.5);
                grama.material = matGrama;
                grama.isPickable = false;
                grama.receiveShadows = true;
                grama.freezeWorldMatrix();
                malhasBloco.push(grama);

                const specsPredios = [];
                const specsArvores = [];
                const specsPostes = [];
                const specsCercas = [];
                const specsBancos = [];

                const alterna = (r + c) % 2 === 0;
                const temaA = alterna ? 'escuro' : 'branco';
                const temaB = alterna ? 'branco' : 'escuro';
                const icones = ['fone', 'balao', 'grafico'];

                if (col.interna) {
                    const xFrente = qx - lado * 3.4;
                    const xFundo = qx + lado * 3.3;

                    const torrePrincipal = {
                        nome: `${idBloco}_torreA`,
                        tema: temaA,
                        x: xFrente,
                        z: qz - 2.3,
                        w: 4.2,
                        d: 4.2,
                        andares: r === 1 || r === 2
                            ? ['terreo', 'padrao4', 'padrao4', 'padrao4', 'padrao4']
                            : ['terreo', 'padrao4', 'padrao4', 'padrao4'],
                        icone: icones[(r + c) % icones.length],
                        frente: frenteAvenida,
                    };
                    const dimAnexo = { w: 4.2, d: 4.6 };
                    const posAnexo = encaixarPredio(torrePrincipal, dimAnexo, 'norte', 'centro');
                    const anexoFrente = {
                        nome: `${idBloco}_anexoA`,
                        tema: temaB,
                        x: posAnexo.x,
                        z: posAnexo.z,
                        w: dimAnexo.w,
                        d: dimAnexo.d,
                        andares: ['terreo', 'largo', 'largo'],
                        icone: icones[(r + 1) % icones.length],
                        frente: frenteAvenida,
                    };

                    const blocoFundo = {
                        nome: `${idBloco}_fundo`,
                        tema: temaB,
                        x: xFundo,
                        z: qz,
                        w: 4.4,
                        d: 5.2,
                        andares: ['terreo', 'largo', 'largo'],
                        icone: null,
                        frente: lado < 0 ? 'oeste' : 'leste',
                    };

                    specsPredios.push(torrePrincipal, anexoFrente, blocoFundo);

                    const cores = ['verdeEscuro', 'verdeClaro', 'laranja'];
                    const modelos = ['redonda', 'pontuda', 'tripla'];
                    const pontosArv = [
                        { x: qx + lado * 5.8, z: qz - 5.1 },
                        { x: qx + lado * 5.8, z: qz + 5.1 },
                        { x: qx - lado * 0.2, z: qz - 5.3 },
                        { x: qx - lado * 0.2, z: qz + 5.3 },
                        { x: qx - lado * 5.9, z: qz - 5.4 },
                        { x: qx - lado * 5.9, z: qz + 5.4 },
                    ];
                    pontosArv.forEach((pt, idx) => {
                        specsArvores.push({
                            x: pt.x,
                            z: pt.z,
                            y: hCalcada,
                            modelo: modelos[(r + idx) % modelos.length],
                            cor: cores[(r + idx * 2) % cores.length],
                            escala: 0.90 + ((idx + r) % 3) * 0.10,
                        });
                    });

                    // Divisórias de grama (cercas vivas) nas bordas norte/sul do gramado da quadra
                    specsCercas.push(
                        { x: qx + lado * 2.8, z: qz - 6.0, y: hCalcada, w: 3.4, d: 0.34 },
                        { x: qx + lado * 2.8, z: qz + 6.0, y: hCalcada, w: 3.4, d: 0.34 }
                    );

                    // Bancos de praça na calçada de frente para a avenida principal
                    specsBancos.push(
                        { x: qx - lado * 6.9, z: qz - 1.6, y: hCalcada, rotacao: rotBancoAv },
                        { x: qx - lado * 6.9, z: qz + 2.2, y: hCalcada, rotacao: rotBancoAv }
                    );

                    specsPostes.push(
                        { x: qx - lado * (col.w * 0.5 - 0.65), z: qz - 4.5, y: hCalcada, angulo: anguloPosteAv },
                        { x: qx - lado * (col.w * 0.5 - 0.65), z: qz + 4.5, y: hCalcada, angulo: anguloPosteAv }
                    );
                } else {
                    const p1 = {
                        nome: `${idBloco}_baixoA`,
                        tema: temaA,
                        x: qx - lado * 2.8,
                        z: qz - 2.6,
                        w: 4.8,
                        d: 3.8,
                        andares: ['terreo', 'largo'],
                        icone: r % 2 === 0 ? icones[r % icones.length] : null,
                        frente: frenteAvenida,
                    };
                    const p2 = {
                        nome: `${idBloco}_baixoB`,
                        tema: temaB,
                        x: qx + lado * 2.6,
                        z: qz + 2.4,
                        w: 4.2,
                        d: 4.0,
                        andares: ['terreo', 'padrao4'],
                        icone: null,
                        frente: frenteAvenida,
                    };
                    specsPredios.push(p1, p2);

                    const cores = ['verdeClaro', 'verdeEscuro', 'laranja'];
                    const modelos = ['tripla', 'redonda', 'pontuda'];
                    const pontosArv = [
                        { x: qx - lado * 5.4, z: qz + 3.6 },
                        { x: qx + lado * 4.8, z: qz - 4.4 },
                        { x: qx - lado * 1.4, z: qz + 4.6 },
                        { x: qx + lado * 1.4, z: qz - 4.6 },
                        { x: qx + lado * 5.6, z: qz + 4.8 },
                    ];
                    pontosArv.forEach((pt, idx) => {
                        specsArvores.push({
                            x: pt.x,
                            z: pt.z,
                            y: hCalcada,
                            modelo: modelos[(r + idx) % modelos.length],
                            cor: cores[(r + idx) % cores.length],
                            escala: 0.90 + (idx % 3) * 0.12,
                        });
                    });

                    // Divisórias de grama + bancos acolhedores nas quadras externas
                    specsCercas.push(
                        { x: qx - lado * 3.0, z: qz + 6.0, y: hCalcada, w: 4.4, d: 0.34 },
                        { x: qx + lado * 2.6, z: qz - 6.0, y: hCalcada, w: 4.4, d: 0.34 }
                    );
                    specsBancos.push(
                        { x: qx - lado * 6.4, z: qz - 2.6, y: hCalcada, rotacao: rotBancoAv },
                        { x: qx + lado * 0.2, z: qz + 6.6, y: hCalcada, rotacao: Math.PI }
                    );

                    specsPostes.push({
                        x: qx - lado * (col.w * 0.5 - 0.65),
                        z: qz,
                        y: hCalcada,
                        angulo: anguloPosteAv,
                    });
                }

                // Mescla cada quarteirão (Chunk) separadamente p/ Frustum Culling + Fog Culling!
                const blocoPred = criarBlocoPredios(scene, specsPredios, cachePredios);
                for (const d of blocoPred.dadosPredios) buildingData.push(d);
                for (const colisor of blocoPred.colisores) cameraObstacleMeshes.push(colisor);
                sombras?.registrar(blocoPred.malhasComSombra, true);
                malhasBloco.push(...blocoPred.todasMalhas);

                const blocoArv = criarBlocoArvores(scene, specsArvores, cacheArvores, idBloco);
                sombras?.registrar(blocoArv.malhasSombra, true);
                for (const m of blocoArv.todasMalhas) {
                    if (m.name.includes('_copa_')) m.receiveShadows = false;
                }
                for (const tr of blocoArv.obstaculosTronco) buildingData.push(tr);
                malhasBloco.push(...blocoArv.todasMalhas);

                const blocoMob = criarBlocoMobiliario(scene, { cercas: specsCercas, bancos: specsBancos }, cacheMob, idBloco);
                sombras?.registrar(blocoMob.malhasSombra, true);
                for (const cCol of blocoMob.colisoes) buildingData.push(cCol);
                superficiesMob.push(...blocoMob.superficies);
                malhasBloco.push(...blocoMob.todasMalhas);

                const blocoPost = postes.criarBlocoPostes(specsPostes, idBloco);
                sombras?.registrar(blocoPost.malhasSombra, true);
                for (const pCol of blocoPost.obstaculosPostes) buildingData.push(pCol);
                malhasBloco.push(...blocoPost.malhasSombra);

                blocosCidade.push({ x: qx, z: qz, malhas: malhasBloco, ativo: true });
            }
        }
    }

    const floorHeight = criarSuperficieAndavel(quadrasAndaveis, superficiesMob);

    // Desliga quarteirões além da penumbra (Fog Culling por bloco sem cortar Sol, Lua ou Estrelas!)
    function atualizarPenumbra(pos, ehNoite) {
        const raioCorte = ehNoite ? 50 : 80;
        const raioSq = raioCorte * raioCorte;
        for (let i = 0; i < blocosCidade.length; i++) {
            const b = blocosCidade[i];
            const dx = b.x - pos.x;
            const dz = b.z - pos.z;
            const visivel = (dx * dx + dz * dz) <= raioSq;
            if (b.ativo !== visivel) {
                b.ativo = visivel;
                for (const m of b.malhas) m.setEnabled(visivel);
            }
        }
    }

    return {
        asfalto: superficesSolo,
        floorHeight,
        spawn: { x: 0, z: -11 },
        limites: { tipo: 'retangulo', xMax: 49, zMax: 46 },
        atualizarPenumbra,
        atualizarHorizonte: criarMontanhasHorizonte(scene),
        atualizarArvores: cacheArvores.atualizarInteracao,
    };
}
