/**
 * Cérebro Humanizado dos Bots — HIDEFALL (v2 com NavGrid A* + Interceptação + Coleta Real).
 *
 * Arquitetura AAA/Indie leve para celular (pensa a ~3 Hz, movimento suave a 60 FPS):
 * 1) NavGrid 2D + A* + Path Smoothing: bots conhecem TODOS os prédios, árvores e vãos estreitos —
 *    verifica se há espaço para o corpo e desvia de zonas de travamento recentes.
 * 2) Mapa Mental de 25 cruzamentos reais da Cidade (Heatmap de visitação — nunca gira em círculos).
 * 3) Fair Play (Zero Trapaça): o bot NÃO lê posição através de paredes; só percebe dentro do cone
 *    de visão frontal (110°), até 44m (2 quadras) ou 22m (1 quadra) com Visão Raio-X ligada.
 * 4) Interceptação Preditiva + Memória Temporária de Fuga (Last Known Position -> direção de fuga -> esquina provável).
 * 5) Coleta REAL de Garrafinhas de Água e Cards de Poder no chão (nascem e renascem com 0 água e 0 poderes!).
 * 6) Vetor Emocional (stress, impatience, confidence) + 3 Personalidades (Ousado, Estrategista, Cauteloso).
 */

import { avaliarVisaoCacador, segmentoBloqueadoPorPredio } from '../fisica/partidaMotor.js';
import { escolherEstrategiaFugitivo } from './estrategiaFugitivo.js';
import { escolherManobraFugitivo, encontrarManobraComCobertura } from './arsenalEstrategiasFugitivo.js';
import { REGRAS_BOMBA_FUMACA } from '../efeitos/bombaFumaca.js';
import { agoraMs } from '../cenario/relogioSincronizado.js';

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
        cargasClones: 0,
        cargasSupervelocidade: 0,
        cargasFumaca: 0,
        fumacaDisponivelEm: 0,
        planoFuga: null,
        historicoManobras: {},
        avaliarManobraEm: 0,
        poderAtivo: null,
        tempoPoderRestante: 0,
        ativouClonesNesteTick: false,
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
        reacaoFumaca: null,
        clonesDesmascarados: new Map(), // idClone -> { tempoSemVer }
        tempoEscondido: 0,
        estrategiaFuga: null,
        ultimaEstrategiaFuga: null,
        planoPosRaioX: null, // 'clones_emboscada' | 'fuga_oposta' | null
        // Memória anti-travamento (evita ficar preso entre árvore e prédio!)
        zonasTravadas: [], // [{ x, z, tempoRestante, vezes }]
        fugaTrava: null, // { x, z, tempoRestante }
        // Memória de missão pós-Portal Vermelho (sabe que acabou de sair do portal e busca ao redor)
        memoriaPortal: null, // { centroX, centroZ, tempoRestante, pontosVarredura, idxPonto }
        acumPensamento: Math.random() * 0.25,
        tempoRelogio: 0,
        avancoCacador: null,
        destinosSuspensos: [],
    };

    function totalCargasPoderes() {
        return (
            estado.cargasAdrenalina +
            estado.cargasRaioX +
            estado.cargasInvisibilidade +
            estado.cargasClones +
            estado.cargasSupervelocidade + estado.cargasFumaca
        );
    }

    function resetarInventario() {
        estado.aguaGotas = 0;
        estado.estamina = 100;
        estado.tempoCorridaLivre = 0;
        estado.tempoParado = 0;
        estado.cargasAdrenalina = 0;
        estado.cargasRaioX = 0;
        estado.cargasInvisibilidade = 0;
        estado.cargasClones = 0;
        estado.cargasSupervelocidade = 0;
        estado.cargasFumaca = 0;
        estado.fumacaDisponivelEm = 0;
        estado.planoFuga = null;
        estado.historicoManobras = {};
        estado.avaliarManobraEm = 0;
        estado.poderAtivo = null;
        estado.tempoPoderRestante = 0;
        estado.ativouClonesNesteTick = false;
        estado.caminho = [];
        estado.waypointIdx = 0;
        estado.fugaTrava = null;
        estado.ultimaPista = null;
        estado.ultimaObsAlvo = null;
        estado.reacaoFumaca = null;
        estado.alvoAvistadoId = null;
        estado.clonesDesmascarados.clear();
        estado.tempoEscondido = 0;
        estado.estrategiaFuga = null;
        estado.ultimaEstrategiaFuga = null;
        estado.planoPosRaioX = null;
        estado.avancoCacador = null;
        estado.destinosSuspensos.length = 0;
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
            else if (res.poderId === 'clones') estado.cargasClones = Math.min(3, estado.cargasClones + 3);
            else if (res.poderId === 'supervelocidade') estado.cargasSupervelocidade = Math.min(3, estado.cargasSupervelocidade + 3);
            else if (res.poderId === 'bomba_fumaca' && estado.papel === 'fugitivo') {
                estado.cargasFumaca = REGRAS_BOMBA_FUMACA.cargasMaximas;
            }
        }
    }

    function definirDestino(x, z, eu, navGrid, forcar = false) {
        const mudouMuito = Math.hypot(x - estado.destinoFinalX, z - estado.destinoFinalZ) > 2.0;
        const semCaminho = !estado.caminho || estado.waypointIdx >= estado.caminho.length;
        estado.destinoFinalX = x;
        estado.destinoFinalZ = z;
        if (navGrid && (forcar || mudouMuito || semCaminho || estado.tempoDesdeRecalculoRota >= 0.7)) {
            estado.caminho = navGrid.encontrarCaminho(eu.x, eu.z, x, z, estado.zonasTravadas);
            estado.waypointIdx = 0;
            estado.tempoDesdeRecalculoRota = 0;
        } else if (!navGrid) {
            estado.caminho = [{ x, z }];
            estado.waypointIdx = 0;
        }
    }

    function destinoSuspenso(x, z) {
        return estado.destinosSuspensos.some(destino =>
            destino.ate > estado.tempoRelogio && Math.hypot(destino.x - x, destino.z - z) < 1.5
        );
    }

    function verificarAvancoCacador(eu, navGrid) {
        if (estado.parado || estado.reacaoPendente > 0 || estado.fugaTrava) {
            estado.avancoCacador = null;
            return;
        }

        const x = estado.destinoFinalX;
        const z = estado.destinoFinalZ;
        const modo = estado.modo;
        const agora = estado.tempoRelogio;
        const amostra = estado.avancoCacador;
        // A medida usa a posição real do bot, inclusive quando o último waypoint já não gera movimento.
        if (!amostra || Math.hypot(eu.x - amostra.x, eu.z - amostra.z) > 0.6) {
            estado.avancoCacador = { x: eu.x, z: eu.z, desde: agora, refezRota: false };
            return;
        }
        if (agora - amostra.desde < 1.5) return;

        if (!amostra.refezRota) {
            definirDestino(x, z, eu, navGrid, true);
            amostra.refezRota = true;
            amostra.desde = agora;
            return;
        }

        // Suspende apenas o ponto que falhou, incluindo um possível ponto de interceptação.
        if (!destinoSuspenso(x, z)) {
            estado.destinosSuspensos.push({ x, z, ate: agora + 8 });
            if (estado.destinosSuspensos.length > 4) estado.destinosSuspensos.shift();
        }
        if (modo === 'investigar') estado.ultimaPista = null;
        registrarTravamento(eu.x, eu.z, eu, navGrid);
        estado.avancoCacador = null;
    }

    function ativarPoderBot(tipo) {
        if (estado.poderAtivo) return false;
        if (tipo === 'adrenalina' && estado.cargasAdrenalina > 0) {
            estado.cargasAdrenalina--;
        } else if (tipo === 'raio_x' && estado.cargasRaioX > 0) {
            estado.cargasRaioX--;
        } else if (tipo === 'invisibilidade' && estado.cargasInvisibilidade > 0) {
            estado.cargasInvisibilidade--;
        } else if (tipo === 'clones' && estado.cargasClones > 0) {
            estado.cargasClones--;
            estado.ativouClonesNesteTick = true;
        } else if (tipo === 'supervelocidade' && estado.cargasSupervelocidade > 0) {
            estado.cargasSupervelocidade--;
        } else {
            return false;
        }
        estado.poderAtivo = tipo;
        estado.tempoPoderRestante = tipo === 'clones' ? 15.0 : 10.0;
        return true;
    }

    function penalidadeZonasTravadas(x, z) {
        let penalidade = 0;
        for (const zona of estado.zonasTravadas) {
            if (Math.hypot(x - zona.x, z - zona.z) < 4.5) penalidade += 40;
        }
        return penalidade;
    }

    function registrarTravamento(x, z, eu, navGrid) {
        let zona = estado.zonasTravadas.find(item => Math.hypot(item.x - x, item.z - z) < 3.6);
        if (zona) {
            zona.vezes += 1;
            zona.tempoRestante = 25.0;
        } else {
            zona = { x, z, tempoRestante: 25.0, vezes: 1 };
            estado.zonasTravadas.push(zona);
            if (estado.zonasTravadas.length > 6) estado.zonasTravadas.shift();
        }

        const waypoint = estado.caminho[estado.waypointIdx];
        const recuoAngulo = waypoint && Math.hypot(waypoint.x - x, waypoint.z - z) > 0.1
            ? Math.atan2(z - waypoint.z, x - waypoint.x)
            : Math.PI * 1.5 - (eu?.heading ?? 0);
        const saida = navGrid?.encontrarSaidaCurta(x, z, recuoAngulo, estado.zonasTravadas);
        estado.caminho = saida ? [saida] : [];
        estado.waypointIdx = 0;
        estado.fugaTrava = saida ? { ...saida, tempoRestante: 3.5 } : null;
        if (saida) {
            estado.modo = 'desviar_trava';
            estado.parado = false;
            estado.correndo = false;
        }
    }

    function notificarChegadaPortalVermelho(x, z, navGrid) {
        // Sabe que acabou de atravessar o Portal Vermelho: gera 3 pontos de varredura ao redor do prédio próximo!
        const pontosVarredura = [];
        const angInicial = Math.random() * Math.PI * 2;
        for (let i = 0; i < 3; i++) {
            const ang = angInicial + (i * Math.PI * 2) / 3;
            const raio = 11.5 + (i % 2) * 4.5;
            const cx = Math.max(-44, Math.min(44, x + Math.cos(ang) * raio));
            const cz = Math.max(-41, Math.min(41, z + Math.sin(ang) * raio));
            const livre = navGrid ? navGrid.pontoLivreMaisProximo(cx, cz) : { x: cx, z: cz };
            pontosVarredura.push(livre);
        }
        estado.memoriaPortal = {
            centroX: x,
            centroZ: z,
            tempoRestante: 14.0,
            pontosVarredura,
            idxPonto: 0,
        };
        estado.fugaTrava = null;
        estado.caminho = [];
        estado.waypointIdx = 0;
        estado.tempoDesdeRecalculoRota = 99;
    }

    function atualizarRecursos(dt, movendo) {
        if (estado.zonasTravadas.length > 0) {
            for (let i = estado.zonasTravadas.length - 1; i >= 0; i--) {
                estado.zonasTravadas[i].tempoRestante -= dt;
                if (estado.zonasTravadas[i].tempoRestante <= 0) {
                    estado.zonasTravadas.splice(i, 1);
                }
            }
        }
        if (estado.fugaTrava) {
            estado.fugaTrava.tempoRestante -= dt;
            if (estado.fugaTrava.tempoRestante <= 0) {
                estado.fugaTrava = null;
            }
        }
        if (estado.memoriaPortal) {
            estado.memoriaPortal.tempoRestante -= dt;
            if (estado.memoriaPortal.tempoRestante <= 0) {
                estado.memoriaPortal = null;
            }
        }
        if (estado.poderAtivo) {
            estado.tempoPoderRestante -= dt;
            if (estado.tempoPoderRestante <= 0) {
                estado.poderAtivo = null;
                estado.tempoPoderRestante = 0;
            }
        }

        // Regra oficial: 10s correndo para CADA gota de água; sem água, 10s livres e depois drena estamina
        if (estado.correndo && movendo && estado.estamina > 0) {
            estado.tempoParado = 0;
            estado.tempoCorridaLivre += dt;
            if (estado.aguaGotas > 0) {
                if (estado.tempoCorridaLivre >= 10.0) {
                    estado.tempoCorridaLivre -= 10.0;
                    estado.aguaGotas = Math.max(0, estado.aguaGotas - 1);
                }
            } else if (estado.tempoCorridaLivre > 10.0) {
                estado.estamina = Math.max(0, estado.estamina - (100 / 6.0) * dt);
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

            let nota = calorLocal * 58 + calorArea * 34 + Math.random() * 14 - penalidadeZonasTravadas(no.x, no.z);
            if (preferirInterior && no.ehInterior) nota += 22;
            if (vId === evitarNoId) nota -= 30;
            if (destinoSuspenso(no.x, no.z)) nota -= 200;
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
            const nota = distAmeaca * 1.35 + (protegido ? 44 : 0) + mapaCalor[vId] * 16
                + bonusInterior + Math.random() * 8 - penalidadeZonasTravadas(no.x, no.z);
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
            if (destinoSuspenso(it.x, it.z)) continue;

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

    /**
     * Visão Estratégica (Cerco / Contorno de Prédios):
     * Quando o alvo está correndo perto da borda do mapa ou rente a um prédio grande com poucas saídas,
     * avalia se vale a pena cortar pelo outro lado do prédio para interceptar a saída em vez de seguir em linha reta!
     */
    function calcularPontoCercoEstrategico(eu, alvo, dirX, dirZ, menorDist, obstaculos, navGrid) {
        if (menorDist < 7.0 || menorDist > 28.0 || !obstaculos || !obstaculos.length) return null;
        const pertoBorda = Math.abs(alvo.x) > 30 || Math.abs(alvo.z) > 27;

        let predioProximo = null;
        let melhorDistPredio = 9.5;
        for (let i = 0; i < obstaculos.length; i++) {
            const b = obstaculos[i];
            if (!b || b.height < 3.0 || b.w < 4.0 || b.d < 4.0) continue;
            const d = Math.hypot(alvo.x - b.x, alvo.z - b.z) - Math.max(b.w, b.d) * 0.5;
            if (d < melhorDistPredio) {
                melhorDistPredio = d;
                predioProximo = b;
            }
        }
        if (!predioProximo && !pertoBorda) return null;

        // Projeta a saída à frente do alvo (do outro lado do quarteirão/prédio)
        const alcance = pertoBorda ? 10.5 : 12.0;
        const saidaRawX = Math.max(-44, Math.min(44, alvo.x + dirX * alcance));
        const saidaRawZ = Math.max(-41, Math.min(41, alvo.z + dirZ * alcance));
        const saida = navGrid ? navGrid.pontoLivreMaisProximo(saidaRawX, saidaRawZ) : { x: saidaRawX, z: saidaRawZ };

        // Só vale cortar caminho se a saída for taticamente vantajosa (não mandar o caçador para longe demais)
        const distEuSaida = Math.hypot(saida.x - eu.x, saida.z - eu.z);
        if (distEuSaida < menorDist + 6.5 && distEuSaida > 2.2) {
            return saida;
        }
        return null;
    }

    function reagirAFumaca(ctx) {
        const { eu, navGrid, obstaculos, fumaca, ouvirPasso } = ctx;
        const pista = estado.ultimaPista;
        const nuvem = fumaca?.obterNuvemPerceptivel(
            eu, pista, ponto => segmentoBloqueadoPorPredio(eu.x, eu.z, ponto.x, ponto.z, obstaculos)
        );
        if (!nuvem) {
            estado.reacaoFumaca = null;
            return false;
        }

        const distancia = Math.hypot(eu.x - nuvem.x, eu.z - nuvem.z);
        const dentro = distancia < nuvem.raio;
        const ouviu = ouvirPasso?.(eu) ?? null;
        const temPistaNaNuvem = pista && Math.hypot(pista.x - nuvem.x, pista.z - nuvem.z) < nuvem.raio + 3;
        let reacao = estado.reacaoFumaca;
        if (!reacao || reacao.inicioNuvem !== nuvem.inicio) {
            const rumoNuvem = Math.atan2(nuvem.x - eu.x, nuvem.z - eu.z);
            const rumoPista = temPistaNaNuvem ? Math.atan2(pista.dirX, pista.dirZ) : rumoNuvem;
            reacao = {
                inicioNuvem: nuvem.inicio,
                inicioReacao: estado.tempoRelogio,
                rumoPista,
                lado: Math.sin(rumoPista - rumoNuvem) < 0 ? -1 : 1,
                rumoVigia: rumoNuvem,
            };
            estado.reacaoFumaca = reacao;
        }

        const primeiroImpulso = dentro && temPistaNaNuvem && perfil.coragemRisco >= 0.7 &&
            estado.tempoRelogio - reacao.inicioReacao < 0.4;
        const vigiar = !dentro && ouviu === null && perfil.coragemRisco < 0.5;
        const tangente = reacao.rumoVigia + reacao.lado * 1.35;
        const rumoSaida = primeiroImpulso ? reacao.rumoPista
            : dentro && distancia > 0.55 ? Math.atan2(eu.x - nuvem.x, eu.z - nuvem.z)
            : dentro ? reacao.rumoPista : tangente;
        const raioSaida = nuvem.raio + 1.2;
        let x = nuvem.x + Math.sin(rumoSaida) * raioSaida;
        let z = nuvem.z + Math.cos(rumoSaida) * raioSaida;

        if (ouviu !== null && !primeiroImpulso) {
            // O som estéreo indica um lado. A direção para frente/trás continua sendo uma inferência.
            const rumoBusca = (eu.heading || 0) + ouviu * Math.PI / 3;
            x = eu.x + Math.sin(rumoBusca) * 2.8;
            z = eu.z + Math.cos(rumoBusca) * 2.8;
        }
        if (vigiar) {
            x = nuvem.x - Math.sin(reacao.rumoVigia) * raioSaida;
            z = nuvem.z - Math.cos(reacao.rumoVigia) * raioSaida;
        }

        const chegouAoPonto = Math.hypot(x - eu.x, z - eu.z) <= 0.85;
        if (!chegouAoPonto && destinoSuspenso(x, z)) return false;

        estado.modo = ouviu !== null && !primeiroImpulso ? 'fumaca_ouvir'
            : primeiroImpulso ? 'fumaca_avancar' : vigiar ? 'fumaca_vigiar' : 'fumaca_contornar';
        estado.parado = chegouAoPonto;
        estado.correndo = primeiroImpulso && estado.estamina > 8;
        reacao.rumoVigia = Math.atan2(nuvem.x - eu.x, nuvem.z - eu.z);
        if (!estado.parado) definirDestino(x, z, eu, navGrid);
        return true;
    }

    function lancarFumaca(disparar, eu) {
        const agora = agoraMs();
        if (estado.poderAtivo || estado.cargasFumaca <= 0 || agora < estado.fumacaDisponivelEm || !disparar?.(eu)) return false;
        estado.cargasFumaca--;
        estado.fumacaDisponivelEm = agora + Math.max(REGRAS_BOMBA_FUMACA.intervaloDisparoMs, 3000);
        return true;
    }

    function executarManobraFuga(ctx, situacao) {
        const { eu, navGrid, obstaculos, dispararFumaca } = ctx;
        const { cacador, perigoVisivel, vendoPorRaioX, distCacador, protegido } = situacao;
        const tempo = estado.tempoRelogio;
        let plano = estado.planoFuga;

        if (plano?.espera) {
            if (protegido && tempo < plano.fim) {
                estado.modo = 'esconder_ativo';
                estado.parado = true;
                estado.correndo = false;
                return true;
            }
            // A rotina de esconderijo continua a partir do tempo já aguardado.
            estado.tempoEscondido = Math.max(estado.tempoEscondido, tempo - plano.inicio);
            estado.planoFuga = null;
            return false;
        }

        if (!plano) {
            if (tempo < estado.avaliarManobraEm || !navGrid) return false;
            const fumacaPronta = dispararFumaca && estado.cargasFumaca > 0 && agoraMs() >= estado.fumacaDisponivelEm;
            const cargas = {
                fumaca: fumacaPronta,
                clones: ctx.clonesDisponiveis !== false && estado.cargasClones > 0,
                adrenalina: estado.cargasAdrenalina > 0,
                supervelocidade: estado.cargasSupervelocidade > 0,
            };
            const podeManobrar = !estado.poderAtivo && perigoVisivel && eu.sendoVisto && distCacador <= 20 &&
                (cargas.fumaca || cargas.clones || cargas.adrenalina || cargas.supervelocidade);
            const ameaca = perigoVisivel || vendoPorRaioX ? cacador : null;
            const cacadorSeAproxima = vendoPorRaioX &&
                (eu.x - cacador.x) * Math.sin(cacador.heading || 0) +
                (eu.z - cacador.z) * Math.cos(cacador.heading || 0) > distCacador * 0.3;
            if (!podeManobrar && !cacadorSeAproxima && !protegido) return false;
            estado.avaliarManobraEm = tempo + 0.9;
            const rota = (podeManobrar || cacadorSeAproxima)
                ? encontrarManobraComCobertura(eu, ameaca, navGrid, obstaculos) : null;
            const escolha = escolherManobraFugitivo({
                cargas, visto: podeManobrar, dist: distCacador, vida: eu.vida, rota, perfil,
                vendoPorRaioX, cacadorSeAproxima, protegido, estamina: estado.estamina,
            }, estado.historicoManobras, tempo);
            if (!escolha) return false;

            if (escolha.abertura === 'bomba_fumaca') {
                if (!lancarFumaca(dispararFumaca, eu)) return false;
            } else if (escolha.abertura && !ativarPoderBot(escolha.abertura)) {
                return false;
            }
            estado.historicoManobras[escolha.id] = tempo;
            estado.estrategiaFuga = null;
            plano = {
                ...escolha, inicio: tempo, fim: tempo + (escolha.espera ?? 10),
                virou: false, avaliouInvisibilidade: false,
            };
            estado.planoFuga = plano;
            if (escolha.espera) {
                estado.modo = 'esconder_ativo';
                estado.parado = true;
                estado.correndo = false;
                return true;
            }
        }

        const { esquina, saida } = plano.rota;
        if (Math.hypot(esquina.x - eu.x, esquina.z - eu.z) < 0.95) plano.virou = true;
        const destino = plano.virou ? saida : esquina;
        const chegou = plano.virou && Math.hypot(saida.x - eu.x, saida.z - eu.z) < 0.95;
        const riscoImediato = tempo - plano.inicio > 0.8 && eu.sendoVisto && perigoVisivel && distCacador < 4;
        if (chegou || riscoImediato || tempo >= plano.fim ||
            !navGrid.linhaLivreNoGrid(eu.x, eu.z, destino.x, destino.z)) {
            estado.planoFuga = null;
            return false;
        }

        if (plano.id === 'sumir_no_beco' && !plano.avaliouInvisibilidade &&
            plano.virou && eu.sendoVisto && perigoVisivel && distCacador <= 12) {
            plano.avaliouInvisibilidade = true;
            ativarPoderBot('invisibilidade');
        }
        estado.modo = 'fugir';
        estado.parado = false;
        estado.correndo = estado.estamina > 5;
        estado.destinoFinalX = destino.x;
        estado.destinoFinalZ = destino.z;
        if (estado.caminho[0] !== destino || estado.caminho.length !== 1) {
            estado.caminho = [destino];
            estado.waypointIdx = 0;
        }
        return true;
    }

    function pensar(ctx) {
        const {
            eu,
            participantes,
            clonesAtivos = [],
            clonesDisponiveis = true,
            supervelocidadeAtiva = false,
            obstaculos,
            torreSalvePos,
            portalVermelhoPos,
            navGrid,
            coletaveis,
        } = ctx;
        const em = estado.emocao;

        // A saída curta permanece ativa até o bot chegar ao ponto livre.
        if (estado.fugaTrava) {
            estado.planoFuga = null;
            if (Math.hypot(estado.fugaTrava.x - eu.x, estado.fugaTrava.z - eu.z) > 0.25) return;
            estado.fugaTrava = null;
            estado.caminho = [];
            estado.tempoDesdeRecalculoRota = 99;
        }

        if (estado.papel === 'cacador') {
            // O portal tem prioridade enquanto a entrada é alcançável.
            if (portalVermelhoPos && !destinoSuspenso(portalVermelhoPos.x, portalVermelhoPos.z)) {
                estado.modo = 'portal_vermelho';
                estado.parado = false;
                estado.correndo = estado.estamina > 10;
                definirDestino(portalVermelhoPos.x, portalVermelhoPos.z, eu, navGrid);
                return;
            }

            // 1. Percepção justa (Zero Trapaça): cone frontal + 44m (ou 22m Raio-X)
            //    Clones de Fugitivo entram no MESMO pool visual dos jogadores reais (o Caçador NÃO sabe quem é real!).
            const candidatosVisuais = [];
            for (let i = 0; i < participantes.length; i++) {
                const p = participantes[i];
                if (p.id === eu.id || p.papel !== 'fugitivo' || p.capturado) continue;
                candidatosVisuais.push(p);
            }
            const clonesFugitivoAtivos = [];
            for (let i = 0; i < clonesAtivos.length; i++) {
                const cl = clonesAtivos[i];
                if (cl && cl.papel === 'fugitivo' && !cl.capturado) {
                    clonesFugitivoAtivos.push(cl);
                    candidatosVisuais.push(cl);
                }
            }

            // Se não há mais clones ativos na cena, limpa a memória de clones desmascarados
            if (clonesFugitivoAtivos.length === 0) {
                if (estado.clonesDesmascarados.size > 0) estado.clonesDesmascarados.clear();
            } else {
                // Desmascaramento físico humano: se o Caçador encostar/atravessar um clone intangível (<= 1.55m),
                // percebe na hora que é falso e marca como desmascarado!
                for (let i = 0; i < clonesFugitivoAtivos.length; i++) {
                    const cl = clonesFugitivoAtivos[i];
                    const d = Math.hypot(cl.x - eu.x, cl.z - eu.z);
                    if (d <= 1.55) {
                        estado.clonesDesmascarados.set(cl.id, { tempoSemVer: 0 });
                        if (estado.alvoAvistadoId === cl.id) {
                            estado.alvoAvistadoId = null;
                            estado.alvoPendenteId = null;
                        }
                    }
                }
            }

            // Avalia visão justa para todos os candidatos e aplica escolha humana por custo-benefício
            const fwdX = Math.sin(eu.heading || 0);
            const fwdZ = Math.cos(eu.heading || 0);
            const visiveisIds = new Set();
            let alvoMaisPerto = null;
            let menorDist = Infinity;
            let melhorNotaAlvo = -Infinity;

            for (let i = 0; i < candidatosVisuais.length; i++) {
                const p = candidatosVisuais[i];
                const vis = avaliarVisaoCacador(
                    { x: eu.x, z: eu.z, heading: eu.heading, raioXAtivo: estado.poderAtivo === 'raio_x' },
                    p,
                    obstaculos,
                    ctx.fumaca?.bloqueiaVisao
                );
                if (!vis.vendo) continue;
                visiveisIds.add(p.id);

                // Ignora clones que o Caçador já desmascarou recentemente (até perdê-los de vista por > 3.5s)
                if (estado.clonesDesmascarados.has(p.id)) {
                    estado.clonesDesmascarados.get(p.id).tempoSemVer = 0;
                    continue;
                }

                // Nota de custo-benefício humana: proximidade + alinhamento frontal + continuidade (sem zigue-zague)
                const dx = p.x - eu.x;
                const dz = p.z - eu.z;
                const d = Math.max(0.01, vis.distancia);
                const alinhamento = (dx * fwdX + dz * fwdZ) / d; // -1..+1
                const bonusContinuidade = estado.alvoAvistadoId === p.id ? 14 : 0;
                const ruidoHumano = (Math.random() - 0.5) * 3.0;
                const nota = (44 - d) * 2.1 + alinhamento * 10 + bonusContinuidade + ruidoHumano;

                if (nota > melhorNotaAlvo) {
                    melhorNotaAlvo = nota;
                    menorDist = vis.distancia;
                    alvoMaisPerto = p;
                }
            }

            // Decaimento de memória humana: se um clone desmascarado sumir de vista por > 3.5s,
            // no meio do caos o Caçador pode voltar a confundi-lo caso reapareça!
            if (estado.clonesDesmascarados.size > 0) {
                for (const [idClone, mem] of estado.clonesDesmascarados.entries()) {
                    if (!visiveisIds.has(idClone)) {
                        mem.tempoSemVer += 0.30;
                        if (mem.tempoSemVer > 3.5) {
                            estado.clonesDesmascarados.delete(idClone);
                        }
                    }
                }
            }

            if (alvoMaisPerto) {
                estado.reacaoFumaca = null;
                if (estado.alvoAvistadoId !== alvoMaisPerto.id) {
                    // Se estava perseguindo um clone que acabou de desmascarar, troca de alvo imediatamente (reflexo já alerta!)
                    const jaEmPerseguicao = estado.modo === 'perseguir' && clonesFugitivoAtivos.length > 0;
                    if (jaEmPerseguicao) {
                        estado.alvoAvistadoId = alvoMaisPerto.id;
                        estado.alvoPendenteId = null;
                        estado.reacaoPendente = 0;
                    } else {
                        if (estado.alvoPendenteId !== alvoMaisPerto.id || estado.reacaoPendente <= 0) {
                            estado.alvoPendenteId = alvoMaisPerto.id;
                            estado.reacaoPendente = perfil.reacaoSegundos;
                        }
                        return;
                    }
                }

                // Calcula velocidade real do alvo para INTERCEPTAÇÃO PREDITIVA + VISÃO ESTRATÉGICA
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

                // Visão Estratégica: tenta cercar / cortar saída do prédio antes da perseguição linear simples!
                let alvoInterceptX = alvoMaisPerto.x;
                let alvoInterceptZ = alvoMaisPerto.z;
                const pontoCerco = calcularPontoCercoEstrategico(
                    eu,
                    alvoMaisPerto,
                    dirX,
                    dirZ,
                    menorDist,
                    obstaculos,
                    navGrid
                );
                if (pontoCerco) {
                    alvoInterceptX = pontoCerco.x;
                    alvoInterceptZ = pontoCerco.z;
                } else if (menorDist > 5.5 && velNorm > 0.8) {
                    const tempoAntecipacao = Math.min(1.75, Math.max(0.4, menorDist / 7.5));
                    const candX = Math.max(-45, Math.min(45, alvoMaisPerto.x + velX * tempoAntecipacao));
                    const candZ = Math.max(-42, Math.min(42, alvoMaisPerto.z + velZ * tempoAntecipacao));
                    const livre = navGrid ? navGrid.pontoLivreMaisProximo(candX, candZ) : { x: candX, z: candZ };
                    alvoInterceptX = livre.x;
                    alvoInterceptZ = livre.z;
                }

                const ganhoProximidade = Math.max(0, 1 - menorDist / 34);
                const custoEstamina = estado.estamina < 25 ? 0.45 * perfil.economiaEstamina : 0.08;
                // Reação a Supervelocidade: se o fugitivo desacelerou o mundo e está longe (>8m), poupa estamina!
                const penalidadeSuperVel = supervelocidadeAtiva && menorDist > 8.0 ? 34 : 0;
                const notaCorrer =
                    ganhoProximidade * 78 +
                    em.stress * 25 +
                    perfil.coragemRisco * 18 +
                    (1 - em.confidence) * 14 -
                    custoEstamina * 45 -
                    penalidadeSuperVel;

                estado.modo = 'perseguir';
                estado.parado = false;
                estado.correndo = notaCorrer > 32 && estado.estamina > 8;

                // Curta distância (< 6.5m): fecha direto em cima da posição real do fugitivo (mesmo parado/descansando!),
                // evitando travar a ~1.4m esperando o alvo se mexer > 2.4m para recalcular o A*!
                if (menorDist < 6.5 && !destinoSuspenso(alvoMaisPerto.x, alvoMaisPerto.z)) {
                    estado.destinoFinalX = alvoMaisPerto.x;
                    estado.destinoFinalZ = alvoMaisPerto.z;
                    estado.caminho = [{ x: alvoMaisPerto.x, z: alvoMaisPerto.z }];
                    estado.waypointIdx = 0;
                } else {
                    if (destinoSuspenso(alvoInterceptX, alvoInterceptZ)) {
                        alvoInterceptX = alvoMaisPerto.x;
                        alvoInterceptZ = alvoMaisPerto.z;
                    }
                    // Só força recálculo A* se o alvo deslocou > 2.4m ou o caminho acabou (economiza CPU no mobile!)
                    const deslocDestino = Math.hypot(
                        alvoInterceptX - estado.destinoFinalX,
                        alvoInterceptZ - estado.destinoFinalZ
                    );
                    const precisaRecalcular = deslocDestino > 2.4 || estado.waypointIdx >= estado.caminho.length;
                    definirDestino(alvoInterceptX, alvoInterceptZ, eu, navGrid, precisaRecalcular);
                }

                // USO ESTRATÉGICO DE PODERES DO CAÇADOR EM PERSEGUIÇÃO (NUNCA ALEATÓRIO!)
                if (!estado.poderAtivo) {
                    const totalAlvosVisiveis = visiveisIds.size;
                    // 1. Supervelocidade: alvo longe (>= 16m) ou 2+ fugitivos avistados juntos (>= 9m) para encurtar rápido!
                    if (
                        estado.cargasSupervelocidade > 0 &&
                        ((totalAlvosVisiveis >= 2 && menorDist >= 9.0) || (menorDist >= 16.0 && menorDist <= 42.0))
                    ) {
                        ativarPoderBot('supervelocidade');
                    }
                    // 2. Invisibilidade: aproximação furtiva/emboscada (8m a 22m) para maximizar chance de captura!
                    else if (estado.cargasInvisibilidade > 0 && menorDist >= 8.0 && menorDist <= 22.0) {
                        const notaInvisCacador =
                            (1 - Math.abs(menorDist - 14) / 10) * 55 + em.stress * 25 + perfil.usoPoderAgressivo * 22;
                        if (notaInvisCacador > 58) ativarPoderBot('invisibilidade');
                    }
                    // 3. Adrenalina: arrancada em perseguição média/longa (5m a 24m)
                    else if (estado.cargasAdrenalina > 0 && menorDist >= 5.0 && menorDist <= 24.0) {
                        const notaAdrenalina =
                            ganhoProximidade * 65 + em.stress * 35 + perfil.usoPoderAgressivo * 20;
                        if (notaAdrenalina > 68) ativarPoderBot('adrenalina');
                    }
                }
                return;
            }

            // Perdeu visão do alvo que estava perseguindo!
            const alvoPerdidoId = estado.alvoAvistadoId;
            estado.alvoAvistadoId = null;
            estado.alvoPendenteId = null;
            estado.tempoSemVerAlguem += 0.32;
            em.stress = Math.max(0.08, em.stress - 0.06);
            if (estado.tempoSemVerAlguem > 16) {
                em.impatience = Math.min(1, em.impatience + 0.045);
                em.confidence = Math.max(0.15, em.confidence - 0.015);
            }

            if (reagirAFumaca(ctx)) return;

            // Reação tática imediata ao perder o alvo (Zero Trapaça: deduz pelo que acabou de acontecer!)
            if (alvoPerdidoId && !estado.poderAtivo && estado.ultimaPista) {
                const distPistaImediata = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
                const alvoObj = participantes.find(p => p.id === alvoPerdidoId) || null;
                const bloqueadoPorParede = alvoObj
                    ? segmentoBloqueadoPorPredio(eu.x, eu.z, alvoObj.x, alvoObj.z, obstaculos)
                    : segmentoBloqueadoPorPredio(eu.x, eu.z, estado.ultimaPista.x, estado.ultimaPista.z, obstaculos);

                // 4. Alvo ficou INVISÍVEL perto (sumiu na rua aberta <= 18m): ativa MULTICLONE para dispersar e esbarrar!
                if (
                    estado.cargasClones > 0 &&
                    distPistaImediata <= 18.0 &&
                    alvoObj &&
                    alvoObj.invisivel &&
                    !bloqueadoPorParede
                ) {
                    ativarPoderBot('clones');
                }
                // 5. Alvo entrou atrás de uma PAREDE perto (<= 22m): ativa VISÃO RAIO-X na hora para não perder o rastro!
                else if (estado.cargasRaioX > 0 && distPistaImediata <= 22.0 && bloqueadoPorParede) {
                    ativarPoderBot('raio_x');
                }
            }

            // 1.5. Missão Pós-Portal Vermelho: sabe que acabou de sair do portal e há alguém por perto (atrás da parede)!
            //      Varre os arredores (3 pontos ao redor do quarteirão); se ninguém aparecer em 14s, encerra a missão.
            if (estado.memoriaPortal && estado.memoriaPortal.tempoRestante > 0) {
                const mp = estado.memoriaPortal;
                while (mp.idxPonto < mp.pontosVarredura.length) {
                    const ponto = mp.pontosVarredura[mp.idxPonto];
                    if (Math.hypot(ponto.x - eu.x, ponto.z - eu.z) > 2.6 && !destinoSuspenso(ponto.x, ponto.z)) {
                        estado.modo = 'varredura_portal';
                        estado.parado = false;
                        estado.correndo = estado.estamina > 18;
                        definirDestino(ponto.x, ponto.z, eu, navGrid);
                        return;
                    }
                    mp.idxPonto++;
                }
                // Concluiu a varredura local sem encontrar o fugitivo -> encerra missão e volta à rotina normal!
                estado.memoriaPortal = null;
            }

            // 2. Memória Temporária de Fuga: (0) Última Posição -> (1) Direção de Fuga -> (2) Esquina Lateral Provável
            if (estado.ultimaPista && estado.ultimaPista.tempoRestante > 0) {
                const distPista = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
                if (distPista <= 22.0 && !estado.poderAtivo && estado.cargasRaioX > 0) {
                    const bloqueadoPista = segmentoBloqueadoPorPredio(
                        eu.x,
                        eu.z,
                        estado.ultimaPista.x,
                        estado.ultimaPista.z,
                        obstaculos
                    );
                    if (bloqueadoPista) {
                        ativarPoderBot('raio_x');
                    }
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
                    estado.parado = false;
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
                    estado.parado = false;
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
            const retomandoPatrulha = estado.modo !== 'patrulha';
            estado.modo = 'patrulha';
            estado.parado = estado.estamina <= 12;
            const distDest = Math.hypot(estado.destinoFinalX - eu.x, estado.destinoFinalZ - eu.z);
            if (retomandoPatrulha || distDest < 2.6 || estado.noDestinoId === estado.noAtualId ||
                estado.waypointIdx >= estado.caminho.length || destinoSuspenso(estado.destinoFinalX, estado.destinoFinalZ)) {
                const proxNo = escolherProximoNoMapaMental(estado.noAnteriorId, true);
                estado.noDestinoId = proxNo;
                definirDestino(NOS_MAPA_CIDADE[proxNo].x, NOS_MAPA_CIDADE[proxNo].z, eu, navGrid, true);
            }
            estado.correndo = !estado.parado && em.impatience > 0.5 && (estado.aguaGotas > 0.5 || estado.estamina > 58);
            return;
        }

        // ==================== CÉREBRO DO FUGITIVO (IA v3) ====================
        const cacador = participantes.find(p => p.papel === 'cacador');
        const cacadorVisivel = Boolean(cacador && !cacador.invisivel);
        const raioXAtivoAgora = estado.poderAtivo === 'raio_x';
        let perigoVisivel = false;
        let vendoPorRaioX = false;
        let bloqueadoPorPredio = true;
        let distCacador = Infinity;

        if (cacador && cacadorVisivel) {
            distCacador = Math.hypot(cacador.x - eu.x, cacador.z - eu.z);
            bloqueadoPorPredio = segmentoBloqueadoPorPredio(eu.x, eu.z, cacador.x, cacador.z, obstaculos);
            // Zero Trapaça:
            // - Se o Caçador estiver INVISÍVEL, o Fugitivo NUNCA lê a posição dele!
            // - SEM Raio-X, o Fugitivo NUNCA vê através de paredes!
            // - Só detecta se: (a) está sendo visto e Caçador visível, (b) linha limpa e Caçador visível <= 38m,
            //   ou (c) Raio-X ativo dentro de 1 quadra (<= 22m) com Caçador visível.
            const bloqueadoPorFumaca = ctx.fumaca?.bloqueiaVisao?.(eu, cacador);
            if (!bloqueadoPorFumaca && (eu.sendoVisto || (!bloqueadoPorPredio && distCacador <= 38))) {
                perigoVisivel = true;
                estado.ultimaPista = {
                    x: cacador.x,
                    z: cacador.z,
                    dirX: Math.sin(cacador.heading || 0),
                    dirZ: Math.cos(cacador.heading || 0),
                    tempoRestante: 10.0,
                    faseBusca: 0,
                };
            } else if (raioXAtivoAgora && distCacador <= 22.0) {
                vendoPorRaioX = true;
                estado.ultimaPista = {
                    x: cacador.x,
                    z: cacador.z,
                    dirX: Math.sin(cacador.heading || 0),
                    dirZ: Math.cos(cacador.heading || 0),
                    tempoRestante: 10.0,
                    faseBusca: 0,
                };
            }
        }

        if (!perigoVisivel || distCacador > 26) estado.estrategiaFuga = null;

        // Desespero emocional crescente conforme a vida cai durante os 10s de visão!
        const desesperoVida = Math.max(0, Math.min(1, (100 - (eu.vida ?? 100)) / 100));
        if (eu.sendoVisto) {
            em.stress = Math.min(1, Math.max(em.stress, 0.25 + desesperoVida * 0.85) + 0.08);
            em.confidence = Math.max(0.12, em.confidence - 0.035);
        } else if (perigoVisivel) {
            em.stress = Math.min(1, em.stress + 0.14);
        }

        // 0) ALERTA CEGO (Sendo visto por um Caçador INVISÍVEL):
        // O Fugitivo sente o aviso vermelho de vida caindo, mas NÃO SABE onde o Caçador está!
        // Corre às cegas para um prédio/esquina qualquer ou portal próximo sem ler cacador.x/z.
        if (eu.sendoVisto && !cacadorVisivel) {
            estado.tempoEscondido = 0;
            estado.modo = 'fugir';
            estado.parado = false;
            estado.correndo = estado.estamina > 10;
            estado.planoFuga = null;
            if (!estado.poderAtivo && eu.vida < 65) {
                if (lancarFumaca(ctx.dispararFumaca, eu)) estado.estrategiaFuga = null;
                else if (estado.cargasInvisibilidade > 0) ativarPoderBot('invisibilidade');
                else if (estado.cargasAdrenalina > 0) ativarPoderBot('adrenalina');
            }
            if (estado.caminho.length === 0 || estado.waypointIdx >= estado.caminho.length) {
                const idxAleatorio = Math.floor(Math.random() * NOS_MAPA_CIDADE.length);
                const noCego = NOS_MAPA_CIDADE[idxAleatorio];
                estado.noDestinoId = idxAleatorio;
                definirDestino(noCego.x, noCego.z, eu, navGrid, true);
            }
            return;
        }

        const limiarVidaTorre = 48 + perfil.coragemRisco * 22 + desesperoVida * 15;
        const distTorre = torreSalvePos ? Math.hypot(torreSalvePos.x - eu.x, torreSalvePos.z - eu.z) : Infinity;
        const priorizaTorre = perigoVisivel && eu.vida < limiarVidaTorre && distTorre < 28 && distTorre < distCacador + 8;
        const protegido = !perigoVisivel && !eu.sendoVisto && bloqueadoPorPredio &&
            estado.ultimaPista && Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z) <= 24 &&
            estado.tempoEscondido < 0.6 && !estado.poderAtivo && estado.cargasRaioX === 0;

        // A Torre mantém prioridade sobre rotas táticas. A fumaça não ocupa o slot de outro poder.
        if (priorizaTorre) estado.planoFuga = null;
        else if (executarManobraFuga(ctx, { cacador, perigoVisivel, vendoPorRaioX, distCacador, protegido })) return;

        // Executa plano gravado pós-Raio-X assim que o Raio-X encerra (respeitando 1 poder por vez!)
        if (!estado.poderAtivo && estado.planoPosRaioX && estado.ultimaPista) {
            const plano = estado.planoPosRaioX;
            estado.planoPosRaioX = null;
            const distUlt = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
            if (plano === 'clones_emboscada' && clonesDisponiveis && estado.cargasClones > 0 && distUlt >= 7.0 && distUlt <= 20.0) {
                ativarPoderBot('clones');
            } else if (plano === 'fuga_oposta' && distUlt <= 24.0) {
                if (estado.cargasSupervelocidade > 0 && distUlt <= 14.0) ativarPoderBot('supervelocidade');
                else if (estado.cargasInvisibilidade > 0) ativarPoderBot('invisibilidade');
                else if (estado.cargasAdrenalina > 0) ativarPoderBot('adrenalina');
            }
        }

        // 1) LEITURA COM RAIO-X ESCONDIDO ATRÁS DE PRÉDIO (Correr pelas Costas vs. Saída Oposta!)
        if (vendoPorRaioX && cacador && bloqueadoPorPredio && !eu.sendoVisto) {
            const paraMimX = eu.x - cacador.x;
            const paraMimZ = eu.z - cacador.z;
            const lenParaMim = Math.hypot(paraMimX, paraMimZ) || 1;
            const cacFwdX = Math.sin(cacador.heading || 0);
            const cacFwdZ = Math.cos(cacador.heading || 0);
            // dotCostas < -0.25 => Caçador está DE COSTAS indo embora!
            // dotCostas >  0.30 => Caçador está VINDO na direção do esconderijo!
            const dotCostas = (paraMimX * cacFwdX + paraMimZ * cacFwdZ) / lenParaMim;

            if (dotCostas < -0.25 && distCacador >= 7.0) {
                // TRUQUE REALISTA: Caçador virou as costas! Atravessa pelas costas dele para outra quadra!
                estado.tempoEscondido = 0;
                estado.planoPosRaioX = null;
                estado.modo = 'fugir';
                estado.parado = false;
                const noCostas = escolherNoFugaComCobertura(cacador.x, cacador.z, obstaculos);
                estado.noDestinoId = noCostas;
                definirDestino(NOS_MAPA_CIDADE[noCostas].x, NOS_MAPA_CIDADE[noCostas].z, eu, navGrid, true);
                estado.correndo = estado.estamina > 28;
                return;
            }

            if (dotCostas > 0.30 && distCacador <= 19.0) {
                // Caçador está vindo pelo lado do prédio: grava plano pós-Raio-X e já escorrega pela saída oposta!
                if (clonesDisponiveis && estado.cargasClones > 0 && distCacador >= 7.0 && distCacador <= 19.0) {
                    estado.planoPosRaioX = 'clones_emboscada';
                } else if (
                    estado.cargasInvisibilidade > 0 ||
                    estado.cargasAdrenalina > 0 ||
                    estado.cargasSupervelocidade > 0
                ) {
                    estado.planoPosRaioX = 'fuga_oposta';
                }
                estado.tempoEscondido = 0;
                estado.modo = 'fugir';
                estado.parado = false;
                const noOposto = escolherNoFugaComCobertura(cacador.x, cacador.z, obstaculos);
                estado.noDestinoId = noOposto;
                definirDestino(NOS_MAPA_CIDADE[noOposto].x, NOS_MAPA_CIDADE[noOposto].z, eu, navGrid, true);
                estado.correndo = distCacador <= 13.0 || estado.estamina > 35;
                return;
            }
        }

        // 2) PERIGO DIRETO (Sendo visto ou linha de visão aberta com o Caçador)
        if (perigoVisivel && cacador) {
            estado.tempoEscondido = 0;

            // 2a) Torre do Salve se vida caindo (desespero) e rota viável
            if (priorizaTorre) {
                estado.estrategiaFuga = null;
                estado.modo = 'torre';
                estado.parado = false;
                estado.correndo = estado.estamina > 5;
                definirDestino(torreSalvePos.x, torreSalvePos.z, eu, navGrid, true);
                if (!estado.poderAtivo && eu.vida < 50 + perfil.usoPoderAgressivo * 15) {
                    if (estado.cargasSupervelocidade > 0 && distCacador <= 14) ativarPoderBot('supervelocidade');
                    else if (estado.cargasAdrenalina > 0) ativarPoderBot('adrenalina');
                    else lancarFumaca(ctx.dispararFumaca, eu);
                }
                return;
            }

            // Defesa avulsa: fumaça é válida mesmo sem uma manobra e sem outro poder no arsenal.
            if (eu.sendoVisto && (distCacador <= 8 || eu.vida <= 50) && !estado.poderAtivo &&
                lancarFumaca(ctx.dispararFumaca, eu)) {
                estado.estrategiaFuga = null;
            } else if (!estado.poderAtivo) {
                const plano = estado.estrategiaFuga;
                estado.estrategiaFuga = null;
                if (eu.sendoVisto || distCacador <= 20) {
                    const escolha = escolherEstrategiaFugitivo({
                        dist: distCacador,
                        visto: eu.sendoVisto,
                        vida: eu.vida,
                        stress: em.stress,
                        estamina: estado.estamina,
                        desespero: desesperoVida,
                        perfil,
                        agora: estado.tempoRelogio,
                        plano,
                        ultimoPlano: estado.ultimaEstrategiaFuga,
                        cargas: {
                            adrenalina: estado.cargasAdrenalina,
                            invisibilidade: estado.cargasInvisibilidade,
                            clones: clonesDisponiveis ? estado.cargasClones : 0,
                            supervelocidade: estado.cargasSupervelocidade,
                        },
                    });
                    if (escolha && ativarPoderBot(escolha.poder) && escolha.proximo) {
                        estado.estrategiaFuga = escolha;
                        estado.ultimaEstrategiaFuga = { id: escolha.id, tempo: estado.tempoRelogio };
                    }
                }
            }

            // 2c) DIFERENÇA REAL ENTRE "SE ESCONDER" vs. "FUGIR":
            //     - Caçador LONGE (> 20m) e vida ainda controlada (> 48%): entra atrás do prédio mais próximo para SE ESCONDER!
            //     - Caçador PERTO (<= 20m) ou vida apertando: FUGIR cortando quarteirões via A*!
            const prefereEsconder =
                distCacador > 20.0 &&
                eu.vida > 48 &&
                (perfil.economiaEstamina >= 0.45 || !eu.sendoVisto);

            const proxCobertura = escolherNoFugaComCobertura(cacador.x, cacador.z, obstaculos);
            estado.noDestinoId = proxCobertura;
            const noDest = NOS_MAPA_CIDADE[proxCobertura];
            const deslocDest = Math.hypot(noDest.x - estado.destinoFinalX, noDest.z - estado.destinoFinalZ);
            definirDestino(noDest.x, noDest.z, eu, navGrid, deslocDest > 2.4 || estado.waypointIdx >= estado.caminho.length);

            estado.modo = prefereEsconder ? 'esconder_ativo' : 'fugir';
            estado.parado = false;
            const limiarEstaminaFuga = 16 + perfil.economiaEstamina * 16;
            estado.correndo =
                eu.sendoVisto ||
                (!prefereEsconder && distCacador < 16 + (1 - perfil.coragemRisco) * 6) ||
                (estado.estamina > limiarEstaminaFuga && em.stress > 0.35);
            return;
        }

        // 3) ESCONDIDO ATRÁS DE PRÉDIO COM PISTA RECENTE DO CAÇADOR POR PERTO
        //    Aqui decide se fica escondido recuperando fôlego e se ativa VISÃO RAIO-X para ler a movimentação!
        if (estado.ultimaPista && estado.ultimaPista.tempoRestante > 0 && bloqueadoPorPredio && !eu.sendoVisto) {
            const distPista = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
            if (distPista <= 24.0 && estado.tempoEscondido < (5.5 + perfil.economiaEstamina * 3.5)) {
                estado.tempoEscondido += 0.30;
                estado.modo = 'esconder_ativo';
                estado.parado = true;
                estado.correndo = false;
                em.stress = Math.max(0.12, em.stress - 0.05);

                // Se tem Visão Raio-X e está escondido sem ver o Caçador, ativa para decidir entre costas vs. lado oposto!
                if (!estado.poderAtivo && estado.cargasRaioX > 0 && estado.tempoEscondido >= 0.6) {
                    const chanceRaioX = (1 - perfil.coragemRisco) * 0.4 + 0.55 + em.stress * 0.25;
                    if (chanceRaioX > 0.72) {
                        ativarPoderBot('raio_x');
                    }
                }
                return;
            }
        }

        // Sem perigo imediato: relaxa stress, zera tempo escondido e circula ativamente pela cidade
        estado.tempoEscondido = 0;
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
            if (estado.papel === 'cacador' && ctx.navGrid) verificarAvancoCacador(eu, ctx.navGrid);
            if (ctx.navGrid && !estado.parado && estado.caminho.length === 0) {
                registrarTravamento(eu.x, eu.z, eu, ctx.navGrid);
            }
        }

        const navGrid = ctx.navGrid;
        while (estado.waypointIdx < estado.caminho.length - 1) {
            const atual = estado.caminho[estado.waypointIdx];
            const proximo = estado.caminho[estado.waypointIdx + 1];
            if (Math.hypot(atual.x - eu.x, atual.z - eu.z) >= 1.35) break;
            if (navGrid && (!navGrid.linhaLivreNoGrid(eu.x, eu.z, proximo.x, proximo.z) ||
                !navGrid.linhaEvitaZonas(eu.x, eu.z, proximo.x, proximo.z, estado.zonasTravadas) &&
                Math.hypot(atual.x - eu.x, atual.z - eu.z) > 0.10)) break;
            estado.waypointIdx++;
        }

        const wp = estado.caminho[estado.waypointIdx];
        const dx = wp ? wp.x - eu.x : 0;
        const dz = wp ? wp.z - eu.z : 0;
        const dist = Math.hypot(dx, dz);
        let margemParada = estado.modo === 'perseguir' || estado.fugaTrava ? 0.22 : 0.65;
        if (estado.waypointIdx < estado.caminho.length - 1) margemParada = 0.05;
        const movendo = !estado.parado && dist > margemParada;

        atualizarRecursos(dt, movendo);

        // Regra de Fonte Única: bots NUNCA usam velocidade fixa própria — obedecem sempre a velocidade padrão do jogo!
        const vCfg = ctx.velocidadesPadrao || {
            walkSpeed: 2.6,
            runSpeed: 5.0,
            exhaustedSpeed: 1.69,
            fatorCansaco: 0.80,
            adrenalinaMult: 1.4,
            supervelocidadeMult: 1.18,
        };
        let velAlvo = movendo ? (estado.correndo ? vCfg.runSpeed : vCfg.walkSpeed) : 0;
        if (movendo && estado.correndo && estado.estamina <= 30 && estado.estamina > 0) {
            velAlvo *= vCfg.fatorCansaco;
        } else if (movendo && estado.estamina <= 0) {
            velAlvo = vCfg.exhaustedSpeed;
        }
        if (estado.poderAtivo === 'adrenalina') {
            velAlvo *= vCfg.adrenalinaMult;
        } else if (estado.poderAtivo === 'supervelocidade') {
            velAlvo *= vCfg.supervelocidadeMult;
        }

        // Inércia humana de aceleração e curva (igual à locomocaoAvancada do jogador: sem arrancada instantânea robótica!)
        const headingAlvo = movendo ? Math.atan2(dx, dz) : (estado.reacaoFumaca?.rumoVigia ?? eu.heading);
        if (movendo) {
            let diffCurva = Math.abs(((headingAlvo - (eu.heading || 0) + Math.PI) % (Math.PI * 2)) - Math.PI);
            if (diffCurva > Math.PI) diffCurva = Math.PI * 2 - diffCurva;
            const fatorCurva = Math.max(0.76, 1 - (diffCurva / Math.PI) * 0.32);
            velAlvo *= fatorCurva;
        }
        const velPrev = typeof estado.velAtual === 'number' ? estado.velAtual : 0;
        const taxaAcel = velAlvo > velPrev ? 5.2 : 9.0;
        estado.velAtual = velPrev + (velAlvo - velPrev) * Math.min(1, dt * taxaAcel);
        const velBase = estado.velAtual;

        const ativouClones = estado.ativouClonesNesteTick;
        estado.ativouClonesNesteTick = false;

        return {
            vx: movendo ? (dx / dist) * velBase : 0,
            vz: movendo ? (dz / dist) * velBase : 0,
            velocidade: movendo ? velBase : 0,
            correndo: movendo && estado.correndo,
            headingAlvo,
            invisivel: estado.poderAtivo === 'invisibilidade',
            raioXAtivo: estado.poderAtivo === 'raio_x',
            supervelocidadeAtiva: estado.poderAtivo === 'supervelocidade',
            ativouClonesNesteTick: ativouClones,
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
        registrarTravamento,
        notificarChegadaPortalVermelho,
    };
}
