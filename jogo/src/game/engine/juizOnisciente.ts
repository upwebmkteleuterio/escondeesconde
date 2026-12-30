/**
 * MOTOR DO JUIZ ONISCIENTE (AI Director) — HIDEFALL.
 *
 * O "ser que observa e manipula" o ritmo da partida lendo as leis configuráveis de `regrasJuiz.ts`:
 * 1. Monitora estagnação por raio (6.5m) de cada fugitivo a 1 Hz (sem punir quem se esgueira em movimento!).
 * 2. Decide com prioridade escalável (4 a 10+ jogadores) quando abrir o Portal Vermelho do Caçador:
 *    - Exige >= 40s estagnado + cooldown global de 90s + imunidade de 45s por alvo.
 *    - Calcula ponto de saída na parede oposta do prédio (12–18m) sem linha de visão direta.
 * 3. Rastreia Medalhas de Mérito por jogador:
 *    - Furtividade Ativa (movimento contínuo sem ser visto)
 *    - Fuga com Restauração / Fuga no Limite (foi visto, vida caiu < 75% ou < 30%, e REGENEROU sem morrer!)
 *    - Rastreador (3 capturas) e Predador Alfa (6 capturas) para o Caçador.
 */

import { REGRAS_JUIZ_PADRAO, type RegrasJuizOnisciente } from '@/game/engine/regrasJuiz';

export type MedalhaId =
    | 'furtividade_ativa'
    | 'fuga_restauracao'
    | 'fuga_no_limite'
    | 'coletor_ousado'
    | 'visao_de_aguia'
    | 'golpe_de_poder'
    | 'emboscada_dimensional'
    | 'sexto_sentido';

export interface ParticipanteSnapshotJuiz {
    id: string;
    nome: string;
    papel: 'cacador' | 'fugitivo';
    ehLocal?: boolean;
    x: number;
    z: number;
    vida: number;
    capturado: boolean;
    sendoVisto: boolean;
    regenerando: boolean;
    capturasFeitas: number;
    capturasSofridas: number;
    secondsSpotted: number;
}

export interface EventoPortalVermelho {
    alvoId: string;
    alvoNome: string;
    origemPortal: { x: number; z: number };
    destinoCacador: { x: number; z: number };
    duracaoSeg: number;
}

export interface EventoMedalhaJuiz {
    participanteId: string;
    ehLocal: boolean;
    medalhaId: MedalhaId;
    titulo: string;
    subtitulo: string;
    quantidade: number;
    peso: number;
}

export interface EstadoJuizParticipante {
    ancoraX: number;
    ancoraZ: number;
    ultimoX: number;
    ultimoZ: number;
    tempoEstagnadoSeg: number;
    tempoMovendoSemSerVistoSeg: number;
    imunidadePortalRestanteSeg: number;
    // Rastreio de Fuga com Restauração (só valida se regenerou SEM morrer!)
    emPerseguicaoAtiva: boolean;
    menorVidaNaPerseguicao: number;
    aguardandoFimRegeneracao: boolean;
    // Medalhas conquistadas na rodada
    medalhas: Record<MedalhaId, number>;
    totalMedalhasMerito: number;
    /** Pontuação ponderada pelo peso de cada medalha (ex.: Fuga no Limite = 3 pts > Furtividade Ativa = 1 pt). */
    pontosMerito: number;
}

export interface EventoChuvaPoderes {
    duracaoSeg: number;
    motivo: 'energia_baixa' | 'seca_global';
    numeroNoDia: number;
}

export interface OpcoesJuizOnisciente {
    regras?: Partial<RegrasJuizOnisciente>;
    encontrarPontoNaRua: (x: number, z: number) => { x: number; y: number; z: number };
    temLinhaDeVisaoLivre?: (ax: number, az: number, bx: number, bz: number) => boolean;
    onAbrirPortalVermelho?: (ev: EventoPortalVermelho) => void;
    onFecharPortalVermelho?: () => void;
    onMedalhaConquistada?: (ev: EventoMedalhaJuiz) => void;
    onIniciarChuvaPoderes?: (ev: EventoChuvaPoderes) => void;
    onEncerrarChuvaPoderes?: () => void;
}

