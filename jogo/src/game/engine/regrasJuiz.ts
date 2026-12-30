/**
 * CONSTITUIÇÃO & LEIS DO JUIZ ONISCIENTE (AI Director) — HIDEFALL.
 *
 * Fonte Única de Verdade para:
 * - Regras do Portal Vermelho do Caçador (anti-camping sem punição artificial)
 * - Níveis de Poderes & Regalias do LÍDER (1x e 2x consecutivas — teto anti-snowball)
 * - Critérios de Medalhas de Mérito (Furtividade Ativa, Fuga com Restauração / No Limite, Rastreador, Predador Alfa)
 * - Hierarquia oficial de desempate do Ranking Vivo e Final
 *
 * Design modular: o motor `juizOnisciente.ts` LÊ este objeto em tempo real, permitindo que
 * futuras versões do Juiz ajustem dinamicamente qualquer parâmetro (ex.: 15s -> 7s) sem reescrever lógica,
 * e a tela `/regras` (Blueprint) lê daqui diretamente para permanecer 100% sincronizada.
 */

export interface RegrasPortalVermelho {
    /** Segundos no mesmo raio/quadra para considerar um fugitivo estagnado. */
    tempoEstagnacaoSeg: number;
    /** Raio em metros que define "ficar parado na mesma área". */
    raioEstagnacaoMetros: number;
    /** Quanto tempo o Portal Vermelho permanece aberto para o Caçador decidir entrar. */
    duracaoPortalSeg: number;
    /** Intervalo mínimo global entre aberturas de Portais Vermelhos durante o DIA. */
    cooldownGlobalSeg: number;
    /** Intervalo mínimo global entre aberturas de Portais Vermelhos durante a NOITE (pressão dobrada). */
    cooldownGlobalNoiteSeg: number;
    /** Imunidade do fugitivo alvo após um portal abrir mirando ele (anti-perseguição). */
    imunidadeAlvoSeg: number;
    /** Distância mínima e máxima da saída do Caçador na parede oposta do prédio. */
    distSaidaMinMetros: number;
    distSaidaMaxMetros: number;
    /** Garante que o Caçador nunca saia com linha de visão direta imediata para o fugitivo. */
    exigirSemVisaoDireta: boolean;
    /** Máximo de Portais Vermelhos simultâneos no mapa. */
    maxPortaisSimultaneos: number;
    /** Segundos mínimos do Caçador sem avistar ninguém antes de oferecer o portal. */
    cacadorMinSemAvistarSeg: number;
}

export interface RegrasLider {
    /** Cargas padrão de poderes simples (Adrenalina, Invisibilidade, Raio-X). */
    cargasPoderSimples: number;
    /** Cargas padrão de poderes avançados (Supervelocidade / Clones). */
    cargasPoderAvancadoNormal: number;
    /** Cargas de poderes avançados para o Líder de 1ª vitória consecutiva. */
    cargasPoderAvancadoLider1x: number;
    /** Cargas de poderes avançados para o Líder de 2+ vitórias consecutivas (teto máximo!). */
    cargasPoderAvancadoLider2xMax: number;
    /** Teto de vitórias consecutivas que acumulam regalia (3ª, 4ª... mantêm nível 2x). */
    tetoStreakConsecutivo: number;
    /** Líder inicia a rodada com água no máximo (3/3 gotas). */
    aguaInicialMaxima: boolean;
    /** Duração em segundos da coroa dourada flutuante no início da partida antes de esmaecer. */
    duracaoCoroaInicioSeg: number;
    /** IDs dos poderes classificados como Avançados (restritos a 1 carga sem liderança). */
    poderesAvancadosIds: readonly string[];
}

export interface PesosMedalhas {
    // Medalhas de Fugitivo
    furtividade_ativa: number;
    fuga_restauracao: number;
    fuga_no_limite: number;
    coletor_ousado: number;
    // Medalhas Táticas de Caçador
    visao_de_aguia: number;
    golpe_de_poder: number;
    emboscada_dimensional: number;
    sexto_sentido: number;
}

export interface RegrasMedalhas {
    /** Tempo em movimento sem ser visto para desbloquear Furtividade Ativa. */
    furtividadeAtivaSeg: number;
    /** Vida máxima atingida durante perseguição para validar Fuga Limpa (< 75%). */
    fugaRestauracaoVidaAbaixoDe: number;
    /** Vida crítica atingida para validar Fuga no Limite (< 30%) após restaurar sem morrer. */
    fugaNoLimiteVidaAbaixoDe: number;
    /** Distância máxima do Caçador (sem ser visto) ao coletar item para ganhar Coletor Ousado. */
    coletorOusadoDistMaxMetros: number;
    /** Distância mínima (m) para o Caçador ganhar Visão de Águia ao avistar um fugitivo de longe. */
    visaoAguiaDistMinMetros: number;
    /** Cooldown (s) por alvo para evitar repetir Visão de Águia na mesma perseguição. */
    visaoAguiaCooldownPorAlvoSeg: number;
    /** Janela (s) após sair do Portal Vermelho para validar Emboscada Dimensional ao capturar. */
    emboscadaDimensionalJanelaSeg: number;
    /** Pesos de mérito por medalha para desempate. */
    pesos: PesosMedalhas;
}

