// Módulo global reutilizável de Árvores Low-Poly Interativas (3 modelos x 3 cores):
// - 'redonda': copa esférica facetada clássica
// - 'pontuda': copa cônica/gota realmente pontuda para cima
// - 'tripla': 1 copa maior central + 2 copas menores laterais sustentadas por 3 galhos
//
// Performance + Interação:
// - Troncos e galhos são mesclados por bloco (1 draw call por bloco).
// - Copas usam instanciamento por hardware (createInstance a partir de 9 mestres), mantendo
//   pouquíssimos draw calls e permitindo que CADA copa balance individualmente na direção do
//   movimento da Lia quando ela pula atravessando as folhas no ar!
// - Ao atravessar a copa em movimento no ar, caem folhinhas na mesma cor da árvore em
//   2 padrões diferentes (arco suave ou espiral) que atravessam o chão sem acumular.

export const CORES_ARVORES = Object.freeze({
    verdeEscuro: '#4a7a56',
    verdeClaro: '#81a65c',
    laranja: '#e88b28',
});

// Paletas de 3 tons por cor de árvore (topo iluminado, corpo médio e sombra inversa na base/avesso):
// - laranja: dourado-claro no topo -> laranja quente no meio -> vermelho-ferrugem profundo na sombra
// - verdeClaro: oliva-sol claro no topo -> verde-campo no meio -> verde-musgo frio na sombra
// - verdeEscuro: verde-folha claro no topo -> verde-floresta no meio -> verde-azulado profundo na sombra
const PALETAS_COPA = Object.freeze({
    laranja: { claro: '#ffe052', medio: '#ea7c20', sombra: '#96271c' },
    verdeClaro: { claro: '#c2de5a', medio: '#73a846', sombra: '#316241' },
    verdeEscuro: { claro: '#7cb55c', medio: '#3d7047', sombra: '#1b3e3d' },
});

export const MODELOS_ARVORES = Object.freeze(['redonda', 'pontuda', 'tripla']);

function aplicarDegradeTresTons(mesh, paleta) {
    const { Color3, VertexBuffer, Scalar } = BABYLON;
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const norm = mesh.getVerticesData(VertexBuffer.NormalKind);
    if (!pos || !norm) return;

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < pos.length; i += 3) {
        if (pos[i] < minY) minY = pos[i];
        if (pos[i] > maxY) maxY = pos[i];
    }
    const spanY = Math.max(0.001, maxY - minY);

    const cClaro = Color3.FromHexString(paleta.claro);
    const cMedio = Color3.FromHexString(paleta.medio);
    const cSombra = Color3.FromHexString(paleta.sombra);
    const cOut = new Color3();

    const numVerts = pos.length / 3;
    const cores = new Float32Array(numVerts * 4);
    for (let i = 0; i < numVerts; i++) {
        const y = pos[i * 3 + 1];
        const nx = norm[i * 3];
        const ny = norm[i * 3 + 1];
        const nz = norm[i * 3 + 2];

        const tY = (y - minY) / spanY;
        // Combina altura da copa + orientação da faceta (sol vindo de cima/frente, sombra inversa por baixo/trás)
        const nLuz = (nx * 0.28 + ny * 0.88 + nz * 0.24) * 0.5 + 0.5;
        const t = Scalar.Clamp(tY * 0.56 + nLuz * 0.44, 0, 1);

        if (t < 0.48) {
            Color3.LerpToRef(cSombra, cMedio, t / 0.48, cOut);
        } else {
            Color3.LerpToRef(cMedio, cClaro, (t - 0.48) / 0.52, cOut);
        }

        cores[i * 4] = cOut.r;
        cores[i * 4 + 1] = cOut.g;
        cores[i * 4 + 2] = cOut.b;
        cores[i * 4 + 3] = 1.0;
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, cores, false);
}

function criarGalho(scene, nome, origem, destino, diamBase, diamPonta) {
    const { MeshBuilder, Vector3, Quaternion } = BABYLON;
    const delta = destino.subtract(origem);
    const comprimento = delta.length();
    const galho = MeshBuilder.CreateCylinder(nome, {
        height: comprimento,
        diameterBottom: diamBase,
        diameterTop: diamPonta,
        tessellation: 6,
    }, scene);
    galho.position.copyFrom(origem.add(destino).scale(0.5));
    const dir = delta.normalize();
    galho.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir, new Quaternion());
    return galho;
}

