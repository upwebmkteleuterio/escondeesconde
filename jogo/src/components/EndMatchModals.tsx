import { useState } from 'react';
import { audioEngine } from '@/game/audio/audioEngine';
import {
    calcularMelhorFugitivoSessao,
    calcularRankingCacadores,
    calcularRankingFugitivos,
    type RegistroPartida,
} from '@/services/matchesService';

interface EndMatchModalsProps {
    partidaAtual: RegistroPartida;
    partidasSessao: RegistroPartida[];
    onNovaRodada: () => void;
    onNovaSequencia: () => void;
    onSairDaSala: () => void;
}

function formatarSegundos(seg: number): string {
    const s = Math.max(0, Math.round(seg));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
}

function textoMotivoFim(reason: RegistroPartida['endReason']): string {
    if (reason === 'all_captured') return 'Todos os fugitivos foram capturados';
    if (reason === 'time_up') return 'Tempo da partida encerrado';
    return 'Partida finalizada pelo anfitrião';
}

/**
 * 2 Modais Sequenciais Oficiais de Fim de Partida — HIDEFALL:
 * 1) Modal 1 — Resultado dos Fugitivos (nunca mistura com Caçador).
 * 2) Modal 2 — Resultado dos Caçadores (comparativo "Melhor Caçador" só com >= 2 partidas na sessão;
 *    tags "Capturou" / "Sem Rastro"; apenas 2 botões: "Jogar Novamente" e "Sair da Sala").
 */
