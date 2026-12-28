import type { PoderId, Vetor3 } from './match';

export interface TelemetriaJogador {
    jogadorId: string;
    posicao: Vetor3;
    velocidade: number;
    tempoParadoSegundos: number;
    poderAtual: PoderId | null;
    eliminacoesSeguidas: number;
    vidaAtual: number;
}

export interface ConfigDiretor {
    /** Evita sortear o mesmo poder que o jogador já possui quando houver alternativas */
    evitarPoderRepetido: boolean;
    /** Distância mínima (em metros) da Torre do Salve ao jogador */
    distanciaMinimaTorre: number;
    /** Distância máxima (em metros) da Torre do Salve ao jogador */
    distanciaMaximaTorre: number;
    /** Tempo parado (em segundos) que caracteriza inatividade/camp */
    limiteTempoParadoSegundos: number;
}

export interface DecisaoRoleta {
    poderId: PoderId;
    motivo: 'padrao' | 'sem_repeticao' | 'assistencia' | 'ajuste_equilibrio';
}

export interface DecisaoTorreSalve {
    posicao: Vetor3;
    distanciaAlvo: number;
    motivo: 'padrao' | 'ajuda_ativo' | 'penalidade_parado';
}
