/**
 * Cérebro Humanizado dos Bots — HIDEFALL (v2 com NavGrid A* + Interceptação + Coleta Real).
 *
 * Arquitetura AAA/Indie leve para celular (pensa a ~3 Hz, movimento suave a 60 FPS):
 * 1) NavGrid 2D + A* + Path Smoothing: bots conhecem TODOS os prédios, árvores e vãos estreitos —
 *    nunca travam em vãos em "V" nem ficam virando esquerda/direita cegamente.
 * 2) Mapa Mental de 25 cruzamentos reais da Cidade (Heatmap de visitação — nunca gira em círculos).
 * 3) Fair Play (Zero Trapaça): o bot NÃO lê posição através de paredes; só percebe dentro do cone
 *    de visão frontal (110°), até 44m (2 quadras) ou 22m (1 quadra) com Visão Raio-X ligada.
 * 4) Interceptação Preditiva + Memória Temporária de Fuga (Last Known Position -> direção de fuga -> esquina provável).
 * 5) Coleta REAL de Garrafinhas de Água e Cards de Poder no chão (nascem e renascem com 0 água e 0 poderes!).
 * 6) Vetor Emocional (stress, impatience, confidence) + 3 Personalidades (Ousado, Estrategista, Cauteloso).
 */

import { avaliarVisaoCacador, segmentoBloqueadoPorPredio } from '../fisica/partidaMotor.js';

// Grade real de cruzamentos de ruas da Fase Cidade
const GRADE_X = [-44, -25.5, 0, 25.5, 44];
const GRADE_Z = [-41, -22, 0, 22, 41];

export const NOS_MAPA_CIDADE = [];
for (let iz = 0; iz < GRADE_Z.length; iz++) {
    for (let ix = 0; ix < GRADE_X.length; ix++) {
        NOS_MAPA_CIDADE.push({
            id: iz * GRADE_X.length + ix,
            ix,
            iz,
            x: GRADE_X[ix],
            z: GRADE_Z[iz],
            // Nós interiores (ruas principais onde os jogadores se cruzam mais)
            ehInterior: ix >= 1 && ix <= 3 && iz >= 1 && iz <= 3,
        });
    }
}

function obterVizinhosNo(noId) {
    const no = NOS_MAPA_CIDADE[noId];
    if (!no) return [];
    const viz = [];
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];
    for (let i = 0; i < dirs.length; i++) {
        const nx = no.ix + dirs[i][0];
        const nz = no.iz + dirs[i][1];
        if (nx >= 0 && nx < GRADE_X.length && nz >= 0 && nz < GRADE_Z.length) {
            viz.push(nz * GRADE_X.length + nx);
        }
    }
    return viz;
}

export function encontrarNoMaisProximo(x, z) {
    let melhorId = 12; // Centro (0, 0)
    let melhorD2 = Infinity;
    for (let i = 0; i < NOS_MAPA_CIDADE.length; i++) {
        const n = NOS_MAPA_CIDADE[i];
        const d2 = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
        if (d2 < melhorD2) {
            melhorD2 = d2;
            melhorId = n.id;
        }
    }
    return melhorId;
}

export const ARQUETIPOS_PERSONALIDADE = {
    ousado: {
        nome: 'Ousado',
        reacaoSegundos: 0.25,
        coragemRisco: 0.78,
        economiaEstamina: 0.42,
        usoPoderAgressivo: 0.75,
    },
    estrategista: {
        nome: 'Estrategista',
        reacaoSegundos: 0.30,
        coragemRisco: 0.55,
        economiaEstamina: 0.72,
        usoPoderAgressivo: 0.55,
    },
    cauteloso: {
        nome: 'Cauteloso',
        reacaoSegundos: 0.36,
        coragemRisco: 0.32,
        economiaEstamina: 0.88,
        usoPoderAgressivo: 0.38,
    },
};

