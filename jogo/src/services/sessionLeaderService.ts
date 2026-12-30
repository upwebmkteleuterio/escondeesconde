/**
 * Serviço Tipado de Liderança de Sessão & Histórico Individual de Medalhas — HIDEFALL.
 *
 * Preparado 1:1 para futura migração de `localStorage` -> Supabase (`session_leaders` + `session_medals`):
 * - Guarda quem é o LÍDER atual da rede/sessão e sua sequência consecutiva (`streak`, teto efetivo = 2x).
 * - Se um novo jogador assumir o 1º lugar na rodada, o líder anterior perde suas regalias imediatamente.
 * - Armazena o histórico individual da sessão (rodadas jogadas + medalhas conquistadas na sessão)
 *   para o Mural de Troféus, mantendo zero buffs permanentes de RPG entre redes/sessões.
 */

import { REGRAS_JUIZ_PADRAO, calcularCargasPoder } from '@/game/engine/regrasJuiz';
import type { MedalhaId } from '@/game/engine/juizOnisciente';

export interface EstadoLiderSessao {
    serverId: string;
    leaderUserId: string | null;
    leaderDisplayName: string | null;
    /** Quantas rodadas consecutivas este jogador venceu (regalia máxima em 2x). */
    consecutiveWins: number;
    /** Nível efetivo de regalia (0 = normal, 1 = Líder 1x, 2 = Líder 2x+ teto máximo). */
    perkLevel: 0 | 1 | 2;
    updatedAt: string;
}

export interface RegistroRodadaIndividual {
    matchId: string;
    roundNumber: number;
    role: 'cacador' | 'fugitivo';
    rankPosition: number | null;
    capturesCount: number;
    secondsSpotted: number;
    medals: Partial<Record<MedalhaId, number>>;
    finishedAt: string;
}

export interface HistoricoSessaoIndividual {
    serverId: string;
    userId: string;
    rounds: RegistroRodadaIndividual[];
    totalMedals: Record<MedalhaId, number>;
}

const CHAVE_LIDER_PREFIX = 'hidefall.session_leader.v1.';
const CHAVE_HIST_PREFIX = 'hidefall.session_history.v1.';

function criarEstadoLiderVazio(serverId: string): EstadoLiderSessao {
    return {
        serverId,
        leaderUserId: null,
        leaderDisplayName: null,
        consecutiveWins: 0,
        perkLevel: 0,
        updatedAt: new Date().toISOString(),
    };
}

function criarMedalhasVazias(): Record<MedalhaId, number> {
    return {
        furtividade_ativa: 0,
        fuga_restauracao: 0,
        fuga_no_limite: 0,
        coletor_ousado: 0,
        visao_de_aguia: 0,
        golpe_de_poder: 0,
        emboscada_dimensional: 0,
        sexto_sentido: 0,
    };
}

export const sessionLeaderService = {
    obterLiderAtual(serverId: string): EstadoLiderSessao {
        try {
            const raw = localStorage.getItem(CHAVE_LIDER_PREFIX + serverId);
            if (!raw) return criarEstadoLiderVazio(serverId);
            const parsed = JSON.parse(raw) as EstadoLiderSessao;
            if (!parsed || typeof parsed !== 'object') return criarEstadoLiderVazio(serverId);
            return parsed;
        } catch {
            return criarEstadoLiderVazio(serverId);
        }
    },

    /**
     * Atualiza o Líder ao fim de uma rodada:
     * - Mesmo jogador venceu de novo: incrementa `consecutiveWins` (perkLevel trava no teto 2x!).
     * - Novo jogador venceu: líder anterior perde regalias na hora e novo entra com `consecutiveWins = 1` (perkLevel = 1).
     */
    registrarVencedorRodada(
        serverId: string,
        winnerUserId: string,
        winnerDisplayName: string
    ): EstadoLiderSessao {
        const atual = this.obterLiderAtual(serverId);
        const mesmoLider = atual.leaderUserId === winnerUserId;
        const consecutiveWins = mesmoLider ? atual.consecutiveWins + 1 : 1;
        const perkLevel = Math.min(
            REGRAS_JUIZ_PADRAO.lider.tetoStreakConsecutivo,
            consecutiveWins
        ) as 0 | 1 | 2;

        const novoEstado: EstadoLiderSessao = {
            serverId,
            leaderUserId: winnerUserId,
            leaderDisplayName: winnerDisplayName,
            consecutiveWins,
            perkLevel,
            updatedAt: new Date().toISOString(),
        };
        try {
            localStorage.setItem(CHAVE_LIDER_PREFIX + serverId, JSON.stringify(novoEstado));
        } catch {
            // ignora quota
        }
        return novoEstado;
    },

    resetarSessao(serverId: string): void {
        try {
            localStorage.removeItem(CHAVE_LIDER_PREFIX + serverId);
            localStorage.removeItem(CHAVE_HIST_PREFIX + serverId);
        } catch {
            // ignora
        }
    },

    obterNivelLiderDoJogador(serverId: string, userId = 'voce'): 0 | 1 | 2 {
        const lider = this.obterLiderAtual(serverId);
        return lider.leaderUserId === userId ? lider.perkLevel : 0;
    },

    obterCargasPoder(serverId: string, poderId: string, userId = 'voce'): number {
        const nivel = this.obterNivelLiderDoJogador(serverId, userId);
        return calcularCargasPoder(poderId, nivel);
    },

    obterCargasSupervelocidade(serverId: string, userId = 'voce'): number {
        return this.obterCargasPoder(serverId, 'supervelocidade', userId);
    },

    obterHistoricoIndividual(serverId: string, userId = 'voce'): HistoricoSessaoIndividual {
        try {
            const raw = localStorage.getItem(CHAVE_HIST_PREFIX + serverId);
            if (raw) {
                const parsed = JSON.parse(raw) as HistoricoSessaoIndividual;
                if (parsed && Array.isArray(parsed.rounds)) return parsed;
            }
        } catch {
            // ignora
        }
        return {
            serverId,
            userId,
            rounds: [],
            totalMedals: criarMedalhasVazias(),
        };
    },

    registrarRodadaIndividual(serverId: string, registro: RegistroRodadaIndividual, userId = 'voce'): HistoricoSessaoIndividual {
        const hist = this.obterHistoricoIndividual(serverId, userId);
        hist.rounds.push(registro);
        for (const [id, qtd] of Object.entries(registro.medals || {})) {
            const key = id as MedalhaId;
            if (typeof qtd === 'number' && qtd > 0) {
                hist.totalMedals[key] = (hist.totalMedals[key] || 0) + qtd;
            }
        }
        try {
            localStorage.setItem(CHAVE_HIST_PREFIX + serverId, JSON.stringify(hist));
        } catch {
            // ignora
        }
        return hist;
    },
};
