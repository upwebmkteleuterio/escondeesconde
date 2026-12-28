import type {
    ConfigDiretor,
    DecisaoRoleta,
    DecisaoTorreSalve,
    PoderId,
    TelemetriaJogador,
    Vetor3,
} from '@/types';

const CONFIG_PADRAO: ConfigDiretor = {
    evitarPoderRepetido: true,
    distanciaMinimaTorre: 8,
    distanciaMaximaTorre: 22,
    limiteTempoParadoSegundos: 25,
};

/**
 * Algoritmo Diretor da Partida (AI Director).
 *
 * - No modo solo/bots: roda localmente no navegador do jogador.
 * - No modo multiplayer (Supabase Realtime): roda exclusivamente no celular
 *   Host/Juiz da sala e envia as decisões via Broadcast para todos os jogadores.
 *
 * Estrutura base pronta para receber as regras detalhadas de poderes,
 * Torre do Salve e balanceamento dinâmico na próxima etapa.
 */
export class MatchDirector {
    private config: ConfigDiretor;
    private telemetria = new Map<string, TelemetriaJogador>();

    constructor(configParcial: Partial<ConfigDiretor> = {}) {
        this.config = { ...CONFIG_PADRAO, ...configParcial };
    }

    atualizarConfig(configParcial: Partial<ConfigDiretor>): void {
        this.config = { ...this.config, ...configParcial };
    }

    obterConfig(): Readonly<ConfigDiretor> {
        return this.config;
    }

    registrarTelemetria(dados: TelemetriaJogador): void {
        this.telemetria.set(dados.jogadorId, dados);
    }

    obterTelemetria(jogadorId: string): TelemetriaJogador | undefined {
        return this.telemetria.get(jogadorId);
    }

    /**
     * Decide qual poder será entregue na roleta ao coletar um card misterioso.
     * Regras detalhadas de peso/raridade serão plugadas aqui quando definirmos os poderes.
     */
    sortearPoder(jogadorId: string, poderesDisponiveis: readonly PoderId[]): DecisaoRoleta {
        if (poderesDisponiveis.length === 0) {
            throw new Error('MatchDirector: lista de poderes disponíveis está vazia.');
        }

        const estado = this.telemetria.get(jogadorId);
        let candidatos = [...poderesDisponiveis];
        let motivo: DecisaoRoleta['motivo'] = 'padrao';

        if (this.config.evitarPoderRepetido && estado?.poderAtual && candidatos.length > 1) {
            candidatos = candidatos.filter(id => id !== estado.poderAtual);
            motivo = 'sem_repeticao';
        }

        const escolhido = candidatos[Math.floor(Math.random() * candidatos.length)];
        return { poderId: escolhido, motivo };
    }

    /**
     * Calcula a posição sugerida para o surgimento da Torre do Salve quando o
     * jogador é avistado pelo pegador e começa a perder vida.
     */
    calcularTorreDoSalve(
        jogadorId: string,
        posicaoJogador: Vetor3,
        posicaoPegador: Vetor3
    ): DecisaoTorreSalve {
        const estado = this.telemetria.get(jogadorId);
        const estaParadoDemais =
            (estado?.tempoParadoSegundos ?? 0) >= this.config.limiteTempoParadoSegundos;

        const { distanciaMinimaTorre, distanciaMaximaTorre } = this.config;
        const distanciaAlvo = estaParadoDemais
            ? distanciaMaximaTorre
            : (distanciaMinimaTorre + distanciaMaximaTorre) * 0.5;

        // Direção base afastando-se do pegador (no plano XZ)
        const dx = posicaoJogador.x - posicaoPegador.x;
        const dz = posicaoJogador.z - posicaoPegador.z;
        const comprimento = Math.hypot(dx, dz) || 1;
        const dirX = dx / comprimento;
        const dirZ = dz / comprimento;

        return {
            posicao: {
                x: posicaoJogador.x + dirX * distanciaAlvo,
                y: posicaoJogador.y,
                z: posicaoJogador.z + dirZ * distanciaAlvo,
            },
            distanciaAlvo,
            motivo: estaParadoDemais ? 'penalidade_parado' : 'padrao',
        };
    }

    resetar(): void {
        this.telemetria.clear();
    }
}