function criarCopaPontuda(scene, nome) {
    const { MeshBuilder, Vector3 } = BABYLON;
    const perfil = [
        new Vector3(0.01, 0.00, 0),
        new Vector3(0.42, 0.14, 0),
        new Vector3(0.84, 0.56, 0),
        new Vector3(0.76, 1.12, 0),
        new Vector3(0.46, 1.72, 0),
        new Vector3(0.16, 2.18, 0),
        new Vector3(0.00, 2.42, 0),
    ];
    const copa = MeshBuilder.CreateLathe(nome, {
        shape: perfil,
        tessellation: 7,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    }, scene);
    copa.convertToFlatShadedMesh();
    return copa;
}

// Coordenadas locais exatas dos galhos e copas da árvore tripla (garante encaixe perfeito em qualquer rotação)
const TRIPLA_ANG2 = 2.35;
const TRIPLA_COS2 = Math.cos(TRIPLA_ANG2);
const TRIPLA_SIN2 = Math.sin(TRIPLA_ANG2);
const TRIPLA_ALTURA_CENTRAL = 2.05;
const TRIPLA_GALHO1 = { x: 0.72, y: 1.76, z: 0 };
const TRIPLA_GALHO2 = { x: TRIPLA_COS2 * 0.68, y: 1.54, z: TRIPLA_SIN2 * 0.68 };

// Centros relativos ao pivô, usados tanto na malha quanto na folga de implantação.
const COPAS_TRIPLAS = [
    { x: 0, y: 0.44, z: 0, raio: 0.86 },
    { x: TRIPLA_GALHO1.x + 0.02, y: TRIPLA_GALHO1.y - TRIPLA_ALTURA_CENTRAL + 0.08, z: 0, raio: 0.56 },
    { x: TRIPLA_GALHO2.x + TRIPLA_COS2 * 0.02, y: TRIPLA_GALHO2.y - TRIPLA_ALTURA_CENTRAL + 0.08,
        z: TRIPLA_GALHO2.z + TRIPLA_SIN2 * 0.02, raio: 0.48 },
];

function ajustarTripla(spec, rotacao, predios, gramado) {
    if (!predios?.length) return { x: spec.x, z: spec.z, rotacao };
    const escala = spec.escala || 1;
    const vizinhos = predios.filter(p => Math.abs(spec.x - p.x) <= p.w / 2 + 3 &&
        Math.abs(spec.z - p.z) <= p.d / 2 + 3);
    const folgaBalanco = 0.21;
    const posicaoLivre = (x, z, rot) => COPAS_TRIPLAS.every(copa => {
        const centro = rotacionarLocalY(copa.x * escala, copa.z * escala, rot);
        const cx = x + centro.x;
        const cz = z + centro.z;
        const raio = copa.raio * escala + folgaBalanco;
        return vizinhos.every(p => {
            const dx = Math.max(0, Math.abs(cx - p.x) - p.w / 2);
            const dz = Math.max(0, Math.abs(cz - p.z) - p.d / 2);
            return dx * dx + dz * dz >= raio * raio;
        });
    });
    const orientacaoLivre = (x, z) => {
        if (posicaoLivre(x, z, rotacao)) return rotacao;
        for (let graus = 10; graus <= 180; graus += 10) {
            const ajuste = graus * Math.PI / 180;
            if (posicaoLivre(x, z, rotacao + ajuste)) return rotacao + ajuste;
            if (posicaoLivre(x, z, rotacao - ajuste)) return rotacao - ajuste;
        }
        return null;
    };
    const giro = orientacaoLivre(spec.x, spec.z);
    if (giro !== null) return { x: spec.x, z: spec.z, rotacao: giro };

    // Se a copa maior encostar, girar o tronco sozinho não resolve.
    // Procura o primeiro ponto livre próximo, dentro do gramado da própria quadra.
    for (let passo = 1; passo <= 12; passo++) {
        const distancia = passo * 0.08;
        for (let i = 0; i < 12; i++) {
            const angulo = i * Math.PI / 6;
            const x = spec.x + Math.cos(angulo) * distancia;
            const z = spec.z + Math.sin(angulo) * distancia;
            if (gramado && (Math.abs(x - gramado.x) > gramado.rx || Math.abs(z - gramado.z) > gramado.rz)) continue;
            const orientacao = orientacaoLivre(x, z);
            if (orientacao !== null) return { x, z, rotacao: orientacao };
        }
    }
    return { x: spec.x, z: spec.z, rotacao };
}

