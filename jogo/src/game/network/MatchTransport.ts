import type { EventoPartida, ModoJogo } from '@/types';

export type ListenerEventoPartida = (evento: EventoPartida) => void;

export interface ParticipanteOnline {
    id: string;
    nome: string;
    personagemId: string;
    ehBot: boolean;
}

/**
 * Contrato único de transporte de partida em tempo real.
 *
 * - Protótipo / Treino: LocalBotTransport (roda 100% no navegador com bots).
 * - Produção Multiplayer: SupabaseRealtimeTransport (Presence + Broadcast no canal da sala).
 */
export interface MatchTransport {
    readonly modo: ModoJogo;
    conectar(salaId: string, jogadorLocal: ParticipanteOnline): Promise<void>;
    desconectar(): Promise<void>;
    ehHost(): boolean;
    obterJogadoresOnline(): ParticipanteOnline[];
    enviarEvento(evento: EventoPartida): void;
    aoReceberEvento(listener: ListenerEventoPartida): () => void;
}

/**
 * Implementação local para testar jogabilidade, poderes, Torre do Salve e Diretor
 * usando bots sem depender de múltiplos celulares ou do Supabase ainda.
 */
export class LocalBotTransport implements MatchTransport {
    readonly modo: ModoJogo = 'solo_bots';
    private participantes: ParticipanteOnline[] = [];
    private listeners = new Set<ListenerEventoPartida>();

    async conectar(_salaId: string, jogadorLocal: ParticipanteOnline): Promise<void> {
        this.participantes = [jogadorLocal];
    }

    async desconectar(): Promise<void> {
        this.participantes = [];
        this.listeners.clear();
    }

    registrarBot(bot: ParticipanteOnline): void {
        if (!this.participantes.some(p => p.id === bot.id)) {
            this.participantes.push({ ...bot, ehBot: true });
        }
    }

    ehHost(): boolean {
        return true;
    }

    obterJogadoresOnline(): ParticipanteOnline[] {
        return [...this.participantes];
    }

    enviarEvento(evento: EventoPartida): void {
        for (const listener of this.listeners) {
            listener(evento);
        }
    }

    aoReceberEvento(listener: ListenerEventoPartida): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}
