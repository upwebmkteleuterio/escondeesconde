/**
 * Serviço de Partidas & Ranking da Sessão — HIDEFALL (Supabase-ready).
 *
 * Espelha exatamente as colunas de `matches` e `match_results` definidas em `/regras`:
 * - `end_reason`: 'time_up' | 'all_captured' | 'host_ended'
 * - `captures_count`, `seconds_spotted`, `survival_seconds`, `hunter_spotting_seconds`, `completion_status`
 * - Persiste por `serverId` e dia no localStorage (na integração final, troca cirúrgica para Supabase).
 */

import type { MedalhaId } from '@/game/engine/juizOnisciente';

export type EndReason = 'time_up' | 'all_captured' | 'host_ended';
export type CompletionStatus = 'completed' | 'disconnected';
export type PapelPartida = 'cacador' | 'fugitivo';

export interface ResultadoJogadorPartida {
    userId: string;
    displayName: string;
    role: PapelPartida;
    capturesCount: number;
    secondsSpotted: number;
    survivalSeconds: number;
    hunterSpottingSeconds: number;
    completionStatus: CompletionStatus;
    medals?: Partial<Record<MedalhaId, number>>;
    meritPoints?: number;
    isLocal?: boolean;
}

export interface RegistroPartida {
    matchId: string;
    serverId: string;
    sessionId?: string;
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
    endReason: EndReason;
    results: ResultadoJogadorPartida[];
}

export interface LinhaRankingFugitivo {
    posicao: number;
    empate: boolean;
    userId: string;
    displayName: string;
    capturesCount: number;
    secondsSpotted: number;
    survivalSeconds: number;
    completionStatus: CompletionStatus;
    sobreviveu: boolean;
    medals?: Partial<Record<MedalhaId, number>>;
    meritPoints: number;
    isLocal?: boolean;
}

export interface LinhaRankingCacador {
    posicao: number;
    empate: boolean;
    userId: string;
    displayName: string;
    capturesCount: number;
    hunterSpottingSeconds: number;
    partidasComoCacador: number;
    capturou: boolean;
    isLocal?: boolean;
}

const CHAVE_PARTIDAS = 'hidefall.matches.v1';
const CHAVE_SESSOES_ATIVAS = 'hidefall.active_sessions.v1';

