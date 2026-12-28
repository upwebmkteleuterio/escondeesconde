export type ModoJogo = 'solo_bots' | 'multiplayer';
export type PapelJogador = 'escondido' | 'pegador';
export type PoderId = string;

export interface Vetor3 {
    x: number;
    y: number;
    z: number;
}

export interface EstadoPoderJogador {
    poderId: PoderId | null;
    cargasRestantes: number;
    cargasMaximas: number;
    ativoAteTimestamp: number | null;
    duracaoSegundos: number;
}

export interface EstadoJogadorPartida {
    id: string;
    nome: string;
    personagemId: string;
    papel: PapelJogador;
    ehBot: boolean;
    vivo: boolean;
    vida: number;
    posicao: Vetor3;
    rotacaoY: number;
    poder: EstadoPoderJogador;
}

export interface EventoTorreSalve {
    torreId: string;
    alvoJogadorId: string;
    posicao: Vetor3;
    expiraEmTimestamp: number;
}

export type EventoPartida =
    | { tipo: 'estado_jogador'; jogador: EstadoJogadorPartida }
    | { tipo: 'poder_coletado'; jogadorId: string; cardId: string; poderId: PoderId; cargas: number }
    | { tipo: 'poder_ativado'; jogadorId: string; poderId: PoderId; duracaoSegundos: number }
    | { tipo: 'torre_salve_surgiu'; torre: EventoTorreSalve }
    | { tipo: 'torre_salve_usada'; torreId: string; jogadorId: string; destino: Vetor3 }
    | { tipo: 'jogador_eliminado'; jogadorId: string; motivo: 'visao' | 'toque'; porJogadorId: string };