export default function EndMatchModals({
    partidaAtual,
    partidasSessao,
    onNovaRodada,
    onNovaSequencia,
    onSairDaSala,
}: EndMatchModalsProps) {
    const [etapa, setEtapa] = useState<'fugitivos' | 'cacadores'>('fugitivos');

    const rankingFugitivos = calcularRankingFugitivos(partidaAtual.results);
    const temDestaqueFugitivo = rankingFugitivos.length >= 2;
    const melhorFugitivoPartida = temDestaqueFugitivo ? rankingFugitivos[0] : null;
    const melhorFugitivoSessao = temDestaqueFugitivo
        ? calcularMelhorFugitivoSessao(partidasSessao)
        : null;

    const totalPartidasSessao = partidasSessao.length;
    const podeCompararCacadores = totalPartidasSessao >= 2;
    const rankingCacadores = calcularRankingCacadores(
        podeCompararCacadores ? partidasSessao : [partidaAtual]
    );
    const melhorCacadorSessao = podeCompararCacadores ? rankingCacadores[0] ?? null : null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={etapa === 'fugitivos' ? 'Resultado dos Fugitivos' : 'Resultado dos Caçadores'}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a16]/85 p-3 text-white sm:p-6"
        >
            <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-amber-300/25 bg-[#0e162b] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
                {/* Cabeçalho */}
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4 sm:px-6">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                            {etapa === 'fugitivos'
                                ? 'Etapa 1 de 2 · Resultado dos Fugitivos'
                                : 'Etapa 2 de 2 · Resultado dos Caçadores'}
                        </p>
                        <h2 className="mt-0.5 text-lg font-extrabold tracking-wide text-white sm:text-xl">
                            {etapa === 'fugitivos' ? '🏃 Ranking dos Fugitivos' : '🎯 Desempenho dos Caçadores'}
                        </h2>
                    </div>
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
                        {textoMotivoFim(partidaAtual.endReason)} · Rodada {totalPartidasSessao}
                    </span>
                </header>

                {/* Conteúdo rolável */}
                <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                    {etapa === 'fugitivos' ? (
                        <div className="space-y-4">
                            {/* 2 Cards de destaque (somente se >= 2 fugitivos) */}
                            {temDestaqueFugitivo && melhorFugitivoPartida && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="rounded-2xl border border-amber-300/35 bg-gradient-to-br from-amber-400/15 to-amber-500/5 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                                            Melhor Fugitivo da Partida
                                        </p>
                                        <p className="mt-1 text-base font-black text-white">
                                            👑 {melhorFugitivoPartida.displayName}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-300">
                                            {melhorFugitivoPartida.capturesCount === 0
                                                ? 'Invicto · 0 Capturas'
                                                : `${melhorFugitivoPartida.capturesCount} captura(s)`}{' '}
                                            · Visto {formatarSegundos(melhorFugitivoPartida.secondsSpotted)}
                                        </p>
                                    </div>

                                    {melhorFugitivoSessao && (
                                        <div className="rounded-2xl border border-sky-300/30 bg-gradient-to-br from-sky-400/15 to-indigo-500/5 p-3.5">
                                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-300">
                                                Melhor Fugitivo da Sessão ({totalPartidasSessao} {totalPartidasSessao === 1 ? 'rodada' : 'rodadas'})
                                            </p>
                                            <p className="mt-1 text-base font-black text-white">
                                                🏆 {melhorFugitivoSessao.displayName}
                                            </p>
                                            <p className="mt-0.5 text-xs text-slate-300">
                                                {melhorFugitivoSessao.capturesCount} captura(s) · Visto{' '}
                                                {formatarSegundos(melhorFugitivoSessao.secondsSpotted)}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Lista ranqueada de Fugitivos */}
                            <div className="space-y-2">
                                {rankingFugitivos.map(item => (
                                    <div
                                        key={item.userId}
                                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${
                                            item.isLocal
                                                ? 'border-amber-300/45 bg-amber-400/10'
                                                : 'border-white/10 bg-white/5'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 font-mono text-xs font-black text-amber-200">
                                                {item.posicao}º
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-extrabold text-white">
                                                        {item.displayName}
                                                    </span>
                                                    {item.empate && (
                                                        <span className="rounded-full border border-sky-300/45 bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                                                            Empate
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-300">
                                                    Visto: <strong>{formatarSegundos(item.secondsSpotted)}</strong> · Sobreviveu:{' '}
                                                    <strong>{formatarSegundos(item.survivalSeconds)}</strong>
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={`rounded-full border px-3 py-1 text-xs font-extrabold ${
                                                item.sobreviveu
                                                    ? 'border-amber-300/65 bg-amber-400/20 text-amber-200'
                                                    : 'border-rose-400/65 bg-rose-500/20 text-rose-200'
                                            }`}
                                        >
                                            {item.sobreviveu ? 'Sobreviveu · Invicto' : 'Capturado'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {/* Destaque de Melhor Caçador SOMENTE com >= 2 partidas na sessão */}
                            {podeCompararCacadores && melhorCacadorSessao ? (
                                <div className="rounded-2xl border border-orange-300/40 bg-gradient-to-br from-orange-500/20 to-amber-500/5 p-4">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-orange-300">
                                        Melhor Caçador da Sessão ({totalPartidasSessao} partidas)
                                    </p>
                                    <p className="mt-1 text-lg font-black text-white">
                                        🎯 {melhorCacadorSessao.displayName}
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-200">
                                        {melhorCacadorSessao.capturesCount} captura(s) · Tempo de visualização:{' '}
                                        {formatarSegundos(melhorCacadorSessao.hunterSpottingSeconds)}
                                    </p>
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300">
                                    O comparativo de <strong className="text-orange-200">Melhor Caçador</strong> é liberado a partir da{' '}
                                    <strong>2ª partida</strong> da sessão para comparar caçadores diferentes.
                                </div>
                            )}

                            {/* Lista dos Caçadores */}
                            <div className="space-y-2">
                                {rankingCacadores.map(item => (
                                    <div
                                        key={item.userId}
                                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${
                                            item.isLocal
                                                ? 'border-orange-300/45 bg-orange-400/10'
                                                : 'border-white/10 bg-white/5'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 font-mono text-xs font-black text-orange-200">
                                                {item.posicao}º
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-extrabold text-white">
                                                        {item.displayName}
                                                    </span>
                                                    {item.empate && (
                                                        <span className="rounded-full border border-sky-300/45 bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                                                            Empate
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-300">
                                                    <strong>{item.capturesCount}</strong> captura(s) · Visualização:{' '}
                                                    <strong>{formatarSegundos(item.hunterSpottingSeconds)}</strong>
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={`rounded-full border px-3 py-1 text-xs font-extrabold ${
                                                item.capturou
                                                    ? 'border-orange-300/65 bg-orange-400/20 text-orange-200'
                                                    : 'border-slate-400/50 bg-slate-500/20 text-slate-200'
                                            }`}
                                        >
                                            {item.capturou ? 'Capturou' : 'Sem Rastro'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Rodapé com ações exatas do Blueprint */}
                <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 bg-black/25 px-5 py-3.5 sm:px-6">
                    {etapa === 'fugitivos' ? (
                        <button
                            type="button"
                            onClick={() => {
                                audioEngine.tocarUiConfirmar();
                                setEtapa('cacadores');
                            }}
                            className="hf-pill-gold !w-auto !px-6 !py-2.5 !text-sm"
                        >
                            Ver Resultado dos Caçadores →
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    audioEngine.tocarUiFechar();
                                    onSairDaSala();
                                }}
                                className="hf-pill !w-auto !px-4 !py-2.5 !text-xs sm:!px-5 sm:!text-sm"
                            >
                                Sair da Sala
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    audioEngine.tocarUiConfirmar();
                                    onNovaSequencia();
                                }}
                                title="Salva esta sequência no histórico e inicia uma nova contagem zerada"
                                className="rounded-full border border-sky-300/55 bg-sky-500/15 px-4 py-2.5 text-xs font-extrabold tracking-wide text-sky-100 transition hover:bg-sky-500/30 sm:px-5 sm:text-sm"
                            >
                                Nova Sequência
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    audioEngine.tocarUiConfirmar();
                                    onNovaRodada();
                                }}
                                className="hf-pill-gold !w-auto !px-5 !py-2.5 !text-xs sm:!px-6 sm:!text-sm"
                            >
                                Nova Rodada
                            </button>
                        </>
                    )}
                </footer>
            </div>
        </div>
    );
}
