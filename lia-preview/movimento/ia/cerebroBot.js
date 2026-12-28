/**
 * Cérebro Humanizado dos Bots — HIDEFALL (Bloco 2B).
 *
 * Arquitetura AAA/Indie leve para celular (pensa a ~3 Hz, movimento suave a 60 FPS):
 * 1) Mapa Mental de 25 cruzamentos reais da Cidade (Heatmap de visitação — nunca gira em círculos).
 * 2) Fair Play (Zero Trapaça): o bot NÃO lê posição através de paredes; só percebe dentro do cone
 *    de visão frontal (110°), até 44m (2 quadras) ou 22m (1 quadra) com Visão Raio-X ligada.
 * 3) Tempo de Reação Humano (0.25s–0.38s) + Memória de Última Posição Conhecida (Last Known Position).
 * 4) Utility AI (Custo × Benefício): avalia andar vs. correr, os 3 níveis de estamina (6s fixos),
 *    uso econômico dos poderes (Adrenalina, Raio-X, Invisibilidade) e risco até a Torre do Salve.
 * 5) Vetor Emocional (stress, impatience, confidence/ranking) + 3 Personalidades únicas
 *    (Ousado, Estrategista, Cauteloso).
 */

import { avaliarVisaoCacador, segmentoBloqueadoPorPredio } from '../fisica/partidaMotor.js';