function rotacionarLocalY(lx, lz, rot) {
    // Mesma matriz RotationY (left-handed) usada pelo Babylon em inst.rotation.y = rot
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

function criarMestreCopa(scene, modelo, cor, material) {
    const { Mesh, MeshBuilder } = BABYLON;
    let mestre;
    if (modelo === 'pontuda') {
        mestre = criarCopaPontuda(scene, `mestre_copa_${modelo}_${cor}`);
    } else if (modelo === 'tripla') {
        // Pivô na altura do topo do tronco central (y = 0 local = TRIPLA_ALTURA_CENTRAL no mundo)
        const pecas = COPAS_TRIPLAS.map(({ x, y, z, raio }, i) => {
            const copa = MeshBuilder.CreateIcoSphere(`tripla_${i}`, { radius: raio, subdivisions: 2, flat: true }, scene);
            copa.position.set(x, y, z);
            return copa;
        });

        mestre = Mesh.MergeMeshes(pecas, true, true, undefined, false, false);
        mestre.name = `mestre_copa_${modelo}_${cor}`;
    } else {
        mestre = MeshBuilder.CreateIcoSphere(`mestre_copa_${modelo}_${cor}`, {
            radius: 0.96,
            subdivisions: 2,
            flat: true,
        }, scene);
        // Eleva vértices para que o pivô fique na base da copa (balança a partir do topo do tronco!)
        mestre.position.y = 0.52;
        mestre.bakeCurrentTransformIntoVertices();
    }
    aplicarDegradeTresTons(mestre, PALETAS_COPA[cor] || PALETAS_COPA.verdeEscuro);
    mestre.material = material;
    mestre.isVisible = false;
    mestre.isPickable = false;
    mestre.receiveShadows = false;
    return mestre;
}

/**
 * Pool leve de folhinhas 3D caindo em 2 padrões distintos (arco suave e espiral).
 * - Geometria 3D volumétrica (octaedro achatado): nunca some ao girar de lado para a câmera.
 * - Caem até tocar o chão/calçada real, ficam pousadas por 5 segundos e depois vão ficando
 *   transparentes suavemente até sumir.
 */
function criarSistemaFolhas(scene, copasMat) {
    const { MeshBuilder } = BABYLON;
    const pool = [];
    const totalPool = 96; // Folga confortável para múltiplas batidas na árvore + rajadas de vento sem roubar folhas esmaecendo

    for (let i = 0; i < totalPool; i++) {
        // Folha 3D low-poly (8 triângulos, formato losango encorpado — visível de qualquer ângulo!)
        const folha = MeshBuilder.CreatePolyhedron(`folha_part_${i}`, {
            type: 1,
            sizeX: 0.115,
            sizeY: 0.026,
            sizeZ: 0.075,
        }, scene);
        folha.material = copasMat.verdeEscuro;
        folha.isPickable = false;
        folha.receiveShadows = false;
        // Evita que o frustum culling ache que as folhas estão presas na origem (0,0,0) quando você gira a câmera!
        folha.alwaysSelectAsActiveMesh = true;
        folha.visibility = 1;
        folha.setEnabled(false);
        pool.push({
            mesh: folha,
            ativa: false,
            estado: 'caindo', // 'caindo' -> 'pousada' (5s, pode girar com rajada!) -> 'sumindo' (1.2s)
            idade: 0,
            tempoChao: 0,
            vx: 0, vy: 0, vz: 0,
            fase: 0,
            padrao: 0,
            spinX: 0, spinY: 0, spinZ: 0,
            emArrasto: false,
            tempoArrasto: 0,
            cooldownArrasto: 0,
            podeArrastar: i % 3 !== 1, // ~66% das folhas no chão podem ser arrastadas/giradas por rajadas fortes
        });
    }

    let proximoIdx = 0;
    let contadorPadrao = 0;

    function obterSlotLivre() {
        for (let k = 0; k < pool.length; k++) {
            const idx = (proximoIdx + k) % pool.length;
            if (!pool[idx].ativa) {
                proximoIdx = (idx + 1) % pool.length;
                return pool[idx];
            }
        }
        return null; // Nunca rouba folhas ativas ou esmaecendo no chão!
    }

    function soltar(cx, cy, cz, dirX, dirZ, cor, qtdCustom = 14) {
        const mat = copasMat[cor] || copasMat.verdeEscuro;
        const padrao = contadorPadrao % 2; // Alterna entre 2 efeitos padrão (0 = arco aberto, 1 = espiral)
        contadorPadrao++;
        const qtd = qtdCustom;

        for (let i = 0; i < qtd; i++) {
            const p = obterSlotLivre();
            if (!p) break;
            const ang = (i / qtd) * Math.PI * 2 + padrao * 0.55;
            const raio = (padrao === 0 ? 0.52 : 0.34) + (i % 3) * 0.16;

            p.ativa = true;
            p.estado = 'caindo';
            p.idade = 0;
            p.tempoChao = 0;
            p.emArrasto = false;
            p.tempoArrasto = 0;
            p.cooldownArrasto = 0;
            p.padrao = padrao;
            p.fase = ang;
            p.mesh.material = mat;
            p.mesh.visibility = 1;
            p.mesh.position.set(
                cx + Math.cos(ang) * raio,
                cy + 0.12 + (i % 4) * 0.24,
                cz + Math.sin(ang) * raio
            );
            p.mesh.rotation.set(ang, ang * 1.3, ang * 0.5);
            p.mesh.setEnabled(true);

            if (padrao === 0) {
                p.vx = dirX * (0.95 + (i % 4) * 0.22) + Math.cos(ang) * 0.55;
                p.vy = 0.28 - (i % 3) * 0.16;
                p.vz = dirZ * (0.95 + (i % 4) * 0.22) + Math.sin(ang) * 0.55;
            } else {
                p.vx = dirX * 0.55 + Math.cos(ang) * 0.34;
                p.vy = -0.10 - (i % 3) * 0.15;
                p.vz = dirZ * 0.55 + Math.sin(ang) * 0.34;
            }
            p.spinX = 2.4 + (i % 3) * 1.1;
            p.spinY = 3.0 + (i % 2) * 1.3;
            p.spinZ = 2.0 + (i % 3) * 0.9;
        }
    }

    const TEMPO_NO_CHAO = 5.0;
    const TEMPO_FADE = 1.25;

    function atualizar(dt, alturaChao, vento) {
        const temVento = !!(vento && vento.ativo && vento.forcaAtual > 0.01);
        const ventoPushX = temVento ? vento.dirX * vento.forcaAtual * 1.55 : 0;
        const ventoPushZ = temVento ? vento.dirZ * vento.forcaAtual * 1.55 : 0;
        const rajadaForte = temVento && vento.rajada > 0.52;

        for (let i = 0; i < pool.length; i++) {
            const p = pool[i];
            if (!p.ativa) continue;

            if (p.estado === 'caindo') {
                p.idade += dt;
                const t = p.idade;
                const oscX = Math.sin(t * (p.padrao === 0 ? 5.0 : 7.2) + p.fase) * (p.padrao === 0 ? 0.52 : 0.68);
                const oscZ = Math.cos(t * (p.padrao === 0 ? 4.6 : 7.2) + p.fase) * (p.padrao === 0 ? 0.52 : 0.68);
                p.vy = Math.max(-1.65, p.vy - 1.55 * dt);
                p.vx *= Math.exp(-1.1 * dt);
                p.vz *= Math.exp(-1.1 * dt);

                // Vento empurra levemente na diagonal todas as folhas no ar (derrubadas pelo vento ou pela Lia!)
                p.mesh.position.x += (p.vx + oscX + ventoPushX) * dt;
                p.mesh.position.y += p.vy * dt;
                p.mesh.position.z += (p.vz + oscZ + ventoPushZ) * dt;
                p.mesh.rotation.x += p.spinX * dt;
                p.mesh.rotation.y += p.spinY * dt;
                p.mesh.rotation.z += p.spinZ * dt;

                const ySolo = alturaChao ? alturaChao(p.mesh.position.x, p.mesh.position.z) : 0;
                const yPouso = ySolo + 0.024;
                if (p.mesh.position.y <= yPouso || p.idade > 8.0) {
                    p.mesh.position.y = yPouso;
                    p.mesh.rotation.x = 0;
                    p.mesh.rotation.z = 0;
                    p.estado = 'pousada';
                    p.tempoChao = 0;
                }
            } else if (p.estado === 'pousada') {
                p.tempoChao += dt;
                if (p.cooldownArrasto > 0) p.cooldownArrasto -= dt;

                // Rajada forte de vento: descola e gira algumas folhas pousadas no chão, depois trava de novo!
                if (!p.emArrasto && rajadaForte && p.podeArrastar && p.cooldownArrasto <= 0 && p.tempoChao > 0.35 && p.tempoChao < TEMPO_NO_CHAO - 0.8) {
                    p.emArrasto = true;
                    p.tempoArrasto = 0.42 + (i % 3) * 0.14;
                    p.cooldownArrasto = 2.4;
                    p.vx = vento.dirX * (1.2 + vento.forcaAtual * 1.4);
                    p.vz = vento.dirZ * (1.2 + vento.forcaAtual * 1.4);
                    p.vy = 0.24 + (i % 2) * 0.12;
                }

                if (p.emArrasto) {
                    p.tempoArrasto -= dt;
                    p.vy -= 1.8 * dt;
                    p.vx *= Math.exp(-2.2 * dt);
                    p.vz *= Math.exp(-2.2 * dt);
                    p.mesh.position.x += p.vx * dt;
                    p.mesh.position.z += p.vz * dt;
                    const ySolo = alturaChao ? alturaChao(p.mesh.position.x, p.mesh.position.z) : 0;
                    const yPouso = ySolo + 0.024;
                    p.mesh.position.y = Math.max(yPouso, p.mesh.position.y + p.vy * dt);
                    p.mesh.rotation.y += (5.8 + (i % 3) * 1.6) * dt;
                    p.mesh.rotation.x += 3.2 * dt;

                    if (p.tempoArrasto <= 0 && p.mesh.position.y <= yPouso + 0.01) {
                        p.mesh.position.y = yPouso;
                        p.mesh.rotation.x = 0;
                        p.mesh.rotation.z = 0;
                        p.emArrasto = false;
                    }
                }

                if (p.tempoChao >= TEMPO_NO_CHAO) {
                    p.estado = 'sumindo';
                    p.tempoChao = 0;
                    p.emArrasto = false;
                }
            } else {
                p.tempoChao += dt;
                const frac = p.tempoChao / TEMPO_FADE;
                if (frac >= 1) {
                    p.ativa = false;
                    p.mesh.visibility = 1;
                    p.mesh.setEnabled(false);
                } else {
                    p.mesh.visibility = 1 - frac;
                }
            }
        }
    }

    return { soltar, atualizar };
}

export function criarCacheArvores(scene) {
    const { StandardMaterial, Color3 } = BABYLON;

    function matFosco(nome, hex, escala = 0.56, congelar = true) {
        const m = new StandardMaterial(nome, scene);
        m.diffuseColor = Color3.FromHexString(hex).scale(escala);
        m.specularColor = Color3.Black();
        if (congelar) m.freeze();
        return m;
    }

    const tronco = matFosco('mat_arvore_tronco', '#7e5d45');
    // Material único compartilhado para as 9 copas mestras (a cor degradê 3-tons vem dos vértices — custo GPU 0!)
    const matCopaDegrade = new StandardMaterial('mat_arvore_copa_degrade', scene);
    matCopaDegrade.diffuseColor = new Color3(0.66, 0.66, 0.66);
    matCopaDegrade.specularColor = Color3.Black();
    matCopaDegrade.freeze();

    // Materiais sólidos (sem freeze p/ suportar fade suave individual via mesh.visibility ao sumir do chão)
    const copas = {
        verdeEscuro: matFosco('mat_arvore_verdeEscuro', PALETAS_COPA.verdeEscuro.medio, 0.62, false),
        verdeClaro: matFosco('mat_arvore_verdeClaro', PALETAS_COPA.verdeClaro.medio, 0.62, false),
        laranja: matFosco('mat_arvore_laranja', PALETAS_COPA.laranja.medio, 0.66, false),
    };

    const mestres = {};
    for (const modelo of MODELOS_ARVORES) {
        mestres[modelo] = {};
        for (const cor of Object.keys(copas)) {
            mestres[modelo][cor] = criarMestreCopa(scene, modelo, cor, matCopaDegrade);
        }
    }

    // Peso e flexibilidade natural por modelo de árvore:
    // - pontuda (alta e fina): dobra mais com o vento e ricocheteia mais solta
    // - tripla (galhos abertos): flexibilidade intermediária
    // - redonda (copa cheia e firme): inclina menos e volta mais rígida
    const PESO_VENTO_MODELO = {
        pontuda: { flex: 1.55, rigidez: 17, amortecimento: 2.9 },
        tripla:  { flex: 1.05, rigidez: 23, amortecimento: 3.8 },
        redonda: { flex: 0.60, rigidez: 33, amortecimento: 4.8 },
    };

    // Converte uma direção no MUNDO (wx, wz) para inclinação local da copa (descontando inst.rotation.y!)
    // Sem isso, cada árvore girada em Y inclinava para um lado diferente mesmo com o vento na mesma direção!
    function mundoParaLocalInclinacao(wx, wz, rotY) {
        const cy = Math.cos(rotY);
        const sy = Math.sin(rotY);
        const lx = wx * cy - wz * sy;
        const lz = wx * sy + wz * cy;
        return { rx: lz, rz: -lx };
    }

    const folhas = criarSistemaFolhas(scene, copas);
    const copasInterativas = [];
    let tempoVento = 0;
    let contadorRajadaArvore = 0;

    /**
     * Atualiza o balanço elástico assimétrico pelo vento (alinhado na direção real do vento no mundo,
     * com peso próprio para cada modelo de árvore, apenas < 26m p/ manter distantes congeladas!).
     */
    function atualizarInteracao(dt, pos, velX, velZ, noAr, alturaChao, vento, bolhaSecundaria = null) {
        tempoVento += dt;
        folhas.atualizar(dt, alturaChao, vento);

        const temVento = !!(vento && vento.ativo && vento.forcaAtual > 0.01);
        const raioBolha = Math.max(6, bolhaSecundaria?.raio ?? 18);
        const fadeBolha = Math.max(2, bolhaSecundaria?.fade ?? 7);
        const raioFimFade = raioBolha + fadeBolha;
        const raioFolhasSq = raioBolha * raioBolha;
        const raioVentoSq = raioFimFade * raioFimFade;
        const velHoriz = Math.hypot(velX, velZ);
        const podeBater = noAr && velHoriz > 0.35;
        const dirX = podeBater ? velX / velHoriz : 0;
        const dirZ = podeBater ? velZ / velHoriz : 0;
        const cabecaY = pos.y + 1.48;
        const peitoY = pos.y + 0.72;
        const picoRajadaAgora = !!(temVento && vento.picoRajada);

        for (let i = 0; i < copasInterativas.length; i++) {
            const c = copasInterativas[i];
            if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);

            const ativaNaCena = c.mesh.isEnabled();
            const dx = pos.x - c.x;
            const dz = pos.z - c.z;
            const distSq = dx * dx + dz * dz;

            // Folhas caindo pelo vento: apenas dentro da Bolha Secundária
            if (picoRajadaAgora && ativaNaCena && distSq < raioFolhasSq) {
                c.acumuloFolhas += 0.30 + (i % 4) * 0.022;
                if (c.acumuloFolhas >= 1.0) {
                    c.acumuloFolhas = (i % 3) * 0.05;
                    const peso = PESO_VENTO_MODELO[c.modelo] || PESO_VENTO_MODELO.redonda;
                    const localRaj = mundoParaLocalInclinacao(vento.dirX, vento.dirZ, c.rotY);
                    c.velRotX += localRaj.rx * (0.65 * vento.forcaAtual * peso.flex);
                    c.velRotZ += localRaj.rz * (0.65 * vento.forcaAtual * peso.flex);
                    if (!c.balancando) {
                        c.balancando = true;
                        c.mesh.unfreezeWorldMatrix();
                    }
                    folhas.soltar(c.x, c.y + 0.45, c.z, vento.dirX, vento.dirZ, c.cor, 5);
                }
            }

            // 1. Detecta passagem da Lia no ar em movimento através das folhas desta árvore
            if (podeBater && c.cooldown <= 0 && ativaNaCena) {
                if (distSq < c.raioSq && cabecaY >= c.minY && peitoY <= c.maxY) {
                    const impulso = Math.min(1.0, velHoriz / 3.8);
                    const localImp = mundoParaLocalInclinacao(dirX, dirZ, c.rotY);
                    c.velRotX += localImp.rx * (1.45 * impulso);
                    c.velRotZ += localImp.rz * (1.45 * impulso);
                    c.cooldown = 0.42;
                    if (!c.balancando) {
                        c.balancando = true;
                        c.mesh.unfreezeWorldMatrix();
                    }
                    folhas.soltar(c.x, c.y + 0.45, c.z, dirX, dirZ, c.cor, 14);
                }
            }

            // 2. Balanço elástico assimétrico pelo vento com fade suave na borda da Bolha Secundária
            const receberVento = temVento && ativaNaCena && distSq < raioVentoSq;
            if (receberVento && !c.balancando) {
                c.balancando = true;
                c.mesh.unfreezeWorldMatrix();
            }

            if (c.balancando) {
                const peso = PESO_VENTO_MODELO[c.modelo] || PESO_VENTO_MODELO.redonda;
                let alvoRotX = 0;
                let alvoRotZ = 0;

                if (receberVento) {
                    const dist = Math.sqrt(distSq);
                    const fatorBolha = dist <= raioBolha
                        ? 1
                        : Math.max(0, 1 - (dist - raioBolha) / fadeBolha);
                    const onda = Math.sin(tempoVento * 2.15 + c.faseVento);
                    const pulsoFrente = Math.pow(Math.max(0, onda), 1.7);
                    const empuxo = vento.forcaAtual * peso.flex * fatorBolha * (0.042 + 0.088 * pulsoFrente + vento.rajada * 0.082);
                    const localVento = mundoParaLocalInclinacao(vento.dirX, vento.dirZ, c.rotY);
                    alvoRotX = localVento.rx * empuxo;
                    alvoRotZ = localVento.rz * empuxo;
                }

                const rigidez = receberVento ? peso.rigidez : 32;
                const amortecimento = receberVento ? peso.amortecimento : 5.4;
                c.velRotX += (-rigidez * (c.rotX - alvoRotX) - amortecimento * c.velRotX) * dt;
                c.velRotZ += (-rigidez * (c.rotZ - alvoRotZ) - amortecimento * c.velRotZ) * dt;
                c.rotX = Math.max(-0.34, Math.min(0.34, c.rotX + c.velRotX * dt));
                c.rotZ = Math.max(-0.34, Math.min(0.34, c.rotZ + c.velRotZ * dt));
                c.mesh.rotation.x = c.rotX;
                c.mesh.rotation.z = c.rotZ;

                if (!receberVento && Math.abs(c.rotX) < 0.0006 && Math.abs(c.rotZ) < 0.0006 && Math.abs(c.velRotX) < 0.001 && Math.abs(c.velRotZ) < 0.001) {
                    c.rotX = 0;
                    c.rotZ = 0;
                    c.velRotX = 0;
                    c.velRotZ = 0;
                    c.mesh.rotation.x = 0;
                    c.mesh.rotation.z = 0;
                    c.balancando = false;
                    c.mesh.freezeWorldMatrix();
                }
            }
        }
    }

    return { tronco, copas, mestres, copasInterativas, atualizarInteracao };
}

