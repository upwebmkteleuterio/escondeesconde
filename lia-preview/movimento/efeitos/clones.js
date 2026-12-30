/**
 * Sistema do Poder "Clones" (Estilo Multiclone das Sombras — 15s) — HIDEFALL.
 *
 * Regras oficiais:
 * - Clona DINAMICAMENTE o modelo 3D (`.glb`), estilo e cores exatas de quem ativou o poder (nunca fixo na Lia!).
 * - 5 clones saem em estrela (0°, 72°, 144°, 216°, 288°) com fumaça na origem.
 * - Sombra igualada: durante os 15s, o jogador que ativou também usa a mesma bolinha leve de sombra no chão
 *   dos clones (sombra dinâmica pausada temporariamente) para ninguém diferenciar o real das cópias.
 * - FUGITIVO (15s): 5 clones INTANGÍVEIS (sem colisão entre personagens; caçador atravessa direto sem capturar);
 *   2 clones vão na direção/flanco do Caçador como isca ativa e 3 se dispersam pelas ruas fugindo.
 * - CAÇADOR (15s): 5 clones com IA cooperativa de cerco (cada clone assume um setor distinto para cercar os
 *   fugitivos e evitar embolar com os irmãos) e CAPTURAM DE VERDADE para o Caçador dono do poder.
 * - Ao fim dos 15s (ou respawn), todos os 5 clones desaparecem com efeito de fumaça (`fumacaCaptura`).
 */

import { animacaoHumana } from '../personagens/animacao.js';
import { personalizarLia, aplicarEstiloAnime } from '../personagens/personalizacao.js';

const TOTAL_CLONES = 5;
const DURACAO_ESTRELA_SEG = 1.15;
const DIST_CAPTURA_CLONE = 1.35;
const RAIO_VISAO_CLONE_CACADOR = 22.0;

function shortestAngleDiff(fromAngle, toAngle) {
    let diff = (toAngle - fromAngle + Math.PI) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    return diff - Math.PI;
}

function criarMaterialSombraBola(scene) {
    const tex = new BABYLON.DynamicTexture('hfCloneShadowTex', 64, scene, true);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(6, 10, 22, 0.52)');
    g.addColorStop(0.65, 'rgba(6, 10, 22, 0.24)');
    g.addColorStop(1, 'rgba(6, 10, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex.hasAlpha = true;
    tex.update(true);

    const mat = new BABYLON.StandardMaterial('hfCloneShadowMat', scene);
    mat.diffuseTexture = tex;
    mat.opacityTexture = tex;
    mat.specularColor = BABYLON.Color3.Black();
    mat.emissiveColor = BABYLON.Color3.Black();
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.zOffset = -2;
    mat.freeze();
    return mat;
}

function temLinhaLimpa(ax, az, bx, bz, obstaculos) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return true;
    const passos = Math.min(28, Math.max(4, Math.ceil(dist / 1.4)));
    for (let s = 1; s < passos; s++) {
        const t = s / passos;
        const px = ax + dx * t;
        const pz = az + dz * t;
        for (let i = 0; i < obstaculos.length; i++) {
            const b = obstaculos[i];
            if ((b.height || 0) < 1.6) continue;
            if (Math.abs(px - b.x) < b.w * 0.5 && Math.abs(pz - b.z) < b.d * 0.5) {
                return false;
            }
        }
    }
    return true;
}

