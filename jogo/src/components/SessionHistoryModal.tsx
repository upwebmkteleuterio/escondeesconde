import HidefallModal from '@/components/HidefallModal';
import MedalhaBadge from '@/components/MedalhaBadge';
import { sessionLeaderService } from '@/services/sessionLeaderService';
import { REGRAS_JUIZ_PADRAO, calcularCargasPoder } from '@/game/engine/regrasJuiz';
import type { MedalhaId } from '@/game/engine/juizOnisciente';

export interface SessionHistoryModalProps {
    aberto: boolean;
    onFechar: () => void;
    serverId: string;
    nomeJogador?: string;
    avatarUrl?: string;
}

const ORDEM_MEDALHAS: MedalhaId[] = [
    'furtividade_ativa',
    'fuga_no_limite',
    'rastreador',
    'predador_alfa',
];

/**
 * Modal reutilizável "Meu Histórico da Sessão" — construído 100% sobre `HidefallModal` e `MedalhaBadge`.
 * Exibe pedestal iluminado + coroa oficial do Líder + regalias ativas + medalhas oficiais com `×N` + rodadas da sessão.
 */
export default function SessionHistoryModal({
    aberto,
    onFechar,
    serverId,
    nomeJogador = 'VOCÊ',
    avatarUrl,
}: SessionHistoryModalProps) {
    const lider = sessionLeaderService.obterLiderAtual(serverId);
    const historico = sessionLeaderService.obterHistoricoIndividual(serverId, 'voce');
    const nivelLider = sessionLeaderService.obterNivelLiderDoJogador(serverId, 'voce');
    const cargasSupervel = calcularCargasPoder('supervelocidade', nivelLider);

    const pontosTotais = (Object.entries(historico.totalMedals) as [MedalhaId, number][]).reduce(
        (acc, [id, qtd]) => acc + (qtd || 0) * (REGRAS_JUIZ_PADRAO.medalhas.pesos[id] ?? 1),
        0
    );

    const totalFugas =
        (historico.totalMedals.fuga_no_limite || 0) + (historico.totalMedals.fuga_restauracao || 0);

    return (
        <HidefallModal
            aberto={aberto}
            onFechar={onFechar}
            titulo="MEU HISTÓRICO DA SESSÃO"
            subtitulo={
                lider.leaderDisplayName
                    ? `Líder Atual: ${lider.leaderDisplayName}${lider.consecutiveWins > 1 ? ` (${lider.consecutiveWins}x seguidas)` : ''}`
                    : 'Sem líder definido ainda nesta sessão'
            }
            mostrarMarcaTopo
            larguraMaxima="lg"
        >
            <div className="grid gap-4 sm:grid-cols-[210px_1fr]">
                {/* Coluna Esquerda: Personagem sobre pedestal luminoso + Coroa Oficial + Regalias de Líder */}
                <div className="relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-[#f5c451]/30 bg-gradient-to-b from-[#101c3a]/90 to-[#070d1d]/95 p-4 text-center">
                    {/* Coroa oficial flutuando no topo se for o Líder */}
                    <div className="flex flex-col items-center">
                        <div className="relative mb-1 flex h-12 w-12 items-center justify-center">
                            <img
                                src="/app/img/ui/coroa-lider.webp"
                                alt="Coroa do Líder"
                                className={`h-11 w-11 object-contain transition ${
                                    nivelLider >= 1
                                        ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]'
                                        : 'opacity-25 grayscale'
                                }`}
                            />
                        </div>

                        {/* Personagem + luzinha radiante embaixo do pedestal (aprovada!) */}
                        <div className="relative my-1 flex h-24 w-24 items-center justify-center">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -bottom-2 h-6 w-24 rounded-full blur-md"
                                style={{
                                    background:
                                        nivelLider >= 1
                                            ? 'radial-gradient(ellipse at center, rgba(251,191,36,0.78) 0%, rgba(56,189,248,0.28) 55%, rgba(0,0,0,0) 80%)'
                                            : 'radial-gradient(ellipse at center, rgba(56,189,248,0.65) 0%, rgba(56,189,248,0.18) 55%, rgba(0,0,0,0) 80%)',
                                }}
                            />
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0 h-[2px] w-20 rounded-full"
                                style={{
                                    background:
                                        nivelLider >= 1
                                            ? 'linear-gradient(90deg, transparent, #fde68a, transparent)'
                                            : 'linear-gradient(90deg, transparent, #7dd3fc, transparent)',
                                }}
                            />
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt={nomeJogador}
                                    className="relative z-10 h-20 w-20 rounded-full border border-white/20 object-cover shadow-lg"
                                />
                            ) : (
                                <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border border-[#f5c451]/45 bg-[#122042] text-xl font-black text-[#ffe58f] shadow-inner">
                                    {nomeJogador.slice(0, 2).toUpperCase()}
                                </div>
                            )}
                        </div>

                        <p className="mt-1 text-sm font-black uppercase tracking-widest text-white">
                            {nomeJogador}
                        </p>
                        <span
                            className={`mt-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                                nivelLider >= 1
                                    ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                                    : 'border-white/15 bg-white/5 text-slate-300'
                            }`}
                        >
                            {nivelLider === 2
                                ? 'Líder 2x+ (Teto Máx)'
                                : nivelLider === 1
                                  ? 'Líder da Rodada'
                                  : 'Competidor'}
                        </span>
                    </div>

                    {/* Regalias Ativas na Próxima Rodada */}
                    <div className="mt-3 w-full space-y-1.5 rounded-xl border border-white/10 bg-black/30 p-2.5 text-left text-[10px]">
                        <p className="font-bold uppercase tracking-wider text-amber-200">
                            Regalias Ativas
                        </p>
                        <div className="flex items-center justify-between text-slate-200">
                            <span>Parar o Tempo</span>
                            <span className="font-mono font-black text-amber-300">
                                {cargasSupervel} carga{cargasSupervel > 1 ? 's' : ''}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-200">
                            <span>Água Inicial</span>
                            <span className="font-mono font-black text-sky-300">
                                {nivelLider >= 1 ? '3/3 Cheia' : 'Padrão'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Coluna Direita: Medalhas Oficiais + Resumo das Rodadas */}
                <div className="flex flex-col gap-3">
                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <h3 className="text-xs font-extrabold uppercase tracking-widest text-amber-200">
                                Medalhas Conquistadas
                            </h3>
                            <span className="rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                                Mérito Total: {pontosTotais} pts
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {ORDEM_MEDALHAS.map(id => (
                                <MedalhaBadge
                                    key={id}
                                    medalhaId={id}
                                    quantidade={
                                        id === 'fuga_no_limite'
                                            ? totalFugas
                                            : historico.totalMedals[id] || 0
                                    }
                                    compacto
                                />
                            ))}
                        </div>
                    </div>

                    {/* Histórico de Rodadas da Sessão */}
                    <div className="flex-1 rounded-2xl border border-white/10 bg-[#080f22]/85 p-3">
                        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-slate-300">
                            Rodadas desta Sessão ({historico.rounds.length})
                        </h3>
                        {historico.rounds.length === 0 ? (
                            <p className="py-4 text-center text-xs text-slate-400">
                                Jogue uma rodada para registrar sua colocação e medalhas aqui.
                            </p>
                        ) : (
                            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                                {[...historico.rounds].reverse().map(rod => {
                                    const corBarra =
                                        rod.rankPosition === 1
                                            ? 'bg-amber-400'
                                            : rod.rankPosition === 2
                                              ? 'bg-slate-300'
                                              : rod.rankPosition === 3
                                                ? 'bg-amber-600'
                                                : 'bg-sky-400/70';
                                    return (
                                        <div
                                            key={rod.matchId}
                                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px]"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className={`h-4 w-1 rounded-full ${corBarra}`} />
                                                <span className="font-black text-white">
                                                    R{rod.roundNumber}
                                                </span>
                                                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-200">
                                                    {rod.role === 'cacador' ? 'Caçador' : 'Fugitivo'}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3 font-mono text-[10px] text-slate-300">
                                                {rod.rankPosition && (
                                                    <span className="font-black text-amber-200">
                                                        {rod.rankPosition}º
                                                    </span>
                                                )}
                                                <span>
                                                    {rod.role === 'cacador'
                                                        ? `${rod.capturesCount} cap.`
                                                        : `${rod.capturesCount}x pego · ${Math.round(rod.secondsSpotted)}s`}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </HidefallModal>
    );
}