export function criarCerebroBot({
    id,
    nome,
    papel = 'fugitivo',
    personalidade = 'estrategista',
    confiancaInicial = 0.5,
    spawnX = 0,
    spawnZ = 0,
}) {
    const perfil = ARQUETIPOS_PERSONALIDADE[personalidade] || ARQUETIPOS_PERSONALIDADE.estrategista;

    const mapaCalor = new Float32Array(NOS_MAPA_CIDADE.length);
    mapaCalor.fill(1.0);

    const noInicial = encontrarNoMaisProximo(spawnX, spawnZ);
    mapaCalor[noInicial] = 0.0;

    const estado = {
        id,
        nome,
        papel,
        personalidade: perfil.nome,
        // Navegação na grade + NavGrid A*
        noAtualId: noInicial,
        noAnteriorId: -1,
        noDestinoId: noInicial,
        destinoFinalX: NOS_MAPA_CIDADE[noInicial].x,
        destinoFinalZ: NOS_MAPA_CIDADE[noInicial].z,
        caminho: [],
        waypointIdx: 0,
        tempoDesdeRecalculoRota: 99,
        // Decisão atual de locomoção
        modo: 'patrulha', // 'patrulha' | 'perseguir' | 'investigar' | 'fugir' | 'esconder' | 'coletar' | 'torre' | 'descansar'
        correndo: false,
        parado: false,
        // Regra oficial: nasce SEM água (0) e SEM poderes (0)!
        aguaGotas: 0,
        estamina: 100,
        tempoCorridaLivre: 0,
        tempoParado: 0,
        cargasAdrenalina: 0,
        cargasRaioX: 0,
        cargasInvisibilidade: 0,
        poderAtivo: null,
        tempoPoderRestante: 0,
        // Vetor Emocional (0.0 a 1.0)
        emocao: {
            stress: 0.12,
            impatience: 0.10,
            confidence: Math.max(0, Math.min(1, confiancaInicial)),
        },
        // Memória de percepção justa (Fair Play) + velocidade do alvo para interceptação
        tempoSemVerAlguem: 0,
        reacaoPendente: 0,
        alvoPendenteId: null,
        alvoAvistadoId: null,
        ultimaObsAlvo: null, // { id, x, z, tempo }
        ultimaPista: null, // { x, z, dirX, dirZ, tempoRestante, faseBusca }
        acumPensamento: Math.random() * 0.25,
        tempoRelogio: 0,
    };

    function totalCargasPoderes() {
        return estado.cargasAdrenalina + estado.cargasRaioX + estado.cargasInvisibilidade;
    }

    function resetarInventario() {
        estado.aguaGotas = 0;
        estado.estamina = 100;
        estado.tempoCorridaLivre = 0;
        estado.tempoParado = 0;
        estado.cargasAdrenalina = 0;
        estado.cargasRaioX = 0;
        estado.cargasInvisibilidade = 0;
        estado.poderAtivo = null;
        estado.tempoPoderRestante = 0;
        estado.caminho = [];
        estado.waypointIdx = 0;
        estado.ultimaPista = null;
        estado.alvoAvistadoId = null;
    }

    function precisaDeItem(tipo) {
        if (tipo === 'agua') return estado.aguaGotas < 3 || estado.estamina < 80;
        if (tipo === 'poder') return totalCargasPoderes() < 9;
        return false;
    }

    function receberColeta(res) {
        if (!res) return;
        if (res.tipo === 'agua') {
            estado.aguaGotas = Math.min(3, Math.floor(estado.aguaGotas) + 1);
            // Gole de fôlego igual ao jogador!
            estado.estamina = 100;
            estado.tempoCorridaLivre = 0;
        } else if (res.tipo === 'poder') {
            if (res.poderId === 'adrenalina') estado.cargasAdrenalina = Math.min(3, estado.cargasAdrenalina + 3);
            else if (res.poderId === 'raio_x') estado.cargasRaioX = Math.min(3, estado.cargasRaioX + 3);
            else if (res.poderId === 'invisibilidade') estado.cargasInvisibilidade = Math.min(3, estado.cargasInvisibilidade + 3);
        }
    }

    function definirDestino(x, z, eu, navGrid, forcar = false) {
        const mudouMuito = Math.hypot(x - estado.destinoFinalX, z - estado.destinoFinalZ) > 2.0;
        const semCaminho = !estado.caminho || estado.waypointIdx >= estado.caminho.length;
        estado.destinoFinalX = x;
        estado.destinoFinalZ = z;
        if (navGrid && (forcar || mudouMuito || semCaminho || estado.tempoDesdeRecalculoRota >= 0.7)) {
            estado.caminho = navGrid.encontrarCaminho(eu.x, eu.z, x, z);
            estado.waypointIdx = 0;
            estado.tempoDesdeRecalculoRota = 0;
        } else if (!navGrid) {
            estado.caminho = [{ x, z }];
            estado.waypointIdx = 0;
        }
    }

    function ativarPoderBot(tipo) {
        if (estado.poderAtivo) return false;
        if (tipo === 'adrenalina' && estado.cargasAdrenalina > 0) {
            estado.cargasAdrenalina--;
        } else if (tipo === 'raio_x' && estado.cargasRaioX > 0) {
            estado.cargasRaioX--;
        } else if (tipo === 'invisibilidade' && estado.cargasInvisibilidade > 0) {
            estado.cargasInvisibilidade--;
        } else {
            return false;
        }
        estado.poderAtivo = tipo;
        estado.tempoPoderRestante = 10.0;
        return true;
    }

    function atualizarRecursos(dt, movendo) {
        if (estado.poderAtivo) {
            estado.tempoPoderRestante -= dt;
            if (estado.tempoPoderRestante <= 0) {
                estado.poderAtivo = null;
                estado.tempoPoderRestante = 0;
            }
        }

        // Regra oficial dos 10s fixos + Modo Aventura (andar sempre descansa!)
        if (estado.correndo && movendo && estado.estamina > 0) {
            estado.tempoParado = 0;
            estado.tempoCorridaLivre += dt;
            if (estado.tempoCorridaLivre > 10.0) {
                if (estado.aguaGotas > 0) {
                    const antes = estado.aguaGotas;
                    estado.aguaGotas = Math.max(0, estado.aguaGotas - dt / 3.5);
                    if (antes > 0 && estado.aguaGotas === 0) {
                        estado.tempoCorridaLivre = 0;
                    }
                } else {
                    estado.estamina = Math.max(0, estado.estamina - (100 / 6.0) * dt);
                }
            }
        } else {
            estado.tempoCorridaLivre = Math.max(0, estado.tempoCorridaLivre - dt * 2.0);
            if (!movendo) {
                estado.tempoParado += dt;
                estado.estamina = Math.min(100, estado.estamina + 42 * dt);
            } else {
                estado.tempoParado = 0;
                estado.estamina = Math.min(100, estado.estamina + 24 * dt);
            }
        }
    }

    function atualizarMapaMental(dt, posX, posZ) {
        for (let i = 0; i < mapaCalor.length; i++) {
            if (mapaCalor[i] < 1.0) {
                mapaCalor[i] = Math.min(1.0, mapaCalor[i] + dt * 0.025);
            }
        }
        const noMaisPerto = encontrarNoMaisProximo(posX, posZ);
        const n = NOS_MAPA_CIDADE[noMaisPerto];
        if (Math.hypot(n.x - posX, n.z - posZ) < 4.5) {
            if (noMaisPerto !== estado.noAtualId) {
                estado.noAnteriorId = estado.noAtualId;
                estado.noAtualId = noMaisPerto;
            }
            mapaCalor[noMaisPerto] = 0.0;
        }
    }

    function escolherProximoNoMapaMental(evitarNoId = -1, preferirInterior = false) {
        const vizinhos = obterVizinhosNo(estado.noAtualId);
        let melhorNo = vizinhos[0] ?? estado.noAtualId;
        let melhorNota = -Infinity;

        for (let i = 0; i < vizinhos.length; i++) {
            const vId = vizinhos[i];
            const no = NOS_MAPA_CIDADE[vId];
            const calorLocal = mapaCalor[vId];
            const subViz = obterVizinhosNo(vId);
            let calorArea = 0;
            for (let k = 0; k < subViz.length; k++) calorArea += mapaCalor[subViz[k]];
            calorArea /= Math.max(1, subViz.length);

            let nota = calorLocal * 58 + calorArea * 34 + Math.random() * 14;
            if (preferirInterior && no.ehInterior) nota += 22;
            if (vId === evitarNoId) nota -= 30;
            if (nota > melhorNota) {
                melhorNota = nota;
                melhorNo = vId;
            }
        }
        return melhorNo;
    }

    function escolherNoFugaComCobertura(ameacaX, ameacaZ, obstaculos) {
        const vizinhos = obterVizinhosNo(estado.noAtualId);
        let melhorNo = vizinhos[0] ?? estado.noAtualId;
        let melhorNota = -Infinity;

        for (let i = 0; i < vizinhos.length; i++) {
            const vId = vizinhos[i];
            const no = NOS_MAPA_CIDADE[vId];
            const distAmeaca = Math.hypot(no.x - ameacaX, no.z - ameacaZ);
            const protegido = segmentoBloqueadoPorPredio(ameacaX, ameacaZ, no.x, no.z, obstaculos);
            // Mantém fuga inteligente sem ficar eternamente colado nas quinas mortas
            const bonusInterior = no.ehInterior ? 10 : 0;
            const nota = distAmeaca * 1.35 + (protegido ? 44 : 0) + mapaCalor[vId] * 16 + bonusInterior + Math.random() * 8;
            if (nota > melhorNota) {
                melhorNota = nota;
                melhorNo = vId;
            }
        }
        return melhorNo;
    }

    function escolherMelhorColetavel(eu, coletaveis, cacadorPos = null) {
        if (!coletaveis || !coletaveis.length) return null;
        const precisaAgua = estado.aguaGotas < 2 || estado.estamina < 65;
        const precisaPoder = totalCargasPoderes() < 6;
        if (!precisaAgua && !precisaPoder) return null;

        let melhor = null;
        let melhorNota = 12; // limiar mínimo de atratividade
        for (let i = 0; i < coletaveis.length; i++) {
            const it = coletaveis[i];
            if (it.tipo === 'agua' && !precisaAgua) continue;
            if (it.tipo === 'poder' && !precisaPoder) continue;

            const dist = Math.hypot(it.x - eu.x, it.z - eu.z);
            if (dist > 34) continue;

            // Fugitivo evita correr para um item se o Caçador está colado nele!
            if (cacadorPos) {
                const distCac = Math.hypot(it.x - cacadorPos.x, it.z - cacadorPos.z);
                if (distCac < 13) continue;
            }

            const valorBase =
                it.tipo === 'poder'
                    ? (totalCargasPoderes() === 0 ? 58 : 36)
                    : (estado.aguaGotas === 0 ? 54 : 32);
            const nota = valorBase - dist * 1.15;
            if (nota > melhorNota) {
                melhorNota = nota;
                melhor = it;
            }
        }
        return melhor;
    }

    function pensar(ctx) {
        const { eu, participantes, obstaculos, torreSalvePos, navGrid, coletaveis } = ctx;
        const em = estado.emocao;

        if (estado.papel === 'cacador') {
            // 1. Percepção justa (Zero Trapaça): cone frontal + 44m (ou 22m Raio-X)
            let alvoMaisPerto = null;
            let menorDist = Infinity;

            for (let i = 0; i < participantes.length; i++) {
                const p = participantes[i];
                if (p.id === eu.id || p.papel !== 'fugitivo' || p.capturado) continue;
                const vis = avaliarVisaoCacador(
                    { x: eu.x, z: eu.z, heading: eu.heading, raioXAtivo: estado.poderAtivo === 'raio_x' },
                    p,
                    obstaculos
                );
                if (vis.vendo && vis.distancia < menorDist) {
                    menorDist = vis.distancia;
                    alvoMaisPerto = p;
                }
            }

            if (alvoMaisPerto) {
                if (estado.alvoAvistadoId !== alvoMaisPerto.id) {
                    if (estado.alvoPendenteId !== alvoMaisPerto.id || estado.reacaoPendente <= 0) {
                        estado.alvoPendenteId = alvoMaisPerto.id;
                        estado.reacaoPendente = perfil.reacaoSegundos;
                    }
                    return;
                }

                // Calcula velocidade real do alvo para INTERCEPTAÇÃO PREDITIVA (cortar caminho na esquina!)
                let velX = Math.sin(alvoMaisPerto.heading || 0) * 2.5;
                let velZ = Math.cos(alvoMaisPerto.heading || 0) * 2.5;
                if (estado.ultimaObsAlvo && estado.ultimaObsAlvo.id === alvoMaisPerto.id) {
                    const dtObs = Math.max(0.08, estado.tempoRelogio - estado.ultimaObsAlvo.tempo);
                    if (dtObs < 1.2) {
                        velX = (alvoMaisPerto.x - estado.ultimaObsAlvo.x) / dtObs;
                        velZ = (alvoMaisPerto.z - estado.ultimaObsAlvo.z) / dtObs;
                    }
                }
                estado.ultimaObsAlvo = {
                    id: alvoMaisPerto.id,
                    x: alvoMaisPerto.x,
                    z: alvoMaisPerto.z,
                    tempo: estado.tempoRelogio,
                };
                const velNorm = Math.hypot(velX, velZ);
                const dirX = velNorm > 0.35 ? velX / velNorm : Math.sin(alvoMaisPerto.heading || 0);
                const dirZ = velNorm > 0.35 ? velZ / velNorm : Math.cos(alvoMaisPerto.heading || 0);

                estado.tempoSemVerAlguem = 0;
                em.impatience = Math.max(0, em.impatience - 0.25);
                em.stress = Math.min(1, em.stress + (menorDist < 12 ? 0.22 : 0.08));
                em.confidence = Math.min(1, em.confidence + 0.03);
                estado.ultimaPista = {
                    x: alvoMaisPerto.x,
                    z: alvoMaisPerto.z,
                    dirX,
                    dirZ,
                    tempoRestante: 12.0,
                    faseBusca: 0,
                };

                // Ponto de interceptação à frente do alvo (se está médio/longe, corta caminho pela esquina via A*!)
                let alvoInterceptX = alvoMaisPerto.x;
                let alvoInterceptZ = alvoMaisPerto.z;
                if (menorDist > 5.5 && velNorm > 0.8) {
                    const tempoAntecipacao = Math.min(1.75, Math.max(0.4, menorDist / 7.5));
                    const candX = Math.max(-45, Math.min(45, alvoMaisPerto.x + velX * tempoAntecipacao));
                    const candZ = Math.max(-42, Math.min(42, alvoMaisPerto.z + velZ * tempoAntecipacao));
                    const livre = navGrid ? navGrid.pontoLivreMaisProximo(candX, candZ) : { x: candX, z: candZ };
                    alvoInterceptX = livre.x;
                    alvoInterceptZ = livre.z;
                }

                const ganhoProximidade = Math.max(0, 1 - menorDist / 34);
                const custoEstamina = estado.estamina < 25 ? 0.45 * perfil.economiaEstamina : 0.08;
                const notaCorrer =
                    ganhoProximidade * 78 +
                    em.stress * 25 +
                    perfil.coragemRisco * 18 +
                    (1 - em.confidence) * 14 -
                    custoEstamina * 45;

                estado.modo = 'perseguir';
                estado.parado = false;
                estado.correndo = notaCorrer > 32 && estado.estamina > 8;
                definirDestino(alvoInterceptX, alvoInterceptZ, eu, navGrid, true);

                if (menorDist < 18 && menorDist > 3.2 && !estado.poderAtivo && estado.cargasAdrenalina > 0) {
                    const notaAdrenalina =
                        ganhoProximidade * 65 + em.stress * 35 + perfil.usoPoderAgressivo * 20;
                    if (notaAdrenalina > 70) ativarPoderBot('adrenalina');
                }
                return;
            }

            // Perdeu visão do alvo
            estado.alvoAvistadoId = null;
            estado.alvoPendenteId = null;
            estado.tempoSemVerAlguem += 0.32;
            em.stress = Math.max(0.08, em.stress - 0.06);
            if (estado.tempoSemVerAlguem > 16) {
                em.impatience = Math.min(1, em.impatience + 0.045);
                em.confidence = Math.max(0.15, em.confidence - 0.015);
            }

            // 2. Memória Temporária de Fuga: (0) Última Posição -> (1) Direção de Fuga -> (2) Esquina Lateral Provável
            if (estado.ultimaPista && estado.ultimaPista.tempoRestante > 0) {
                const distPista = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
                if (distPista < 20 && !estado.poderAtivo && estado.cargasRaioX > 0) {
                    const notaRaioX = 50 + em.impatience * 35 + perfil.usoPoderAgressivo * 22;
                    if (notaRaioX > 74) ativarPoderBot('raio_x');
                }
                if (distPista > 2.5) {
                    estado.modo = 'investigar';
                    estado.parado = false;
                    estado.correndo = (em.impatience > 0.4 || distPista < 15) && estado.estamina > 24;
                    definirDestino(estado.ultimaPista.x, estado.ultimaPista.z, eu, navGrid);
                    return;
                }
                // Chegou à última posição vista e o alvo sumiu! Avalia probabilidade de para onde foi:
                if (estado.ultimaPista.faseBusca === 0) {
                    const projX = Math.max(-44, Math.min(44, estado.ultimaPista.x + estado.ultimaPista.dirX * 15));
                    const projZ = Math.max(-41, Math.min(41, estado.ultimaPista.z + estado.ultimaPista.dirZ * 15));
                    const livre = navGrid ? navGrid.pontoLivreMaisProximo(projX, projZ) : { x: projX, z: projZ };
                    estado.ultimaPista.x = livre.x;
                    estado.ultimaPista.z = livre.z;
                    estado.ultimaPista.faseBusca = 1;
                    estado.modo = 'investigar';
                    definirDestino(livre.x, livre.z, eu, navGrid, true);
                    return;
                }
                if (estado.ultimaPista.faseBusca === 1) {
                    // Tenta a esquina perpendicular mais quente
                    const lado = Math.random() < 0.5 ? 1 : -1;
                    const perpX = Math.max(-44, Math.min(44, eu.x - estado.ultimaPista.dirZ * lado * 14));
                    const perpZ = Math.max(-41, Math.min(41, eu.z + estado.ultimaPista.dirX * lado * 14));
                    const livre = navGrid ? navGrid.pontoLivreMaisProximo(perpX, perpZ) : { x: perpX, z: perpZ };
                    estado.ultimaPista.x = livre.x;
                    estado.ultimaPista.z = livre.z;
                    estado.ultimaPista.faseBusca = 2;
                    estado.modo = 'investigar';
                    definirDestino(livre.x, livre.z, eu, navGrid, true);
                    return;
                }
                estado.ultimaPista = null;
            }

            // 3. Coleta inteligente de água e poderes (Caçador busca se equipar!)
            const itemAlvo = escolherMelhorColetavel(eu, coletaveis, null);
            if (itemAlvo) {
                estado.modo = 'coletar';
                estado.parado = false;
                estado.correndo = (estado.aguaGotas > 0 || estado.estamina > 60) && em.impatience > 0.35;
                definirDestino(itemAlvo.x, itemAlvo.z, eu, navGrid);
                return;
            }

            // 4. Patrulha inteligente usando o Mapa Mental (priorizando vias principais e áreas não varridas)
            estado.modo = 'patrulha';
            estado.parado = estado.estamina <= 12;
            const distDest = Math.hypot(estado.destinoFinalX - eu.x, estado.destinoFinalZ - eu.z);
            if (distDest < 2.6 || estado.noDestinoId === estado.noAtualId || estado.waypointIdx >= estado.caminho.length) {
                const proxNo = escolherProximoNoMapaMental(estado.noAnteriorId, true);
                estado.noDestinoId = proxNo;
                definirDestino(NOS_MAPA_CIDADE[proxNo].x, NOS_MAPA_CIDADE[proxNo].z, eu, navGrid, true);
            }
            estado.correndo = !estado.parado && em.impatience > 0.5 && (estado.aguaGotas > 0.5 || estado.estamina > 58);
            return;
        }

        // ==================== CÉREBRO DO FUGITIVO ====================
        const cacador = participantes.find(p => p.papel === 'cacador');
        let perigoDetectado = false;
        let distCacador = Infinity;

        if (cacador) {
            distCacador = Math.hypot(cacador.x - eu.x, cacador.z - eu.z);
            const bloqueado = segmentoBloqueadoPorPredio(eu.x, eu.z, cacador.x, cacador.z, obstaculos);
            if (eu.sendoVisto || (!bloqueado && distCacador <= 38) || distCacador <= 12) {
                perigoDetectado = true;
                estado.ultimaPista = { x: cacador.x, z: cacador.z, dirX: 0, dirZ: 0, tempoRestante: 10.0, faseBusca: 0 };
            }
        }

        if (perigoDetectado && cacador) {
            em.stress = Math.min(1, em.stress + (eu.sendoVisto ? 0.28 : 0.14));
            if (eu.sendoVisto) em.confidence = Math.max(0.15, em.confidence - 0.03);

            // 1) Torre do Salve se vida baixa e rota viável
            const limiarVidaTorre = 48 + perfil.coragemRisco * 22;
            if (eu.vida < limiarVidaTorre && torreSalvePos) {
                const distTorre = Math.hypot(torreSalvePos.x - eu.x, torreSalvePos.z - eu.z);
                if (distTorre < 28 && distTorre < distCacador + 8) {
                    estado.modo = 'torre';
                    estado.parado = false;
                    estado.correndo = estado.estamina > 5;
                    definirDestino(torreSalvePos.x, torreSalvePos.z, eu, navGrid, true);
                    if (!estado.poderAtivo && eu.vida < 45 + perfil.usoPoderAgressivo * 15) {
                        ativarPoderBot('adrenalina');
                    }
                    return;
                }
            }

            // 2) Usa Invisibilidade ou Adrenalina se tiver coletado!
            if (eu.sendoVisto && !estado.poderAtivo) {
                const notaInvis =
                    44 + em.stress * 35 + (100 - eu.vida) * 0.42 + perfil.usoPoderAgressivo * 18 + em.confidence * 14;
                if (notaInvis > 76 && estado.cargasInvisibilidade > 0) {
                    ativarPoderBot('invisibilidade');
                } else if (distCacador < 15 + perfil.coragemRisco * 6 && estado.cargasAdrenalina > 0) {
                    ativarPoderBot('adrenalina');
                }
            }

            // 3) Foge para esquina com cobertura de prédio via A*
            estado.modo = 'fugir';
            estado.parado = false;
            const proxFuga = escolherNoFugaComCobertura(cacador.x, cacador.z, obstaculos);
            estado.noDestinoId = proxFuga;
            definirDestino(NOS_MAPA_CIDADE[proxFuga].x, NOS_MAPA_CIDADE[proxFuga].z, eu, navGrid, true);
            const limiarEstaminaFuga = 16 + perfil.economiaEstamina * 16;
            estado.correndo =
                eu.sendoVisto ||
                distCacador < 15 + (1 - perfil.coragemRisco) * 6 ||
                (estado.estamina > limiarEstaminaFuga && em.stress > 0.32);
            return;
        }

        // Sem perigo imediato: relaxa stress e circula ativamente pela cidade (coletando itens + mudando de quarteirão!)
        em.stress = Math.max(0.06, em.stress - 0.12);
        em.confidence = Math.min(1, em.confidence + 0.015);

        if (estado.estamina <= 14) {
            estado.modo = 'descansar';
            estado.parado = true;
            estado.correndo = false;
            return;
        }

        // Busca água e poderes nas ruas internas (obriga os Fugitivos a saírem dos esconderijos!)
        const itemSeguro = escolherMelhorColetavel(eu, coletaveis, estado.ultimaPista);
        if (itemSeguro) {
            estado.modo = 'coletar';
            estado.parado = false;
            estado.correndo = false; // anda tranquilo poupando estamina
            definirDestino(itemSeguro.x, itemSeguro.z, eu, navGrid);
            return;
        }

        // Exploração ativa dos quarteirões interiores (nunca fica travado nos 4 cantos mortos do mapa!)
        estado.modo = 'esconder';
        estado.parado = false;
        estado.correndo = false;

        const distDest = Math.hypot(estado.destinoFinalX - eu.x, estado.destinoFinalZ - eu.z);
        if (distDest < 2.6 || estado.noDestinoId === estado.noAtualId || estado.waypointIdx >= estado.caminho.length) {
            const proxAtivo = escolherProximoNoMapaMental(estado.noAnteriorId, true);
            estado.noDestinoId = proxAtivo;
            definirDestino(NOS_MAPA_CIDADE[proxAtivo].x, NOS_MAPA_CIDADE[proxAtivo].z, eu, navGrid, true);
        }
    }

    function atualizar(dt, ctx) {
        const { eu } = ctx;
        estado.tempoRelogio += dt;
        estado.tempoDesdeRecalculoRota += dt;
        atualizarMapaMental(dt, eu.x, eu.z);

        if (estado.ultimaPista) {
            estado.ultimaPista.tempoRestante -= dt;
            if (estado.ultimaPista.tempoRestante <= 0) estado.ultimaPista = null;
        }

        if (estado.reacaoPendente > 0) {
            estado.reacaoPendente -= dt;
            if (estado.reacaoPendente <= 0 && estado.alvoPendenteId) {
                estado.alvoAvistadoId = estado.alvoPendenteId;
                estado.alvoPendenteId = null;
            }
        }

        estado.acumPensamento += dt;
        if (estado.acumPensamento >= 0.30) {
            estado.acumPensamento = 0;
            pensar(ctx);
        }

        // Segue o waypoint atual do caminho A* suavizado (sem bater em prédios ou vãos!)
        while (
            estado.waypointIdx < estado.caminho.length - 1 &&
            Math.hypot(estado.caminho[estado.waypointIdx].x - eu.x, estado.caminho[estado.waypointIdx].z - eu.z) < 1.35
        ) {
            estado.waypointIdx++;
        }

        const wp = estado.caminho[estado.waypointIdx] || { x: estado.destinoFinalX, z: estado.destinoFinalZ };
        const dx = wp.x - eu.x;
        const dz = wp.z - eu.z;
        const dist = Math.hypot(dx, dz);
        const movendo = !estado.parado && dist > 0.65;

        atualizarRecursos(dt, movendo);

        let velBase = estado.correndo ? 4.35 : 2.35;
        if (estado.correndo && estado.estamina <= 30 && estado.estamina > 0) {
            velBase *= 0.80;
        } else if (estado.estamina <= 0) {
            velBase = 1.65;
        }
        if (estado.poderAtivo === 'adrenalina') {
            velBase *= 1.4;
        }

        return {
            vx: movendo ? (dx / dist) * velBase : 0,
            vz: movendo ? (dz / dist) * velBase : 0,
            velocidade: movendo ? velBase : 0,
            correndo: movendo && estado.correndo,
            headingAlvo: movendo ? Math.atan2(dx, dz) : eu.heading,
            invisivel: estado.poderAtivo === 'invisibilidade',
            raioXAtivo: estado.poderAtivo === 'raio_x',
            modo: estado.modo,
            emocao: estado.emocao,
        };
    }

    return {
        estado,
        atualizar,
        resetarInventario,
        precisaDeItem,
        receberColeta,
    };
}