function lerMapaSessoes(): Record<string, string> {
    try {
        const bruto = localStorage.getItem(CHAVE_SESSOES_ATIVAS);
        if (!bruto) return {};
        const parsed = JSON.parse(bruto);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function salvarMapaSessoes(mapa: Record<string, string>): void {
    try {
        localStorage.setItem(CHAVE_SESSOES_ATIVAS, JSON.stringify(mapa));
    } catch {
        // ignora
    }
}

function lerPartidas(): RegistroPartida[] {
    try {
        const bruto = localStorage.getItem(CHAVE_PARTIDAS);
        if (!bruto) return [];
        const dados = JSON.parse(bruto);
        return Array.isArray(dados) ? dados : [];
    } catch {
        return [];
    }
}

function salvarPartidas(lista: RegistroPartida[]): void {
    try {
        // Mantém as últimas 60 partidas para não lotar localStorage
        localStorage.setItem(CHAVE_PARTIDAS, JSON.stringify(lista.slice(-60)));
    } catch {
        // Ignora erro de quota
    }
}

/**
 * Ordenação oficial de Fugitivos (regras em /regras):
 * 1º Menos capturas sofridas (0 = Invicto)
 * 2º Menor tempo sendo visto (secondsSpotted)
 * 3º Maior tempo sobrevivido (survivalSeconds)
 * Empate real: jogadores empatados nos 3 critérios ocupam a mesma posição (ex.: 1º, 1º, próximo 3º).
 */
export function calcularRankingFugitivos(resultados: ResultadoJogadorPartida[]): LinhaRankingFugitivo[] {
    const fugitivos = resultados.filter(r => r.role === 'fugitivo');
    const ordenados = [...fugitivos].sort((a, b) => {
        if (a.capturesCount !== b.capturesCount) return a.capturesCount - b.capturesCount;
        const pa = a.meritPoints || 0;
        const pb = b.meritPoints || 0;
        if (pa !== pb) return pb - pa;
        if (Math.abs(a.secondsSpotted - b.secondsSpotted) > 0.05) return a.secondsSpotted - b.secondsSpotted;
        if (Math.abs(a.survivalSeconds - b.survivalSeconds) > 0.05) return b.survivalSeconds - a.survivalSeconds;
        return a.displayName.localeCompare(b.displayName);
    });

    const linhas: LinhaRankingFugitivo[] = [];
    for (let i = 0; i < ordenados.length; i++) {
        const atual = ordenados[i];
        const ant = i > 0 ? ordenados[i - 1] : null;
        const empatouComAnterior = Boolean(
            ant &&
            atual.capturesCount === ant.capturesCount &&
            (atual.meritPoints || 0) === (ant.meritPoints || 0) &&
            Math.abs(atual.secondsSpotted - ant.secondsSpotted) <= 0.05 &&
            Math.abs(atual.survivalSeconds - ant.survivalSeconds) <= 0.05
        );
        const posicao = empatouComAnterior ? linhas[i - 1].posicao : i + 1;
        if (empatouComAnterior) {
            linhas[i - 1].empate = true;
        }
        linhas.push({
            posicao,
            empate: empatouComAnterior,
            userId: atual.userId,
            displayName: atual.displayName,
            capturesCount: atual.capturesCount,
            secondsSpotted: atual.secondsSpotted,
            survivalSeconds: atual.survivalSeconds,
            completionStatus: atual.completionStatus,
            sobreviveu: atual.capturesCount === 0 && atual.completionStatus === 'completed',
            medals: atual.medals,
            meritPoints: atual.meritPoints || 0,
            isLocal: atual.isLocal,
        });
    }
    return linhas;
}

/**
 * Ordenação oficial de Caçadores (regras em /regras):
 * 1º Mais capturas realizadas
 * 2º Maior tempo mantendo fugitivos sob visualização (hunterSpottingSeconds)
 * Empate real: caçadores empatados ocupam a mesma posição.
 */
export function calcularRankingCacadores(
    partidasSessao: RegistroPartida[]
): LinhaRankingCacador[] {
    const mapa = new Map<
        string,
        {
            userId: string;
            displayName: string;
            capturesCount: number;
            hunterSpottingSeconds: number;
            partidasComoCacador: number;
            isLocal?: boolean;
        }
    >();

    for (const p of partidasSessao) {
        for (const r of p.results) {
            if (r.role !== 'cacador') continue;
            const prev = mapa.get(r.userId);
            if (prev) {
                prev.capturesCount += r.capturesCount;
                prev.hunterSpottingSeconds = Number((prev.hunterSpottingSeconds + r.hunterSpottingSeconds).toFixed(1));
                prev.partidasComoCacador += 1;
            } else {
                mapa.set(r.userId, {
                    userId: r.userId,
                    displayName: r.displayName,
                    capturesCount: r.capturesCount,
                    hunterSpottingSeconds: Number(r.hunterSpottingSeconds.toFixed(1)),
                    partidasComoCacador: 1,
                    isLocal: r.isLocal,
                });
            }
        }
    }

    const ordenados = Array.from(mapa.values()).sort((a, b) => {
        if (a.capturesCount !== b.capturesCount) return b.capturesCount - a.capturesCount;
        if (Math.abs(a.hunterSpottingSeconds - b.hunterSpottingSeconds) > 0.05) {
            return b.hunterSpottingSeconds - a.hunterSpottingSeconds;
        }
        return a.displayName.localeCompare(b.displayName);
    });

    const linhas: LinhaRankingCacador[] = [];
    for (let i = 0; i < ordenados.length; i++) {
        const atual = ordenados[i];
        const ant = i > 0 ? ordenados[i - 1] : null;
        const empatouComAnterior = Boolean(
            ant &&
            atual.capturesCount === ant.capturesCount &&
            Math.abs(atual.hunterSpottingSeconds - ant.hunterSpottingSeconds) <= 0.05
        );
        const posicao = empatouComAnterior ? linhas[i - 1].posicao : i + 1;
        if (empatouComAnterior) {
            linhas[i - 1].empate = true;
        }
        linhas.push({
            posicao,
            empate: empatouComAnterior,
            userId: atual.userId,
            displayName: atual.displayName,
            capturesCount: atual.capturesCount,
            hunterSpottingSeconds: atual.hunterSpottingSeconds,
            partidasComoCacador: atual.partidasComoCacador,
            capturou: atual.capturesCount > 0,
            isLocal: atual.isLocal,
        });
    }
    return linhas;
}

/**
 * Calcula o melhor fugitivo acumulado da sessão (mesma sala, mesmo dia).
 */
export function calcularMelhorFugitivoSessao(partidasSessao: RegistroPartida[]): LinhaRankingFugitivo | null {
    const mapa = new Map<string, ResultadoJogadorPartida>();
    for (const p of partidasSessao) {
        for (const r of p.results) {
            if (r.role !== 'fugitivo') continue;
            const prev = mapa.get(r.userId);
            if (prev) {
                prev.capturesCount += r.capturesCount;
                prev.secondsSpotted = Number((prev.secondsSpotted + r.secondsSpotted).toFixed(1));
                prev.survivalSeconds = Number((prev.survivalSeconds + r.survivalSeconds).toFixed(1));
                if (r.completionStatus === 'disconnected') prev.completionStatus = 'disconnected';
            } else {
                mapa.set(r.userId, { ...r });
            }
        }
    }
    const ranking = calcularRankingFugitivos(Array.from(mapa.values()));
    return ranking[0] ?? null;
}

export const matchesService = {
    obterSessaoAtualId(serverId: string): string {
        const mapa = lerMapaSessoes();
        if (mapa[serverId]) return mapa[serverId];
        const novoId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        mapa[serverId] = novoId;
        salvarMapaSessoes(mapa);
        return novoId;
    },

    /**
     * Inicia uma nova sequência de rodadas (novo `session_id`).
     * Todo o histórico da sequência anterior permanece salvo intacto no banco de dados!
     */
    iniciarNovaSessao(serverId: string): string {
        const mapa = lerMapaSessoes();
        const novoId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        mapa[serverId] = novoId;
        salvarMapaSessoes(mapa);
        return novoId;
    },

    registrarPartida(partida: RegistroPartida): RegistroPartida[] {
        const sessionId = partida.sessionId || this.obterSessaoAtualId(partida.serverId);
        const registro: RegistroPartida = { ...partida, sessionId };
        const todas = lerPartidas();
        if (!todas.some(p => p.matchId === registro.matchId)) {
            todas.push(registro);
            salvarPartidas(todas);
        }
        return this.obterPartidasDaSessao(registro.serverId, sessionId);
    },

    obterPartidasDaSessao(serverId: string, sessionId?: string): RegistroPartida[] {
        const alvo = sessionId || this.obterSessaoAtualId(serverId);
        return lerPartidas().filter(p => p.serverId === serverId && p.sessionId === alvo);
    },

    /**
     * Pré-preparado para Supabase (`match_events` INSERT + `match_results` UPSERT):
     * grava imediatamente cada captura ocorrida durante a partida para nunca perder o placar.
     */
    registrarEventoCaptura(evento: {
        matchId: string;
        serverId: string;
        hunterId: string;
        hunterName: string;
        fugitiveId: string;
        fugitiveName: string;
        porToque: boolean;
        hunterCapturesTotal: number;
        fugitiveDeathsTotal: number;
        fugitiveSecondsSpotted: number;
        recordedAt: string;
    }): void {
        try {
            const chave = 'hidefall.match_events.v1';
            const atual = JSON.parse(localStorage.getItem(chave) || '[]');
            const lista = Array.isArray(atual) ? atual : [];
            lista.push(evento);
            localStorage.setItem(chave, JSON.stringify(lista.slice(-120)));
        } catch {
            // ignora quota
        }
    },

    /**
     * Pré-preparado para Supabase (`match_results` UPSERT a cada 60s):
     * salva periodicamente o total acumulado de segundos vistos, sobrevivência e capturas.
     */
    salvarCheckpointPartida(checkpoint: {
        matchId: string;
        serverId: string;
        minute: number;
        updatedAt: string;
        results: ResultadoJogadorPartida[];
    }): void {
        try {
            const chave = 'hidefall.match_checkpoints.v1';
            const mapa = JSON.parse(localStorage.getItem(chave) || '{}');
            const obj = mapa && typeof mapa === 'object' ? mapa : {};
            obj[checkpoint.matchId] = checkpoint;
            localStorage.setItem(chave, JSON.stringify(obj));
        } catch {
            // ignora quota
        }
    },
};