const TITULOS_MEDALHA: Record<MedalhaId, { titulo: string; subtitulo: string }> = {
    furtividade_ativa: {
        titulo: 'FURTIVIDADE ATIVA',
        subtitulo: 'Esgueirou-se sem ser visto',
    },
    fuga_restauracao: {
        titulo: 'FUGA LIMPA',
        subtitulo: 'Escapou e restaurou a energia',
    },
    fuga_no_limite: {
        titulo: 'FUGA NO LIMITE',
        subtitulo: 'Sobreviveu por um fio e regenerou',
    },
    coletor_ousado: {
        titulo: 'COLETOR OUSADO',
        subtitulo: 'Coletou perto do Caçador sem ser visto',
    },
    visao_de_aguia: {
        titulo: 'VISÃO DE ÁGUIA',
        subtitulo: 'Avistou um fugitivo a longa distância',
    },
    golpe_de_poder: {
        titulo: 'GOLPE DE PODER',
        subtitulo: 'Capturou um fugitivo com poder ativo',
    },
    emboscada_dimensional: {
        titulo: 'EMBOSCADA DIMENSIONAL',
        subtitulo: 'Capturou logo após sair do Portal Vermelho',
    },
    sexto_sentido: {
        titulo: 'SEXTO SENTIDO',
        subtitulo: 'Capturou alvo invisível ou entre clones',
    },
};