/**
 * Monta um bloco de árvores: troncos/galhos mesclados + copas instanciadas interativas.
 */
export function criarBlocoArvores(scene, specs, cache, prefixo = 'bloco', { predios, gramado } = {}) {
    const { Mesh, MeshBuilder, Vector3 } = BABYLON;
    const troncos = [];
    const instanciasCopa = [];
    const obstaculosTronco = [];

    for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        const modelo = s.modelo === 'alongada' ? 'pontuda'
            : s.modelo === 'dupla' ? 'tripla'
            : (s.modelo || 'redonda');
        const cor = cache.copas[s.cor] ? s.cor : 'verdeEscuro';
        const esc = s.escala || 1;
        const baseY = s.y || 0;
        const rotPadrao = s.rotacao ?? ((i * 1.7) % (Math.PI * 2));
        const { x, z, rotacao: rot } = modelo === 'tripla'
            ? ajustarTripla(s, rotPadrao, predios, gramado)
            : { x: s.x, z: s.z, rotacao: rotPadrao };

        let alturaPivoCopa = baseY + 1.65 * esc;
        let raioCopa = 1.15 * esc;
        let minY = baseY + 1.45 * esc;
        let maxY = baseY + 3.45 * esc;

        if (modelo === 'pontuda') {
            const alturaTronco = 1.55 * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaTronco,
                diameterTop: 0.16 * esc,
                diameterBottom: 0.25 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(x, baseY + alturaTronco * 0.5, z);
            troncos.push(tronco);

            alturaPivoCopa = baseY + alturaTronco - 0.14 * esc;
            raioCopa = 1.05 * esc;
            minY = alturaPivoCopa;
            maxY = alturaPivoCopa + 2.42 * esc;
            obstaculosTronco.push({ x, z, w: 0.40 * esc, d: 0.40 * esc, baseY, height: alturaTronco });
        } else if (modelo === 'tripla') {
            const alturaCentral = TRIPLA_ALTURA_CENTRAL * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaCentral,
                diameterTop: 0.14 * esc,
                diameterBottom: 0.26 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(x, baseY + alturaCentral * 0.5, z);
            troncos.push(tronco);

            const g1 = rotacionarLocalY(TRIPLA_GALHO1.x * esc, TRIPLA_GALHO1.z * esc, rot);
            const ramo1Origem = new Vector3(x, baseY + 1.15 * esc, z);
            const ramo1Fim = new Vector3(x + g1.x, baseY + TRIPLA_GALHO1.y * esc, z + g1.z);
            troncos.push(criarGalho(scene, `${prefixo}_g1_${i}`, ramo1Origem, ramo1Fim, 0.13 * esc, 0.08 * esc));

            const g2 = rotacionarLocalY(TRIPLA_GALHO2.x * esc, TRIPLA_GALHO2.z * esc, rot);
            const ramo2Origem = new Vector3(x, baseY + 0.95 * esc, z);
            const ramo2Fim = new Vector3(x + g2.x, baseY + TRIPLA_GALHO2.y * esc, z + g2.z);
            troncos.push(criarGalho(scene, `${prefixo}_g2_${i}`, ramo2Origem, ramo2Fim, 0.12 * esc, 0.08 * esc));

            alturaPivoCopa = baseY + alturaCentral;
            raioCopa = 1.35 * esc;
            minY = baseY + 1.25 * esc;
            maxY = alturaPivoCopa + 1.40 * esc;
            const corFolha = (PALETAS_COPA[cor] || PALETAS_COPA.verdeEscuro).medio;
            obstaculosTronco.push({ x, z, w: 0.44 * esc, d: 0.44 * esc, baseY, height: alturaCentral, tipo: 'arvore', corFolha });
        } else {
            const alturaTronco = 1.65 * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaTronco,
                diameterTop: 0.17 * esc,
                diameterBottom: 0.26 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(x, baseY + alturaTronco * 0.5, z);
            troncos.push(tronco);

            alturaPivoCopa = baseY + alturaTronco;
            raioCopa = 1.18 * esc;
            minY = baseY + 1.35 * esc;
            maxY = alturaPivoCopa + 1.55 * esc;
            const corFolha = (PALETAS_COPA[cor] || PALETAS_COPA.verdeEscuro).medio;
            obstaculosTronco.push({ x, z, w: 0.42 * esc, d: 0.42 * esc, baseY, height: alturaTronco, tipo: 'arvore', corFolha });
        }

        // Instância leve de copa com rotação independente para balançar ao ser tocada no ar
        const mestre = cache.mestres[modelo][cor];
        const inst = mestre.createInstance(`${prefixo}_copa_${cor}_${i}`);
        inst.position.set(x, alturaPivoCopa, z);
        inst.scaling.set(esc, esc, esc);
        inst.rotation.set(0, rot, 0);
        inst.isPickable = false;
        inst.receiveShadows = false;
        inst.doNotSyncBoundingInfo = true;
        inst.freezeWorldMatrix();
        instanciasCopa.push(inst);

        cache.copasInterativas.push({
            mesh: inst,
            x,
            y: alturaPivoCopa,
            z,
            cor,
            raioSq: (raioCopa + 0.34) * (raioCopa + 0.34),
            minY,
            maxY,
            rotX: 0,
            rotZ: 0,
            velRotX: 0,
            velRotZ: 0,
            cooldown: 0,
            balancando: false,
            rotY: rot,
            modelo,
            faseVento: (x * 0.19 + z * 0.27) % (Math.PI * 2),
            acumuloFolhas: ((Math.abs(x * 0.31 + z * 0.47 + i * 0.37)) % 0.95),
        });
    }

    const malhasSombra = [];
    const todasMalhas = [];

    if (troncos.length) {
        const mTronco = Mesh.MergeMeshes(troncos, true, true, undefined, false, false);
        if (mTronco) {
            mTronco.name = `${prefixo}_arvores_troncos`;
            mTronco.material = cache.tronco;
            mTronco.isPickable = false;
            mTronco.freezeWorldMatrix();
            mTronco.doNotSyncBoundingInfo = true;
            todasMalhas.push(mTronco);
            malhasSombra.push(mTronco);
        }
    }

    for (const inst of instanciasCopa) {
        todasMalhas.push(inst);
        malhasSombra.push(inst);
    }

    return { todasMalhas, malhasSombra, obstaculosTronco };
}