export function criarSistemaClones(scene, {
    personagemAtual,
    coresJogador,
    clipesAnimacao,
    floorHeight,
    buildingData,
    limitesMundo,
    sombras,
    malhasJogador,
    fumacaCaptura,
    motorPartida,
    papelJogador,
}) {
    const matSombra = criarMaterialSombraBola(scene);

    // Sombra redonda idêntica p/ o jogador original usar durante os 15s (evita denunciar o real pela sombra!)
    const sombraOriginal = BABYLON.MeshBuilder.CreateGround('hfOriginalCloneShadow', { width: 1.15, height: 1.15 }, scene);
    sombraOriginal.material = matSombra;
    sombraOriginal.isPickable = false;
    sombraOriginal.receiveShadows = false;
    sombraOriginal.setEnabled(false);

    let containerPromessa = null;
    let poolClones = null;
    let ativo = false;
    let papelAtivo = papelJogador;
    let tempoRestante = 0;
    let tempoDecorrido = 0;
    let sombraOriginalAtiva = false;

    async function garantirPoolClones() {
        if (poolClones) return poolClones;
        if (!containerPromessa) {
            containerPromessa = BABYLON.SceneLoader.LoadAssetContainerAsync(
                '/movimento/personagens/',
                personagemAtual.arquivo,
                scene
            );
        }
        const container = await containerPromessa;
        const lista = [];

        for (let i = 0; i < TOTAL_CLONES; i++) {
            const root = new BABYLON.TransformNode(`hfCloneRoot_${i}`, scene);
            // CRÍTICO no Babylon.js: skinned meshes precisam de `{ doNotInstantiate: true }` para clonar esqueleto e renderizar visíveis!
            const inst = container.instantiateModelsToScene(undefined, false, { doNotInstantiate: true });
            for (const rn of inst.rootNodes) {
                rn.parent = root;
            }
            const meshes = root.getChildMeshes();
            if (personagemAtual.estilo === 'anime') aplicarEstiloAnime(meshes);
            personalizarLia(meshes)(coresJogador);
            for (const m of meshes) {
                if (!m) continue;
                m.isPickable = false;
                m.receiveShadows = false;
                m.alwaysSelectAsActiveMesh = false;
            }

            const sombraChao = BABYLON.MeshBuilder.CreateGround(`hfCloneShadow_${i}`, { width: 1.15, height: 1.15 }, scene);
            sombraChao.material = matSombra;
            sombraChao.isPickable = false;
            sombraChao.receiveShadows = false;
            sombraChao.parent = root;
            sombraChao.position.y = 0.03;

            const skeleton = inst.skeletons[0] || null;
            const pose = skeleton ? animacaoHumana(skeleton, root, clipesAnimacao, floorHeight, buildingData) : null;

            root.setEnabled(false);
            lista.push({
                indice: i,
                root,
                meshes,
                sombraChao,
                pose,
                heading: 0,
                anguloEstrela: (i / TOTAL_CLONES) * Math.PI * 2,
                velocidade: 4.1,
                velX: 0,
                velZ: 0,
                alvoX: 0,
                alvoZ: 0,
                timerAlvo: 0,
                dtAnimAcum: 0,
                // Clones 0 e 1 do Fugitivo atuam como isca indo na direção do Caçador; 2..4 fogem!
                ehIsca: i < 2,
            });
        }
        poolClones = lista;
        return poolClones;
    }

    function aplicarSombraIgualadaNoOriginal(ligar) {
        if (sombraOriginalAtiva === ligar) return;
        sombraOriginalAtiva = ligar;
        if (ligar) {
            sombras?.remover?.(malhasJogador);
            sombraOriginal.setEnabled(true);
        } else {
            sombraOriginal.setEnabled(false);
            sombras?.registrar?.(malhasJogador, true);
        }
    }

    function escolherDestinoSetor(clone, origemX, origemZ, headingBase) {
        const angSetor = headingBase + clone.anguloEstrela + (Math.random() - 0.5) * 0.55;
        const dist = 16 + Math.random() * 18;
        const limX = (limitesMundo?.xMax ?? 46) - 4;
        const limZ = (limitesMundo?.zMax ?? 43) - 4;
        clone.alvoX = Math.max(-limX, Math.min(limX, origemX + Math.sin(angSetor) * dist));
        clone.alvoZ = Math.max(-limZ, Math.min(limZ, origemZ + Math.cos(angSetor) * dist));
        clone.timerAlvo = 2.2 + Math.random() * 2.0;
    }

    async function ativar(posOrigem, headingOrigem = 0, duracaoSegundos = 15, opcoesAtivacao = {}) {
        try {
            const clones = await garantirPoolClones();
            if (!clones || scene.isDisposed) return;

            ativo = true;
            papelAtivo = opcoesAtivacao.papelOverride || papelJogador;
            const ehDoJogadorLocal = opcoesAtivacao.ehDoJogadorLocal !== false;
            tempoRestante = duracaoSegundos;
            tempoDecorrido = 0;

            if (ehDoJogadorLocal) {
                aplicarSombraIgualadaNoOriginal(true);
            }
            fumacaCaptura?.estourar?.({
                x: posOrigem.x,
                y: floorHeight(posOrigem.x, posOrigem.z),
                z: posOrigem.z,
            });

            const coresAtivas = opcoesAtivacao.coresOverride || coresJogador;
            for (let i = 0; i < clones.length; i++) {
                const c = clones[i];
                if (coresAtivas) {
                    personalizarLia(c.meshes)(coresAtivas);
                }
                const ang = headingOrigem + c.anguloEstrela;
                c.heading = ang;
                c.velX = Math.sin(ang) * c.velocidade;
                c.velZ = Math.cos(ang) * c.velocidade;
                c.dtAnimAcum = 0;
                const sx = posOrigem.x + Math.sin(ang) * 0.75;
                const sz = posOrigem.z + Math.cos(ang) * 0.75;
                const y0 = floorHeight(sx, sz);
                c.root.position.set(sx, y0, sz);
                c.root.rotation.y = ang;
                c.root.setEnabled(true);
                for (const m of c.meshes) {
                    if (m) {
                        m.isVisible = true;
                        m.alwaysSelectAsActiveMesh = true;
                    }
                }
                escolherDestinoSetor(c, sx, sz, headingOrigem);
            }
        } catch (err) {
            console.error('[clones] Falha ao ativar clones:', err);
        }
    }

    function desativar(comFumaca = true) {
        if (!ativo && !sombraOriginalAtiva) return;
        ativo = false;
        tempoRestante = 0;
        aplicarSombraIgualadaNoOriginal(false);

        if (poolClones) {
            for (const c of poolClones) {
                if (comFumaca && c.root.isEnabled()) {
                    fumacaCaptura?.estourar?.({
                        x: c.root.position.x,
                        y: floorHeight(c.root.position.x, c.root.position.z),
                        z: c.root.position.z,
                    });
                }
                for (const m of c.meshes) {
                    if (m) m.alwaysSelectAsActiveMesh = false;
                }
                c.root.setEnabled(false);
            }
        }
    }

    function resolverColisaoPredios(x, z, prevX, prevZ) {
        const limX = (limitesMundo?.xMax ?? 48) - 1.2;
        const limZ = (limitesMundo?.zMax ?? 45) - 1.2;
        let nx = Math.max(-limX, Math.min(limX, x));
        let nz = Math.max(-limZ, Math.min(limZ, z));
        let bateu = false;
        const raio = 0.36;

        for (let i = 0; i < buildingData.length; i++) {
            const b = buildingData[i];
            if ((b.height || 0) < 0.6) continue;
            const halfW = b.w * 0.5 + raio;
            const halfD = b.d * 0.5 + raio;
            const dx = nx - b.x;
            const dz = nz - b.z;
            if (Math.abs(dx) >= halfW || Math.abs(dz) >= halfD) continue;
            const penX = halfW - Math.abs(dx);
            const penZ = halfD - Math.abs(dz);
            if (penX < penZ) {
                const ladoX = Math.sign(prevX - b.x) || Math.sign(dx) || 1;
                nx = b.x + ladoX * halfW;
            } else {
                const ladoZ = Math.sign(prevZ - b.z) || Math.sign(dz) || 1;
                nz = b.z + ladoZ * halfD;
            }
            bateu = true;
        }
        return { x: nx, z: nz, bateu };
    }

    function atualizar(dtMundo, posJogador, ehNoite, velocidadesPadrao = null) {
        if (sombraOriginalAtiva && posJogador) {
            sombraOriginal.position.set(posJogador.x, floorHeight(posJogador.x, posJogador.z) + 0.03, posJogador.z);
            sombraOriginal.isVisible = !ehNoite;
        }
        if (!ativo || !poolClones) return;

        tempoDecorrido += dtMundo;
        tempoRestante -= dtMundo;
        if (tempoRestante <= 0) {
            desativar(true);
            return;
        }

        const velCorridaPadrao = velocidadesPadrao?.runSpeed ?? 4.1;
        const participantes = motorPartida?.obterTodos?.() || [];
        const cacadorReal = participantes.find(p => p.papel === 'cacador') || null;
        // Zero Trapaça: se o Caçador estiver invisível, nenhum clone de fugitivo enxerga ou cerca ele!
        const cacadorVisivel = cacadorReal && !cacadorReal.invisivel ? cacadorReal : null;
        const fugitivosAtivos = participantes.filter(p => p.papel === 'fugitivo' && !p.capturado);

        const emFaseEstrela = tempoDecorrido < DURACAO_ESTRELA_SEG;

        for (let i = 0; i < poolClones.length; i++) {
            const c = poolClones[i];
            if (!c.root.isEnabled()) continue;
            c.velocidade = velCorridaPadrao;
            c.sombraChao.isVisible = !ehNoite;

            const px = c.root.position.x;
            const pz = c.root.position.z;
            let angAlvo = c.heading;

            if (emFaseEstrela) {
                // Fase 1: abertura rápida em estrela (5 pontas saindo do centro)
                angAlvo = c.heading;
            } else if (papelAtivo === 'fugitivo') {
                // CLONES DE FUGITIVO (INTANGÍVEIS): 2 iscas orbitam/distraem o Caçador VISÍVEL mantendo distância limpa (~2.1m);
                // 3 se dispersam fugindo (ou todos vagam por setor se o Caçador estiver invisível!).
                if (c.ehIsca && cacadorVisivel) {
                    const dxC = cacadorVisivel.x - px;
                    const dzC = cacadorVisivel.z - pz;
                    const distC = Math.hypot(dxC, dzC);
                    const angParaCacador = Math.atan2(dxC, dzC);
                    const ladoOrbita = c.indice === 0 ? 1 : -1;

                    if (distC > 3.2) {
                        // Aproxima em flanco até chegar na zona de distração
                        angAlvo = angParaCacador + ladoOrbita * 0.32;
                    } else if (distC >= 1.85) {
                        // Órbita tangencial limpa ao redor do caçador (atrapalha a visão sem entrar dentro do corpo!)
                        const t = (distC - 1.85) / (3.2 - 1.85); // 0 perto, 1 longe
                        const desvioTangencial = (1.55 - t * 0.95) * ladoOrbita;
                        angAlvo = angParaCacador + desvioTangencial;
                    } else {
                        // Se ficar perto demais (< 1.85m), abre suavemente pela tangente para fora sem empurrar nem atravessar parado
                        angAlvo = angParaCacador + ladoOrbita * 2.15;
                    }
                } else {
                    c.timerAlvo -= dtMundo;
                    const distAlvo = Math.hypot(c.alvoX - px, c.alvoZ - pz);
                    if (c.timerAlvo <= 0 || distAlvo < 2.2) {
                        const baseFuga = cacadorVisivel
                            ? Math.atan2(px - cacadorVisivel.x, pz - cacadorVisivel.z)
                            : c.heading;
                        escolherDestinoSetor(c, px, pz, baseFuga);
                    }
                    angAlvo = Math.atan2(c.alvoX - px, c.alvoZ - pz);
                }
            } else {
                // CLONES DE CAÇADOR (IA COOPERATIVA DE CERCO — CAPTURAM DE VERDADE, INCLUSIVE ESBARRÃO EM INVISÍVEL!)
                let alvoFugitivo = null;
                let melhorDist = RAIO_VISAO_CLONE_CACADOR;
                for (let f = 0; f < fugitivosAtivos.length; f++) {
                    const fug = fugitivosAtivos[f];
                    const d = Math.hypot(fug.x - px, fug.z - pz);
                    // Esbarrão físico captura mesmo se o fugitivo estiver invisível!
                    if (d <= DIST_CAPTURA_CLONE) {
                        motorPartida?.capturarPorClone?.(fug.id);
                        continue;
                    }
                    // Zero Trapaça: visualmente só persegue fugitivos visíveis (não invisíveis)
                    if (!fug.invisivel && d < melhorDist && temLinhaLimpa(px, pz, fug.x, fug.z, buildingData)) {
                        melhorDist = d;
                        alvoFugitivo = fug;
                    }
                }

                if (alvoFugitivo) {
                    // Flanqueia levemente conforme o índice do clone para cercar o fugitivo por lados opostos!
                    const angDireto = Math.atan2(alvoFugitivo.x - px, alvoFugitivo.z - pz);
                    const desvioCerco = melhorDist > 4.5 ? ((c.indice % 3) - 1) * 0.24 : 0;
                    angAlvo = angDireto + desvioCerco;
                } else {
                    // Consciência de grupo: se afasta de outros clones/caçador original para cobrir ruas diferentes!
                    c.timerAlvo -= dtMundo;
                    const distAlvo = Math.hypot(c.alvoX - px, c.alvoZ - pz);
                    if (c.timerAlvo <= 0 || distAlvo < 2.5) {
                        let repX = 0;
                        let repZ = 0;
                        for (let j = 0; j < poolClones.length; j++) {
                            if (j === i) continue;
                            const outro = poolClones[j].root.position;
                            const d = Math.hypot(px - outro.x, pz - outro.z);
                            if (d > 0.1 && d < 14) {
                                repX += (px - outro.x) / d;
                                repZ += (pz - outro.z) / d;
                            }
                        }
                        if (posJogador) {
                            const dOrig = Math.hypot(px - posJogador.x, pz - posJogador.z);
                            if (dOrig > 0.1 && dOrig < 14) {
                                repX += (px - posJogador.x) / dOrig;
                                repZ += (pz - posJogador.z) / dOrig;
                            }
                        }
                        const baseCerco = Math.hypot(repX, repZ) > 0.15 ? Math.atan2(repX, repZ) : c.heading;
                        escolherDestinoSetor(c, px, pz, baseCerco);
                    }
                    angAlvo = Math.atan2(c.alvoX - px, c.alvoZ - pz);
                }
            }

            c.heading += shortestAngleDiff(c.heading, angAlvo) * Math.min(1, dtMundo * 7.5);
            const passo = c.velocidade * dtMundo;
            const res = resolverColisaoPredios(
                px + Math.sin(c.heading) * passo,
                pz + Math.cos(c.heading) * passo,
                px,
                pz
            );

            if (res.bateu) {
                // Desvia da quina do prédio girando 75° para o lado do seu setor
                c.heading += (c.indice % 2 === 0 ? 1 : -1) * 1.25;
                c.timerAlvo = Math.min(c.timerAlvo, 0.4);
            }

            const ny = floorHeight(res.x, res.z);
            c.root.position.set(res.x, ny, res.z);
            c.root.rotation.y = c.heading;

            // Animação econômica (~24 FPS) para manter 0 engasgos no celular intermediário
            c.dtAnimAcum += dtMundo;
            if (c.pose && c.dtAnimAcum >= 0.042) {
                c.pose(c.dtAnimAcum, c.velocidade, true, 0.85, null, false, 0, null);
                c.dtAnimAcum = 0;
            }
        }
    }

    function dispose() {
        desativar(false);
        sombraOriginal.dispose();
        matSombra.dispose();
        if (poolClones) {
            for (const c of poolClones) {
                c.root.dispose();
            }
            poolClones = null;
        }
    }

    function obterClonesAtivos() {
        if (!ativo || !poolClones) return [];
        const lista = [];
        for (let i = 0; i < poolClones.length; i++) {
            const c = poolClones[i];
            if (!c || !c.root || !c.root.isEnabled()) continue;
            lista.push({
                id: `clone_${c.indice}`,
                x: c.root.position.x,
                z: c.root.position.z,
                heading: c.heading,
                papel: papelAtivo,
                ehClone: true,
                invisivel: false,
                capturado: false,
            });
        }
        return lista;
    }

    return {
        preparar: () => garantirPoolClones().catch(() => {}),
        ativar,
        desativar,
        atualizar,
        obterClonesAtivos,
        dispose,
        get ativo() { return ativo; },
    };
}