export function criarJuizOnisciente(opcoes: OpcoesJuizOnisciente) {
    const regras: RegrasJuizOnisciente = {
        ...REGRAS_JUIZ_PADRAO,
        ...opcoes.regras,
        portalVermelho: {
            ...REGRAS_JUIZ_PADRAO.portalVermelho,
            ...(opcoes.regras?.portalVermelho || {}),
        },
        lider: {
            ...REGRAS_JUIZ_PADRAO.lider,
            ...(opcoes.regras?.lider || {}),
        },
        medalhas: {
            ...REGRAS_JUIZ_PADRAO.medalhas,
            ...(opcoes.regras?.medalhas || {}),
        },
        energiaEChuva: {
            ...REGRAS_JUIZ_PADRAO.energiaEChuva,
            ...(opcoes.regras?.energiaEChuva || {}),
        },
        rankingVivo: {
            ...REGRAS_JUIZ_PADRAO.rankingVivo,
            ...(opcoes.regras?.rankingVivo || {}),
        },
    };

    const mapaEstados = new Map<string, EstadoJuizParticipante>();
    const cooldownVisaoAguia = new Map<string, number>();
    let acumTick = 0;
    let periodoAtual: 'dia' | 'noite' = 'dia';
    let cooldownGlobalPortal = 25; // pequeno respiro inicial no começo da partida
    let tempoCacadorSemAvistar = 0;
    let tempoSemCapturaGlobal = 0;
    let energiaSala = regras.energiaEChuva.energiaInicial;
    let chuvasDisparadasNoDia = 0;
    let cooldownChuva = 35; // respiro inicial antes de qualquer Chuva de Poderes
    let chuvaTempoRestante = 0;
    let janelaEmboscadaRestanteSeg = 0;
    let portalAtivo: (EventoPortalVermelho & { tempoRestante: number }) | null = null;

    function obterOuCriarEstado(p: ParticipanteSnapshotJuiz): EstadoJuizParticipante {
        let st = mapaEstados.get(p.id);
        if (!st) {
            st = {
                ancoraX: p.x,
                ancoraZ: p.z,
                ultimoX: p.x,
                ultimoZ: p.z,
                tempoEstagnadoSeg: 0,
                tempoMovendoSemSerVistoSeg: 0,
                imunidadePortalRestanteSeg: 0,
                emPerseguicaoAtiva: false,
                menorVidaNaPerseguicao: 100,
                aguardandoFimRegeneracao: false,
                medalhas: {
                    furtividade_ativa: 0,
                    fuga_restauracao: 0,
                    fuga_no_limite: 0,
                    coletor_ousado: 0,
                    visao_de_aguia: 0,
                    golpe_de_poder: 0,
                    emboscada_dimensional: 0,
                    sexto_sentido: 0,
                },
                totalMedalhasMerito: 0,
                pontosMerito: 0,
            };
            mapaEstados.set(p.id, st);
        }
        return st;
    }

    function concederMedalha(p: ParticipanteSnapshotJuiz, st: EstadoJuizParticipante, id: MedalhaId) {
        const peso = regras.medalhas.pesos[id] ?? 1;
        st.medalhas[id] = (st.medalhas[id] || 0) + 1;
        st.totalMedalhasMerito += 1;
        st.pontosMerito += peso;
        const meta = TITULOS_MEDALHA[id];
        opcoes.onMedalhaConquistada?.({
            participanteId: p.id,
            ehLocal: Boolean(p.ehLocal),
            medalhaId: id,
            titulo: meta.titulo,
            subtitulo: meta.subtitulo,
            quantidade: st.medalhas[id],
            peso,
        });
    }

    function escolherDestinoParedeOposta(alvo: ParticipanteSnapshotJuiz): { x: number; z: number } {
        const { distSaidaMinMetros, distSaidaMaxMetros, exigirSemVisaoDireta } = regras.portalVermelho;
        let melhor = opcoes.encontrarPontoNaRua(alvo.x + distSaidaMinMetros, alvo.z);
        for (let k = 0; k < 12; k++) {
            const ang = (k / 12) * Math.PI * 2 + Math.random() * 0.25;
            const raio = distSaidaMinMetros + Math.random() * (distSaidaMaxMetros - distSaidaMinMetros);
            const cand = opcoes.encontrarPontoNaRua(
                alvo.x + Math.cos(ang) * raio,
                alvo.z + Math.sin(ang) * raio
            );
            const distReal = Math.hypot(cand.x - alvo.x, cand.z - alvo.z);
            if (distReal < distSaidaMinMetros * 0.85 || distReal > distSaidaMaxMetros * 1.25) continue;
            const visivelDireto = opcoes.temLinhaDeVisaoLivre
                ? opcoes.temLinhaDeVisaoLivre(cand.x, cand.z, alvo.x, alvo.z)
                : false;
            if (!exigirSemVisaoDireta || !visivelDireto) {
                return { x: cand.x, z: cand.z };
            }
            melhor = cand;
        }
        return { x: melhor.x, z: melhor.z };
    }

    function atualizar(dt: number, participantes: ParticipanteSnapshotJuiz[]): void {
        if (dt <= 0 || participantes.length === 0) return;

        // Gerencia tempo de vida do Portal Vermelho ativo (15s padrão)
        if (portalAtivo) {
            portalAtivo.tempoRestante -= dt;
            if (portalAtivo.tempoRestante <= 0) {
                portalAtivo = null;
                opcoes.onFecharPortalVermelho?.();
            }
        }

        acumTick += dt;
        if (acumTick < 1.0) return;
        const passo = acumTick;
        acumTick = 0;

        if (cooldownGlobalPortal > 0) {
            cooldownGlobalPortal = Math.max(0, cooldownGlobalPortal - passo);
        }
        if (janelaEmboscadaRestanteSeg > 0) {
            janelaEmboscadaRestanteSeg = Math.max(0, janelaEmboscadaRestanteSeg - passo);
        }
        for (const [alvoId, cd] of cooldownVisaoAguia.entries()) {
            const novo = cd - passo;
            if (novo <= 0) cooldownVisaoAguia.delete(alvoId);
            else cooldownVisaoAguia.set(alvoId, novo);
        }

        const cacador = participantes.find(p => p.papel === 'cacador') || null;
        let algumVisto = false;

        for (let i = 0; i < participantes.length; i++) {
            const p = participantes[i];
            const st = obterOuCriarEstado(p);

            if (st.imunidadePortalRestanteSeg > 0) {
                st.imunidadePortalRestanteSeg = Math.max(0, st.imunidadePortalRestanteSeg - passo);
            }

            if (p.papel === 'cacador') {
                // Medalhas táticas do Caçador são disparadas por ações reais (Visão de Águia, Golpe de Poder, Emboscada Dimensional, Sexto Sentido)
                continue;
            }

            // === FUGITIVO ===
            if (p.capturado) {
                // Morreu durante perseguição -> zera estado de fuga (tempo visto conta negativamente, zero medalha!)
                st.emPerseguicaoAtiva = false;
                st.menorVidaNaPerseguicao = 100;
                st.aguardandoFimRegeneracao = false;
                st.tempoEstagnadoSeg = 0;
                st.tempoMovendoSemSerVistoSeg = 0;
                st.ancoraX = p.x;
                st.ancoraZ = p.z;
                st.ultimoX = p.x;
                st.ultimoZ = p.z;
                continue;
            }

            const distPasso = Math.hypot(p.x - st.ultimoX, p.z - st.ultimoZ);
            st.ultimoX = p.x;
            st.ultimoZ = p.z;

            if (p.sendoVisto) {
                algumVisto = true;
                // Visão de Águia (+1 pt): Caçador avistou um fugitivo a longa distância (>= 22m)
                if (cacador && !cooldownVisaoAguia.has(p.id)) {
                    const distAvist = Math.hypot(p.x - cacador.x, p.z - cacador.z);
                    if (distAvist >= regras.medalhas.visaoAguiaDistMinMetros) {
                        cooldownVisaoAguia.set(p.id, regras.medalhas.visaoAguiaCooldownPorAlvoSeg);
                        const stCac = obterOuCriarEstado(cacador);
                        concederMedalha(cacador, stCac, 'visao_de_aguia');
                    }
                }
                st.aguardandoFimRegeneracao = false;
                st.emPerseguicaoAtiva = true;
                st.menorVidaNaPerseguicao = Math.min(st.menorVidaNaPerseguicao, p.vida);
                st.tempoMovendoSemSerVistoSeg = 0;
                st.tempoEstagnadoSeg = 0;
                st.ancoraX = p.x;
                st.ancoraZ = p.z;
                continue;
            }

            // Captura dano de perseguição entre ticks SOMENTE se não estiver em regeneração já premiada!
            if (p.vida < 99 && !p.regenerando && !st.aguardandoFimRegeneracao) {
                st.emPerseguicaoAtiva = true;
                st.menorVidaNaPerseguicao = Math.min(st.menorVidaNaPerseguicao, p.vida);
            }

            // Validou FUGA LIMPA ou FUGA NO LIMITE: estritamente 1 única medalha por perseguição!
            if (st.emPerseguicaoAtiva && (p.regenerando || p.vida >= 99.5)) {
                const menorVida = st.menorVidaNaPerseguicao;
                st.emPerseguicaoAtiva = false;
                st.menorVidaNaPerseguicao = 100;
                st.aguardandoFimRegeneracao = p.vida < 99.5;
                if (menorVida <= regras.medalhas.fugaNoLimiteVidaAbaixoDe) {
                    concederMedalha(p, st, 'fuga_no_limite');
                    registrarEventoEnergia('fuga');
                } else if (menorVida <= regras.medalhas.fugaRestauracaoVidaAbaixoDe) {
                    concederMedalha(p, st, 'fuga_restauracao');
                    registrarEventoEnergia('fuga');
                }
            } else if (st.aguardandoFimRegeneracao && p.vida >= 99.5) {
                st.aguardandoFimRegeneracao = false;
            }

            // 1) Estagnação por raio (6.5m) para o Portal Vermelho do Caçador
            const distAncora = Math.hypot(p.x - st.ancoraX, p.z - st.ancoraZ);
            if (distAncora >= regras.portalVermelho.raioEstagnacaoMetros) {
                st.ancoraX = p.x;
                st.ancoraZ = p.z;
                st.tempoEstagnadoSeg = 0;
            } else {
                st.tempoEstagnadoSeg += passo;
            }

            // 2) Furtividade Ativa: acumula segundos REAIS em movimento (>= 0.8m/s) fora do camping sem ser visto!
            if (distPasso >= 0.8 && st.tempoEstagnadoSeg < 12) {
                st.tempoMovendoSemSerVistoSeg += passo;
                if (st.tempoMovendoSemSerVistoSeg >= regras.medalhas.furtividadeAtivaSeg) {
                    st.tempoMovendoSemSerVistoSeg = 0;
                    concederMedalha(p, st, 'furtividade_ativa');
                }
            }
        }

        if (algumVisto) tempoCacadorSemAvistar = 0;
        else tempoCacadorSemAvistar += passo;

        // === PORTAL VERMELHO DO CAÇADOR (Dia: 90s | Noite: 45s!) ===
        if (
            cacador &&
            !portalAtivo &&
            cooldownGlobalPortal <= 0 &&
            tempoCacadorSemAvistar >= regras.portalVermelho.cacadorMinSemAvistarSeg
        ) {
            const candidatos = participantes
                .filter(p => {
                    if (p.papel !== 'fugitivo' || p.capturado || p.sendoVisto) return false;
                    const st = mapaEstados.get(p.id);
                    if (!st) return false;
                    return (
                        st.tempoEstagnadoSeg >= regras.portalVermelho.tempoEstagnacaoSeg &&
                        st.imunidadePortalRestanteSeg <= 0
                    );
                })
                .sort((a, b) => {
                    const sa = mapaEstados.get(a.id)!;
                    const sb = mapaEstados.get(b.id)!;
                    // 1º: há mais tempo estagnado; 2º: menos capturas (pressiona quem está no topo parado!)
                    if (Math.abs(sb.tempoEstagnadoSeg - sa.tempoEstagnadoSeg) > 2) {
                        return sb.tempoEstagnadoSeg - sa.tempoEstagnadoSeg;
                    }
                    return a.capturasSofridas - b.capturasSofridas;
                });

            if (candidatos.length > 0) {
                const alvo = candidatos[0];
                const stAlvo = mapaEstados.get(alvo.id)!;
                stAlvo.imunidadePortalRestanteSeg = regras.portalVermelho.imunidadeAlvoSeg;
                stAlvo.tempoEstagnadoSeg = 0;
                cooldownGlobalPortal =
                    periodoAtual === 'noite'
                        ? regras.portalVermelho.cooldownGlobalNoiteSeg
                        : regras.portalVermelho.cooldownGlobalSeg;

                // Abre o Portal Vermelho próximo ao Caçador (4–6m à frente) e define saída na parede oposta do alvo!
                const origem = opcoes.encontrarPontoNaRua(cacador.x + 4.5, cacador.z + 4.5);
                const destino = escolherDestinoParedeOposta(alvo);

                const evento: EventoPortalVermelho = {
                    alvoId: alvo.id,
                    alvoNome: alvo.nome,
                    origemPortal: { x: origem.x, z: origem.z },
                    destinoCacador: destino,
                    duracaoSeg: regras.portalVermelho.duracaoPortalSeg,
                };
                portalAtivo = { ...evento, tempoRestante: regras.portalVermelho.duracaoPortalSeg };
                opcoes.onAbrirPortalVermelho?.(evento);
            }
        }

        // === BARRA DE ENERGIA INVISÍVEL DA SALA (0–100) + CHUVA DE PODERES (30s, MÁX 2× NO DIA) ===
        tempoSemCapturaGlobal += passo;
        energiaSala = Math.max(0, energiaSala - regras.energiaEChuva.decaimentoPorSeg * passo);

        if (chuvaTempoRestante > 0) {
            chuvaTempoRestante = Math.max(0, chuvaTempoRestante - passo);
            if (chuvaTempoRestante <= 0) {
                opcoes.onEncerrarChuvaPoderes?.();
            }
        } else if (cooldownChuva > 0) {
            cooldownChuva = Math.max(0, cooldownChuva - passo);
        }

        if (
            periodoAtual === 'dia' &&
            chuvaTempoRestante <= 0 &&
            cooldownChuva <= 0 &&
            chuvasDisparadasNoDia < regras.energiaEChuva.maxChuvasNoDia
        ) {
            const energiaBaixa = energiaSala < regras.energiaEChuva.limiarDisparoChuva;
            const secaGlobal =
                tempoSemCapturaGlobal >= regras.energiaEChuva.secaCapturaSeg &&
                tempoCacadorSemAvistar >= regras.energiaEChuva.secaVisaoCacadorSeg;

            if (energiaBaixa || secaGlobal) {
                chuvasDisparadasNoDia += 1;
                chuvaTempoRestante = regras.energiaEChuva.duracaoChuvaSeg;
                cooldownChuva = regras.energiaEChuva.cooldownEntreChuvasSeg;
                // Reequilibra a energia para evitar re-disparo imediato após a chuva
                energiaSala = Math.min(100, energiaSala + 42);
                opcoes.onIniciarChuvaPoderes?.({
                    duracaoSeg: regras.energiaEChuva.duracaoChuvaSeg,
                    motivo: energiaBaixa ? 'energia_baixa' : 'seca_global',
                    numeroNoDia: chuvasDisparadasNoDia,
                });
            }
        }
    }

    function registrarEventoEnergia(tipo: 'captura' | 'fuga' | 'poder' | 'coleta'): void {
        if (tipo === 'captura') {
            tempoSemCapturaGlobal = 0;
            energiaSala = Math.min(100, energiaSala + regras.energiaEChuva.ganhoCaptura);
        } else if (tipo === 'fuga') {
            energiaSala = Math.min(100, energiaSala + regras.energiaEChuva.ganhoFuga);
        } else if (tipo === 'poder') {
            energiaSala = Math.min(100, energiaSala + regras.energiaEChuva.ganhoUsoPoder);
        } else if (tipo === 'coleta') {
            energiaSala = Math.min(100, energiaSala + regras.energiaEChuva.ganhoColetaItem);
        }
    }

    function definirPeriodo(periodo: 'dia' | 'noite'): void {
        periodoAtual = periodo;
        if (periodo === 'noite') {
            // Na noite, já ajusta qualquer cooldown remanescente para no máximo 45s
            cooldownGlobalPortal = Math.min(
                cooldownGlobalPortal,
                regras.portalVermelho.cooldownGlobalNoiteSeg
            );
            if (chuvaTempoRestante > 0) {
                chuvaTempoRestante = 0;
                opcoes.onEncerrarChuvaPoderes?.();
            }
        }
    }

    function consumirPortalVermelho(): EventoPortalVermelho | null {
        if (!portalAtivo) return null;
        const ev: EventoPortalVermelho = {
            alvoId: portalAtivo.alvoId,
            alvoNome: portalAtivo.alvoNome,
            origemPortal: portalAtivo.origemPortal,
            destinoCacador: portalAtivo.destinoCacador,
            duracaoSeg: portalAtivo.duracaoSeg,
        };
        portalAtivo = null;
        // Abre a janela tática de 15s para o Caçador conquistar "Emboscada Dimensional" ao capturar!
        janelaEmboscadaRestanteSeg = regras.medalhas.emboscadaDimensionalJanelaSeg;
        opcoes.onFecharPortalVermelho?.();
        return ev;
    }

    function registrarCapturaCacador(
        participantes: ParticipanteSnapshotJuiz[],
        contexto: {
            cacadorComPoderAtivo?: boolean;
            vitimaInvisivel?: boolean;
            vitimaComClonesAtivos?: boolean;
        } = {}
    ): void {
        const cacador = participantes.find(p => p.papel === 'cacador');
        if (!cacador) return;
        const st = obterOuCriarEstado(cacador);

        // 1. Sexto Sentido (+4 pts): capturou fugitivo invisível ou o fugitivo real em meio aos clones dele
        if (contexto.vitimaInvisivel || contexto.vitimaComClonesAtivos) {
            concederMedalha(cacador, st, 'sexto_sentido');
        }
        // 2. Emboscada Dimensional (+2 pts): capturou dentro da janela de 15s após sair do Portal Vermelho
        if (janelaEmboscadaRestanteSeg > 0) {
            janelaEmboscadaRestanteSeg = 0;
            concederMedalha(cacador, st, 'emboscada_dimensional');
        }
        // 3. Golpe de Poder (+1 pt): capturou enquanto estava com algum poder ativo
        if (contexto.cacadorComPoderAtivo) {
            concederMedalha(cacador, st, 'golpe_de_poder');
        }
    }

    function obterResumoMedalhas(participanteId: string): EstadoJuizParticipante | null {
        return mapaEstados.get(participanteId) || null;
    }

    function obterRankingFugitivosOrdenado(participantes: ParticipanteSnapshotJuiz[]): ParticipanteSnapshotJuiz[] {
        return participantes
            .filter(p => p.papel === 'fugitivo')
            .sort((a, b) => {
                // 1º critério: menos capturas sofridas
                if (a.capturasSofridas !== b.capturasSofridas) {
                    return a.capturasSofridas - b.capturasSofridas;
                }
                // 2º critério: maior pontuação ponderada de mérito
                const pa = mapaEstados.get(a.id)?.pontosMerito || 0;
                const pb = mapaEstados.get(b.id)?.pontosMerito || 0;
                if (pa !== pb) return pb - pa;
                // 3º critério: menor tempo visto
                return a.secondsSpotted - b.secondsSpotted;
            });
    }

    function registrarColetaItem(
        participanteId: string,
        participantes: ParticipanteSnapshotJuiz[]
    ): void {
        registrarEventoEnergia('coleta');
        const coletor = participantes.find(p => p.id === participanteId);
        const cacador = participantes.find(p => p.papel === 'cacador');
        if (!coletor || !cacador) return;
        if (coletor.papel !== 'fugitivo' || coletor.capturado || coletor.sendoVisto) return;

        const dist = Math.hypot(coletor.x - cacador.x, coletor.z - cacador.z);
        if (dist <= regras.medalhas.coletorOusadoDistMaxMetros) {
            const st = obterOuCriarEstado(coletor);
            concederMedalha(coletor, st, 'coletor_ousado');
        }
    }

    return {
        regras,
        atualizar,
        registrarEventoEnergia,
        registrarColetaItem,
        registrarCapturaCacador,
        definirPeriodo,
        obterEnergiaSala: () => Math.round(energiaSala),
        consumirPortalVermelho,
        obterPortalAtivo: () => portalAtivo,
        obterResumoMedalhas,
        obterRankingFugitivosOrdenado,
    };
}