export interface RegrasEnergiaEChuva {
    /** Energia inicial da sala (0 a 100). */
    energiaInicial: number;
    /** Decaimento passivo de energia da sala por segundo. */
    decaimentoPorSeg: number;
    /** Limiar abaixo do qual o Juiz considera a sala "fria" e dispara a Chuva de Poderes. */
    limiarDisparoChuva: number;
    /** Recargas de energia por evento real da partida. */
    ganhoCaptura: number;
    ganhoFuga: number;
    ganhoUsoPoder: number;
    ganhoColetaItem: number;
    /** Gatilho auxiliar: segundos sem captura global + Caçador sem avistar ninguém. */
    secaCapturaSeg: number;
    secaVisaoCacadorSeg: number;
    /** Duração da Chuva de Poderes na avenida central (segundos). */
    duracaoChuvaSeg: number;
    /** Máximo de Chuvas de Poderes durante o período do Dia. */
    maxChuvasNoDia: number;
    /** Cooldown mínimo entre duas Chuvas de Poderes. */
    cooldownEntreChuvasSeg: number;
    /** Quantidade de cards de poder e garrafinhas extras liberados na pista central. */
    qtdPoderesExtras: number;
    qtdAguasExtras: number;
}

export interface RegrasJuizOnisciente {
    versao: number;
    portalVermelho: RegrasPortalVermelho;
    lider: RegrasLider;
    medalhas: RegrasMedalhas;
    energiaEChuva: RegrasEnergiaEChuva;
    rankingVivo: {
        atrasoAposCapturaMs: number;
        duracaoExibicaoMs: number;
    };
}

export const REGRAS_JUIZ_PADRAO: RegrasJuizOnisciente = {
    versao: 2,
    portalVermelho: {
        tempoEstagnacaoSeg: 40,
        raioEstagnacaoMetros: 6.5,
        duracaoPortalSeg: 15,
        cooldownGlobalSeg: 90, // 1m30s durante o Dia
        cooldownGlobalNoiteSeg: 45, // 45s durante a Noite
        imunidadeAlvoSeg: 45,
        distSaidaMinMetros: 12,
        distSaidaMaxMetros: 18,
        exigirSemVisaoDireta: true,
        maxPortaisSimultaneos: 1,
        cacadorMinSemAvistarSeg: 20,
    },
    lider: {
        cargasPoderSimples: 3,
        cargasPoderAvancadoNormal: 1,
        cargasPoderAvancadoLider1x: 2,
        cargasPoderAvancadoLider2xMax: 3,
        tetoStreakConsecutivo: 2,
        aguaInicialMaxima: true,
        duracaoCoroaInicioSeg: 6.0,
        poderesAvancadosIds: ['supervelocidade', 'clones'],
    },
    medalhas: {
        furtividadeAtivaSeg: 45,
        fugaRestauracaoVidaAbaixoDe: 75,
        fugaNoLimiteVidaAbaixoDe: 30,
        coletorOusadoDistMaxMetros: 18,
        visaoAguiaDistMinMetros: 22,
        visaoAguiaCooldownPorAlvoSeg: 20,
        emboscadaDimensionalJanelaSeg: 15,
        pesos: {
            furtividade_ativa: 2,
            fuga_restauracao: 1,
            fuga_no_limite: 2,
            coletor_ousado: 3,
            visao_de_aguia: 1,
            golpe_de_poder: 1,
            emboscada_dimensional: 2,
            sexto_sentido: 4,
        },
    },
    energiaEChuva: {
        energiaInicial: 72,
        decaimentoPorSeg: 1.2,
        limiarDisparoChuva: 30,
        ganhoCaptura: 35,
        ganhoFuga: 20,
        ganhoUsoPoder: 12,
        ganhoColetaItem: 8,
        secaCapturaSeg: 90,
        secaVisaoCacadorSeg: 30,
        duracaoChuvaSeg: 30,
        maxChuvasNoDia: 2,
        cooldownEntreChuvasSeg: 105,
        qtdPoderesExtras: 4,
        qtdAguasExtras: 2,
    },
    rankingVivo: {
        atrasoAposCapturaMs: 1400,
        duracaoExibicaoMs: 3600,
    },
};

/**
 * Calcula o limite real de cargas de um poder considerando o nível de Liderança do jogador (0, 1 ou 2+).
 */
export function calcularCargasPoder(
    poderId: string,
    nivelLider: number,
    regras: RegrasJuizOnisciente = REGRAS_JUIZ_PADRAO
): number {
    const ehAvancado = regras.lider.poderesAvancadosIds.includes(poderId);
    if (!ehAvancado) return regras.lider.cargasPoderSimples;
    const nivelEfetivo = Math.min(regras.lider.tetoStreakConsecutivo, Math.max(0, Math.floor(nivelLider)));
    if (nivelEfetivo >= 2) return regras.lider.cargasPoderAvancadoLider2xMax;
    if (nivelEfetivo === 1) return regras.lider.cargasPoderAvancadoLider1x;
    return regras.lider.cargasPoderAvancadoNormal;
}