// Grade real de cruzamentos de ruas da Fase Cidade (sem prédios entre nós adjacentes!)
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

    // Mapa Mental: calor de cada cruzamento (1.0 = nunca visitado / quente; 0.0 = acabou de passar)
    const mapaCalor = new Float32Array(NOS_MAPA_CIDADE.length);
    mapaCalor.fill(1.0);

    const noInicial = encontrarNoMaisProximo(spawnX, spawnZ);
    mapaCalor[noInicial] = 0.0;

    const estado = {
        id,
        nome,
        papel,
        personalidade: perfil.nome,
        // Navegação na grade real de ruas
        noAtualId: noInicial,
        noAnteriorId: -1,
        noDestinoId: noInicial,
        alvoX: NOS_MAPA_CIDADE[noInicial].x,
        alvoZ: NOS_MAPA_CIDADE[noInicial].z,
        // Decisão atual de locomoção
        modo: 'patrulha', // 'patrulha' | 'perseguir' | 'investigar' | 'fugir' | 'esconder' | 'torre' | 'descansar'
        correndo: false,
        parado: false,
        // Recursos próprios do bot (mesmas regras de 6s e 3 níveis do jogador!)
        aguaGotas: 3,
        estamina: 100,
        tempoCorridaLivre: 0,
        tempoParado: 0,
        // Poderes próprios do bot (10s de duração, 3 cargas cada)
        cargasAdrenalina: 3,
        cargasRaioX: 3,
        cargasInvisibilidade: 3,
        poderAtivo: null, // 'adrenalina' | 'raio_x' | 'invisibilidade' | null
        tempoPoderRestante: 0,
        // Vetor Emocional (0.0 a 1.0)
        emocao: {
            stress: 0.12,
            impatience: 0.10,
            confidence: Math.max(0, Math.min(1, confiancaInicial)),
        },
        // Memória de percepção justa (Fair Play) + tempo de reação humano
        tempoSemVerAlguem: 0,
        reacaoPendente: 0,
        alvoPendenteId: null,
        alvoAvistadoId: null,
        ultimaPista: null, // { x, z, heading, tempoRestante }
        acumPensamento: Math.random() * 0.25, // escalona pensamento entre bots
    };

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
        // Poder ativo (10s)
        if (estado.poderAtivo) {
            estado.tempoPoderRestante -= dt;
            if (estado.tempoPoderRestante <= 0) {
                estado.poderAtivo = null;
                estado.tempoPoderRestante = 0;
            }
        }

        // Regra oficial dos 6s fixos + 3 níveis de descanso andando
        const nivel3Exausto = estado.estamina <= 15;
        if (estado.correndo && movendo) {
            estado.tempoParado = 0;
            estado.tempoCorridaLivre += dt;
            if (estado.tempoCorridaLivre > 6.0) {
                if (estado.aguaGotas > 0) {
                    const antes = estado.aguaGotas;
                    estado.aguaGotas = Math.max(0, estado.aguaGotas - dt / 3.5);
                    // Ao zerar a água, reinicia os 6s fixos antes de começar a gastar a estamina
                    if (antes > 0 && estado.aguaGotas === 0) {
                        estado.tempoCorridaLivre = 0;
                    }
                } else {
                    estado.estamina = Math.max(0, estado.estamina - (100 / 6.0) * dt);
                }
            }
        } else {
            estado.tempoCorridaLivre = Math.max(0, estado.tempoCorridaLivre - dt * 1.5);
            if (!movendo) {
                estado.tempoParado += dt;
                const delay = nivel3Exausto ? 3.0 : 1.2;
                if (estado.tempoParado >= delay) {
                    estado.estamina = Math.min(100, estado.estamina + (nivel3Exausto ? 15 : 26) * dt);
                }
            } else {
                // Andando: Níveis 1 e 2 descansam andando; Nível 3 drena leve e não recupera!
                estado.tempoParado = 0;
                if (nivel3Exausto) {
                    estado.estamina = Math.max(0, estado.estamina - 4.5 * dt);
                } else {
                    estado.estamina = Math.min(100, estado.estamina + 16 * dt);
                }
            }
        }
    }

    function atualizarMapaMental(dt, posX, posZ) {
        // Esquinas não visitadas voltam a aquecer lentamente (~45s para ficar 100% quente de novo)
        for (let i = 0; i < mapaCalor.length; i++) {
            if (mapaCalor[i] < 1.0) {
                mapaCalor[i] = Math.min(1.0, mapaCalor[i] + dt * 0.022);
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

    function escolherProximoNoMapaMental(evitarNoId = -1) {
        const vizinhos = obterVizinhosNo(estado.noAtualId);
        let melhorNo = vizinhos[0] ?? estado.noAtualId;
        let melhorNota = -Infinity;

        for (let i = 0; i < vizinhos.length; i++) {
            const vId = vizinhos[i];
            const calorLocal = mapaCalor[vId];
            // Olha 1 passo adiante (média de calor da região) para escolher qual área da cidade varrer!
            const subViz = obterVizinhosNo(vId);
            let calorArea = 0;
            for (let k = 0; k < subViz.length; k++) calorArea += mapaCalor[subViz[k]];
            calorArea /= Math.max(1, subViz.length);

            let nota = calorLocal * 60 + calorArea * 35 + Math.random() * 12;
            if (vId === evitarNoId) nota -= 28;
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
            // Verifica se esse cruzamento coloca um prédio real entre o Fugitivo e o Caçador!
            const protegido = segmentoBloqueadoPorPredio(ameacaX, ameacaZ, no.x, no.z, obstaculos);
            const nota = distAmeaca * 1.4 + (protegido ? 42 : 0) + mapaCalor[vId] * 14 + Math.random() * 8;
            if (nota > melhorNota) {
                melhorNota = nota;
                melhorNo = vId;
            }
        }
        return melhorNo;
    }

    function pensar(ctx) {
        const { eu, participantes, obstaculos, torreSalvePos } = ctx;
        const em = estado.emocao;

        if (estado.papel === 'cacador') {
            // 1. Percepção justa (Zero Trapaça): só enxerga fugitivos no cone frontal + distância/Raio-X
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
                // Tempo de reação humano antes de travar no alvo REALMENTE avistado
                if (estado.alvoAvistadoId !== alvoMaisPerto.id) {
                    if (estado.alvoPendenteId !== alvoMaisPerto.id || estado.reacaoPendente <= 0) {
                        estado.alvoPendenteId = alvoMaisPerto.id;
                        estado.reacaoPendente = perfil.reacaoSegundos;
                    }
                    return;
                }
                estado.tempoSemVerAlguem = 0;
                em.impatience = Math.max(0, em.impatience - 0.25);
                em.stress = Math.min(1, em.stress + (menorDist < 12 ? 0.22 : 0.08));
                em.confidence = Math.min(1, em.confidence + 0.03);
                estado.ultimaPista = {
                    x: alvoMaisPerto.x,
                    z: alvoMaisPerto.z,
                    heading: alvoMaisPerto.heading || 0,
                    tempoRestante: 11.0,
                };

                // Utility AI: vale a pena correr e/ou gastar Adrenalina agora?
                const ganhoProximidade = Math.max(0, 1 - menorDist / 32);
                const custoEstamina = estado.estamina < 25 ? 0.45 * perfil.economiaEstamina : 0.08;
                const impulsoConfianca = (1 - em.confidence) * 14; // atrás no ranking/confiança baixa -> mais agressivo
                const notaCorrer =
                    ganhoProximidade * 75 +
                    em.stress * 25 +
                    perfil.coragemRisco * 18 +
                    impulsoConfianca -
                    custoEstamina * 45;

                estado.modo = 'perseguir';
                estado.parado = false;
                estado.correndo = notaCorrer > 34 && estado.estamina > 8;
                estado.alvoX = alvoMaisPerto.x;
                estado.alvoZ = alvoMaisPerto.z;

                // Usa Adrenalina quando está perto de fechar captura e tem carga
                if (menorDist < 18 && menorDist > 3.2 && !estado.poderAtivo) {
                    const notaAdrenalina =
                        ganhoProximidade * 65 +
                        em.stress * 35 +
                        perfil.usoPoderAgressivo * 20 +
                        (1 - em.confidence) * 10;
                    if (notaAdrenalina > 72) ativarPoderBot('adrenalina');
                }
                return;
            }

            // Perdeu visão do alvo
            estado.alvoAvistadoId = null;
            estado.alvoPendenteId = null;
            estado.tempoSemVerAlguem += 0.32;
            em.stress = Math.max(0.08, em.stress - 0.06);
            if (estado.tempoSemVerAlguem > 18) {
                em.impatience = Math.min(1, em.impatience + 0.045);
                em.confidence = Math.max(0.15, em.confidence - 0.015);
            }

            // Se acabou de perder alguém atrás de um prédio próximo, avalia usar Visão Raio-X (22m)
            if (estado.ultimaPista && estado.ultimaPista.tempoRestante > 0) {
                const distPista = Math.hypot(estado.ultimaPista.x - eu.x, estado.ultimaPista.z - eu.z);
                if (distPista < 20 && !estado.poderAtivo && estado.cargasRaioX > 0) {
                    const notaRaioX = 48 + em.impatience * 35 + perfil.usoPoderAgressivo * 22 + (1 - em.confidence) * 8;
                    if (notaRaioX > 76) ativarPoderBot('raio_x');
                }
                if (distPista > 2.4) {
                    estado.modo = 'investigar';
                    estado.parado = false;
                    estado.correndo = (em.impatience > 0.45 || distPista < 14) && estado.estamina > 25;
                    estado.alvoX = estado.ultimaPista.x;
                    estado.alvoZ = estado.ultimaPista.z;
                    return;
                }
                estado.ultimaPista = null;
            }

            // Patrulha inteligente usando o Mapa Mental (evitando voltar imediatamente para noAnteriorId)
            estado.modo = 'patrulha';
            estado.parado = estado.estamina <= 14;
            const distDest = Math.hypot(estado.alvoX - eu.x, estado.alvoZ - eu.z);
            if (distDest < 2.6 || estado.noDestinoId === estado.noAtualId) {
                const proxNo = escolherProximoNoMapaMental(estado.noAnteriorId);
                estado.noDestinoId = proxNo;
                estado.alvoX = NOS_MAPA_CIDADE[proxNo].x;
                estado.alvoZ = NOS_MAPA_CIDADE[proxNo].z;
            }
            // Só corre na patrulha se estiver impaciente e com boa estamina/água
            estado.correndo = !estado.parado && em.impatience > 0.55 && (estado.aguaGotas > 0.5 || estado.estamina > 55);
            return;
        }

        // ==================== CÉREBRO DO FUGITIVO ====================
        const cacador = participantes.find(p => p.papel === 'cacador');
        let perigoDetectado = false;
        let distCacador = Infinity;

        if (cacador) {
            distCacador = Math.hypot(cacador.x - eu.x, cacador.z - eu.z);
            // Fugitivo percebe o Caçador de forma justa: sendo visto, linha de visão livre (<=38m) ou passos próximos (<=11m)
            const bloqueado = segmentoBloqueadoPorPredio(eu.x, eu.z, cacador.x, cacador.z, obstaculos);
            if (eu.sendoVisto || (!bloqueado && distCacador <= 38) || distCacador <= 11) {
                perigoDetectado = true;
                estado.ultimaPista = { x: cacador.x, z: cacador.z, tempoRestante: 9.0 };
            }
        }

        if (perigoDetectado && cacador) {
            em.stress = Math.min(1, em.stress + (eu.sendoVisto ? 0.28 : 0.14));
            if (eu.sendoVisto) em.confidence = Math.max(0.15, em.confidence - 0.03);

            // 1) Se vida baixa e Torre do Salve está próxima, avalia risco × recompensa segundo personalidade + confiança!
            const limiarVidaTorre = 48 + perfil.coragemRisco * 22; // Ousado arrisca mais cedo; Cauteloso só em emergência
            if (eu.vida < limiarVidaTorre && torreSalvePos) {
                const distTorre = Math.hypot(torreSalvePos.x - eu.x, torreSalvePos.z - eu.z);
                if (distTorre < 28 && distTorre < distCacador + 8) {
                    estado.modo = 'torre';
                    estado.parado = false;
                    estado.correndo = estado.estamina > 5;
                    estado.alvoX = torreSalvePos.x;
                    estado.alvoZ = torreSalvePos.z;
                    if (!estado.poderAtivo && eu.vida < 45 + perfil.usoPoderAgressivo * 15) {
                        ativarPoderBot('adrenalina');
                    }
                    return;
                }
            }

            // 2) Se está sendo visto em rua aberta, avalia Invisibilidade ou Adrenalina segundo personalidade e confiança
            if (eu.sendoVisto && !estado.poderAtivo) {
                const cautelaLider = em.confidence * 14; // líder confiante protege o status Invicto
                const notaInvis =
                    44 +
                    em.stress * 35 +
                    (100 - eu.vida) * 0.42 +
                    perfil.usoPoderAgressivo * 18 +
                    cautelaLider;
                if (notaInvis > 78 && estado.cargasInvisibilidade > 0) {
                    ativarPoderBot('invisibilidade');
                } else if (distCacador < 14 + perfil.coragemRisco * 6 && estado.cargasAdrenalina > 0) {
                    ativarPoderBot('adrenalina');
                }
            }

            // 3) Escolhe esquina com cobertura de prédio atrás para quebrar a linha de visão por 3s!
            estado.modo = 'fugir';
            estado.parado = false;
            const proxFuga = escolherNoFugaComCobertura(cacador.x, cacador.z, obstaculos);
            estado.noDestinoId = proxFuga;
            estado.alvoX = NOS_MAPA_CIDADE[proxFuga].x;
            estado.alvoZ = NOS_MAPA_CIDADE[proxFuga].z;
            // Respeita regra de estamina + economia da personalidade (Cauteloso poupa mais; Ousado dispara mais fácil)
            const limiarEstaminaFuga = 16 + perfil.economiaEstamina * 16;
            estado.correndo =
                eu.sendoVisto ||
                distCacador < 14 + (1 - perfil.coragemRisco) * 6 ||
                (estado.estamina > limiarEstaminaFuga && em.stress > 0.32);
            return;
        }

        // Sem perigo imediato: relaxa stress, recupera confiança e estamina
        em.stress = Math.max(0.06, em.stress - 0.12);
        em.confidence = Math.min(1, em.confidence + 0.015);

        // Nível 3 exausto (<= 15%): precisa parar atrás de cobertura para recarregar!
        if (estado.estamina <= 15) {
            estado.modo = 'descansar';
            estado.parado = true;
            estado.correndo = false;
            return;
        }

        estado.modo = 'esconder';
        estado.parado = false;
        // Nos níveis 1 e 2, anda tranquilo para descansar andando!
        estado.correndo = false;

        const distDest = Math.hypot(estado.alvoX - eu.x, estado.alvoZ - eu.z);
        if (distDest < 2.6 || estado.noDestinoId === estado.noAtualId) {
            const refX = estado.ultimaPista ? estado.ultimaPista.x : 0;
            const refZ = estado.ultimaPista ? estado.ultimaPista.z : 0;
            const proxSeguro = escolherNoFugaComCobertura(refX, refZ, obstaculos);
            estado.noDestinoId = proxSeguro;
            estado.alvoX = NOS_MAPA_CIDADE[proxSeguro].x;
            estado.alvoZ = NOS_MAPA_CIDADE[proxSeguro].z;
        }
    }

    /**
     * Atualização por frame (movimento suave a 60 FPS; cérebro pensa a cada 0.32s).
     */
    function atualizar(dt, ctx) {
        const { eu } = ctx;
        atualizarMapaMental(dt, eu.x, eu.z);

        if (estado.ultimaPista) {
            estado.ultimaPista.tempoRestante -= dt;
            if (estado.ultimaPista.tempoRestante <= 0) estado.ultimaPista = null;
        }

        if (estado.reacaoPendente > 0) {
            estado.reacaoPendente -= dt;
            if (estado.reacaoPendente <= 0 && estado.alvoPendenteId) {
                // Confirma exatamente o alvo que entrou no cone de visão após o delay humano
                estado.alvoAvistadoId = estado.alvoPendenteId;
                estado.alvoPendenteId = null;
            }
        }

        estado.acumPensamento += dt;
        if (estado.acumPensamento >= 0.32) {
            estado.acumPensamento = 0;
            pensar(ctx);
        }

        const dx = estado.alvoX - eu.x;
        const dz = estado.alvoZ - eu.z;
        const dist = Math.hypot(dx, dz);
        const movendo = !estado.parado && dist > 0.65;

        atualizarRecursos(dt, movendo);

        // Velocidade física respeitando 3 níveis de estamina + poder Adrenalina (+40%)
        let velBase = estado.correndo ? 4.35 : 2.25;
        if (estado.correndo && estado.estamina <= 30 && estado.estamina > 0) {
            velBase *= 0.80; // Nível 2 cansado desacelera
        } else if (estado.estamina <= 0) {
            velBase = 1.65; // Exausto anda pesado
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
    };
}
