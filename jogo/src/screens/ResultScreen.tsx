import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import FeixesAnimados from '@/components/FeixesAnimados';
import SessionHistoryModal from '@/components/SessionHistoryModal';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { audioEngine } from '@/game/audio/audioEngine';
import { ICONES_MEDALHA } from '@/game/engine/hudJuiz';
import type { MedalhaId } from '@/game/engine/juizOnisciente';
import { sessionLeaderService } from '@/services/sessionLeaderService';
import {
    calcularMelhorFugitivoSessao,
    calcularRankingCacadores,
    calcularRankingFugitivos,
    matchesService,
    type RegistroPartida,
} from '@/services/matchesService';

export interface EstadoTelaResultado {
    atual: RegistroPartida;
    sessao: RegistroPartida[];
    servidorId: string;
}

const CHAVE_ULTIMO_RESULTADO = 'hidefall.ultimo_resultado.v1';

export function salvarResultadoTemporario(dados: EstadoTelaResultado): void {
    try {
        sessionStorage.setItem(CHAVE_ULTIMO_RESULTADO, JSON.stringify(dados));
    } catch {
        // ignora
    }
}

function lerResultadoTemporario(): EstadoTelaResultado | null {
    try {
        const bruto = sessionStorage.getItem(CHAVE_ULTIMO_RESULTADO);
        if (!bruto) return null;
        return JSON.parse(bruto) as EstadoTelaResultado;
    } catch {
        return null;
    }
}

function formatarTempoCompacto(seg: number): string {
    const s = Math.max(0, Math.round(seg));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}m${String(r).padStart(2, '0')}s` : `${r}s`;
}

function textoMotivoFim(reason: RegistroPartida['endReason']): string {
    if (reason === 'time_up') return 'TEMPO ENCERRADO';
    if (reason === 'all_captured') return 'TODOS CAPTURADOS';
    return 'PARTIDA ENCERRADA';
}

/**
 * Tela Dedicada de Pós-Partida (#/resultado) — HIDEFALL.
 * - O motor 3D é desmontado antes desta tela abrir (0% de GPU/relógio rodando no fundo!).
 * - Layout 16:9 horizontal em 2 colunas criado para celular sem rolagem e sem emojis.
 * - Etapa 1: Resultado dos Fugitivos | Etapa 2: Resultado dos Caçadores.
 */
export default function ResultScreen() {
    const { navegar: navigate } = useNavegacaoCinematica();
    const location = useLocation();
    const [etapa, setEtapa] = useState<'fugitivos' | 'cacadores'>('fugitivos');
    const [painelHistorico, setPainelHistorico] = useState(false);

    const dados = useMemo<EstadoTelaResultado | null>(() => {
        const viaState = location.state as EstadoTelaResultado | null;
        if (viaState?.atual) return viaState;
        return lerResultadoTemporario();
    }, [location.state]);

    if (!dados) {
        return (
            <main className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#0b1021] p-6 text-center text-white">
                <span className="logo-hidefall text-3xl font-black tracking-[0.12em]">HIDEFALL</span>
                <p className="text-xs text-slate-300">Nenhum resultado de partida disponível.</p>
                <button
                    type="button"
                    onClick={() => {
                        audioEngine.tocarUiFechar();
                        navigate('/', { replace: true });
                    }}
                    className="hf-pill-gold !w-auto !px-6 !py-2 !text-xs"
                >
                    Voltar ao Início
                </button>
            </main>
        );
    }

    const { atual: partidaAtual, sessao: partidasSessao, servidorId } = dados;

    const rankingFugitivos = calcularRankingFugitivos(partidaAtual.results);
    const temDestaqueFugitivo = rankingFugitivos.length >= 2;
    const melhorFugitivoPartida = temDestaqueFugitivo ? rankingFugitivos[0] : null;
    const melhorFugitivoSessao = temDestaqueFugitivo
        ? calcularMelhorFugitivoSessao(partidasSessao)
        : null;

    const totalPartidasSessao = Math.max(1, partidasSessao.length);
    const podeCompararCacadores = totalPartidasSessao >= 2;
    const rankingCacadores = calcularRankingCacadores(
        podeCompararCacadores ? partidasSessao : [partidaAtual]
    );
    const melhorCacadorSessao = podeCompararCacadores ? rankingCacadores[0] ?? null : null;

    function aoNovaRodada() {
        audioEngine.tocarUiConfirmar();
        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true });
    }

    function aoNovaSequencia() {
        audioEngine.tocarUiConfirmar();
        matchesService.iniciarNovaSessao(servidorId);
        sessionLeaderService.resetarSessao(servidorId);
        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true });
    }

    function aoSairDaSala() {
        audioEngine.tocarUiFechar();
        navigate('/', { replace: true });
    }

    return (
        <main className="fixed inset-0 flex h-dvh w-full flex-col overflow-hidden bg-[#0b1021] text-white select-none">
            {/* Fundo crepúsculo estático oficial (motor 3D já desmontado!) */}
            <img
                src="/app/img/hidefall-home-bg.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
            />
            <FeixesAnimados variante="home" />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b18]/78 via-[#0b1226]/72 to-[#070b18]/92"
                aria-hidden="true"
            />

            {/* Animação suave do brilho dourado diagonal passando sobre o card do 1º lugar */}
            <style>{`
                @keyframes hfGoldCardSweep {
                    0% { transform: translateX(-140%) skewX(-24deg); opacity: 0; }
                    12% { opacity: 0.72; }
                    52% { opacity: 0.72; }
                    66% { transform: translateX(260%) skewX(-24deg); opacity: 0; }
                    100% { transform: translateX(260%) skewX(-24deg); opacity: 0; }
                }
                .hf-highlight-card {
                    position: relative;
                    background: linear-gradient(180deg, rgba(16, 25, 48, 0.86) 0%, rgba(11, 18, 36, 0.90) 100%);
                    border: 1px solid rgba(251, 211, 122, 0.42);
                    box-shadow:
                        0 10px 28px rgba(0, 0, 0, 0.48),
                        inset 1px 0 12px rgba(251, 191, 36, 0.16),
                        inset -1px 0 12px rgba(251, 191, 36, 0.16),
                        inset 0 1px 0 rgba(255, 240, 185, 0.42),
                        inset 0 -1px 0 rgba(251, 191, 36, 0.28);
                }
                .hf-highlight-card::before,
                .hf-highlight-card::after {
                    content: '';
                    position: absolute;
                    left: 16%;
                    right: 16%;
                    height: 1px;
                    pointer-events: none;
                    background: linear-gradient(90deg, transparent 0%, rgba(254, 240, 178, 0.85) 50%, transparent 100%);
                }
                .hf-highlight-card::before { top: -1px; }
                .hf-highlight-card::after { bottom: -1px; opacity: 0.65; }
            `}</style>

            {/* Container 100% sem rolagem no celular horizontal (390px de altura) */}
            <div className="relative z-10 mx-auto flex h-full w-full max-w-5xl flex-col justify-between px-4 py-2.5 sm:px-8 sm:py-4">
                {/* Cabeçalho fino em 1 única linha (sem setinha ao lado de Rodada!) */}
                <header className="flex shrink-0 flex-nowrap items-center justify-between gap-3 border-b border-amber-300/25 pb-2">
                    <div className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
                        <h1 className="text-sm font-black uppercase tracking-[0.12em] text-sky-300 md:text-lg">
                            {etapa === 'fugitivos' ? 'RESULTADO DOS FUGITIVOS' : 'RESULTADO DOS CAÇADORES'}
                        </h1>
                        <span className="shrink-0 text-xs font-bold tracking-[0.12em] text-white/90 md:text-sm">
                            · RODADA {totalPartidasSessao}
                        </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                audioEngine.tocarUiAbrir();
                                setPainelHistorico(true);
                            }}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#f5c451]/60 bg-[#101a35]/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#ffe58f] shadow-[0_0_12px_rgba(251,191,36,0.2)] transition hover:border-[#ffe58f] hover:bg-[#192850] active:scale-95 md:px-3 md:text-xs"
                        >
                            <img
                                src="/app/img/ui/coroa-lider.webp"
                                alt=""
                                className="h-3.5 w-3.5 object-contain md:h-4 md:w-4"
                            />
                            <span>Meu Histórico</span>
                        </button>
                        <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300/55 bg-amber-400/12 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.18)] md:text-xs">
                            {textoMotivoFim(partidaAtual.endReason)}
                        </span>
                    </div>
                </header>

                {/* Corpo em 2 colunas horizontais (cabe 100% na tela do celular sem rolagem e sem sobrepor o rodapé!) */}
                <section className="grid min-h-0 flex-1 grid-cols-[35%_1fr] items-center gap-3 py-2 md:gap-5">
                    {etapa === 'fugitivos' ? (
                        <>
                            {/* Coluna Esquerda: 2 Destaques com moldura dourada luminosa e ícones reais WebP */}
                            <div className="flex flex-col gap-2.5">
                                {temDestaqueFugitivo && melhorFugitivoPartida ? (
                                    <>
                                        <article className="hf-highlight-card rounded-2xl px-3 py-2.5 text-center md:px-4 md:py-3.5">
                                            <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#fde68a] md:text-[10px]">
                                                MELHOR FUGITIVO DA PARTIDA
                                            </p>
                                            <div className="mt-1.5 flex items-center justify-center gap-2">
                                                <img
                                                    src="/app/img/icones/escudo-partida.webp"
                                                    alt=""
                                                    aria-hidden="true"
                                                    className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(251,191,36,0.5)] md:h-7 md:w-7"
                                                />
                                                <span className="truncate text-sm font-black tracking-wide text-white md:text-lg">
                                                    {melhorFugitivoPartida.displayName}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[10px] font-medium text-slate-300">
                                                {melhorFugitivoPartida.capturesCount} Captura{melhorFugitivoPartida.capturesCount === 1 ? '' : 's'} · Visto {formatarTempoCompacto(melhorFugitivoPartida.secondsSpotted)}
                                            </p>
                                        </article>

                                        {melhorFugitivoSessao && (
                                            <article className="hf-highlight-card rounded-2xl px-3 py-2.5 text-center md:px-4 md:py-3.5">
                                                <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#fde68a] md:text-[10px]">
                                                    MELHOR FUGITIVO DA SESSÃO
                                                </p>
                                                <div className="mt-1.5 flex items-center justify-center gap-2">
                                                    <img
                                                        src="/app/img/icones/trofeu-sessao.webp"
                                                        alt=""
                                                        aria-hidden="true"
                                                        className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(251,191,36,0.5)] md:h-7 md:w-7"
                                                    />
                                                    <span className="truncate text-sm font-black tracking-wide text-white md:text-lg">
                                                        {melhorFugitivoSessao.displayName}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-[10px] font-medium text-slate-300">
                                                    {melhorFugitivoSessao.capturesCount} Captura{melhorFugitivoSessao.capturesCount === 1 ? '' : 's'} · {totalPartidasSessao} {totalPartidasSessao === 1 ? 'rodada' : 'rodadas'}
                                                </p>
                                            </article>
                                        )}
                                    </>
                                ) : (
                                    <article className="hf-highlight-card rounded-2xl p-3 text-center text-xs text-slate-300">
                                        Destaque de Melhor Fugitivo exibido com 2 ou mais fugitivos na partida.
                                    </article>
                                )}
                            </div>

                            {/* Coluna Direita: Pódio Ouro (1º), Prata (2º) e Bronze (3º) com brilho diagonal no 1º */}
                            <div className="flex flex-col gap-2 md:gap-2.5">
                                {rankingFugitivos.map(item => {
                                    const estiloCard =
                                        item.posicao === 1
                                            ? 'border-[#f5c451]/75 bg-gradient-to-r from-[#5a4114]/78 via-[#17213b]/86 to-[#0e172e]/88 shadow-[0_8px_26px_rgba(0,0,0,0.45),0_0_20px_rgba(245,196,81,0.16)]'
                                            : item.posicao === 2
                                              ? 'border-[#cbd5e1]/65 bg-gradient-to-r from-[#364459]/74 via-[#162138]/85 to-[#0e172e]/88 shadow-[0_6px_20px_rgba(0,0,0,0.4),0_0_14px_rgba(203,213,225,0.12)]'
                                              : item.posicao === 3
                                                ? 'border-[#b87333]/65 bg-gradient-to-r from-[#452817]/74 via-[#172036]/85 to-[#0e172e]/88 shadow-[0_6px_18px_rgba(0,0,0,0.38)]'
                                                : 'border-white/15 bg-[#0d162c]/80 shadow-[0_6px_18px_rgba(0,0,0,0.35)]';

                                    const barraEsquerda =
                                        item.posicao === 1
                                            ? 'from-[#fff2b2] via-[#f2bd46] to-[#a86d16]'
                                            : item.posicao === 2
                                              ? 'from-[#ffffff] via-[#cbd5e1] to-[#64748b]'
                                              : item.posicao === 3
                                                ? 'from-[#eab88a] via-[#b87333] to-[#6b3a17]'
                                                : 'from-sky-300/60 to-sky-600/30';

                                    const numeroMetalico =
                                        item.posicao === 1
                                            ? 'bg-gradient-to-b from-[#fff7c8] via-[#f6c54c] to-[#b87914] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(246,197,76,0.45)]'
                                            : item.posicao === 2
                                              ? 'bg-gradient-to-b from-[#ffffff] via-[#dbe4f0] to-[#7c8ea6] bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(226,232,240,0.35)]'
                                              : item.posicao === 3
                                                ? 'bg-gradient-to-b from-[#f5cca3] via-[#c78048] to-[#7a441e] bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(199,128,72,0.35)]'
                                                : 'text-slate-300';

                                    return (
                                        <div
                                            key={item.userId}
                                            className={`relative overflow-hidden flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2 md:px-4 md:py-2.5 ${estiloCard}`}
                                        >
                                            {/* Filete metálico luminoso na borda esquerda */}
                                            <span
                                                aria-hidden="true"
                                                className={`pointer-events-none absolute inset-y-0 left-0 w-[4px] bg-gradient-to-b ${barraEsquerda}`}
                                            />

                                            {/* Brilho dourado diagonal lento passando continuamente no 1º lugar */}
                                            {item.posicao === 1 && (
                                                <span
                                                    aria-hidden="true"
                                                    className="pointer-events-none absolute inset-y-0 left-0 w-[38%] bg-gradient-to-r from-transparent via-[#fde68a]/28 to-transparent"
                                                    style={{ animation: 'hfGoldCardSweep 4.8s ease-in-out infinite' }}
                                                />
                                            )}

                                            <div className="relative z-10 flex min-w-0 items-center gap-3 pl-1 sm:gap-4">
                                                <span className={`w-8 shrink-0 text-center font-mono text-xl font-black sm:w-10 sm:text-2xl ${numeroMetalico}`}>
                                                    {item.posicao}º
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="truncate text-sm font-black tracking-wide text-white sm:text-base">
                                                            {item.displayName}
                                                        </span>
                                                        {item.empate && (
                                                            <span className="rounded-full border border-sky-300/45 bg-sky-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-200">
                                                                EMPATE
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] font-medium text-slate-300 sm:text-xs">
                                                        {item.capturesCount === 0
                                                            ? '0 capturas sofridas'
                                                            : `${item.capturesCount} captura${item.capturesCount === 1 ? '' : 's'} sofrida${item.capturesCount === 1 ? '' : 's'}`}{' '}
                                                        · Visto {formatarTempoCompacto(item.secondsSpotted)} ·{' '}
                                                        <span className="font-bold text-amber-200">{item.meritPoints} pts</span>
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="relative z-10 flex shrink-0 items-center gap-2">
                                                {/* Medalhas conquistadas na rodada (esclarece o desempate!) */}
                                                {item.medals && (
                                                    <div className="flex items-center gap-1">
                                                        {(Object.entries(item.medals) as [MedalhaId, number][])
                                                            .filter(([, qtd]) => qtd > 0)
                                                            .map(([mid, qtd]) => (
                                                                <div
                                                                    key={mid}
                                                                    className="relative flex h-6 w-6 items-center justify-center rounded-md border border-amber-300/35 bg-[#091124]/85 sm:h-7 sm:w-7"
                                                                    title={`${mid.replace(/_/g, ' ')} (×${qtd})`}
                                                                >
                                                                    <img
                                                                        src={ICONES_MEDALHA[mid]}
                                                                        alt={mid}
                                                                        className="h-5 w-5 object-contain sm:h-6 sm:w-6"
                                                                    />
                                                                    <span className="absolute -right-1 -bottom-1 rounded-full border border-amber-300/80 bg-[#0b1328] px-1 text-[8px] font-black leading-none text-amber-200">
                                                                        ×{qtd}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                    </div>
                                                )}

                                                <span
                                                    className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] sm:px-3.5 sm:py-1.5 sm:text-xs ${
                                                        item.sobreviveu
                                                            ? 'border-[#fef08a]/90 bg-gradient-to-b from-[#ffe58f] via-[#f2be49] to-[#c9871d] text-[#1a1205] shadow-[0_0_18px_rgba(251,191,36,0.45),inset_0_1px_0_rgba(255,255,255,0.55)]'
                                                            : 'border-[#dc2626]/90 bg-gradient-to-b from-[#7f1d1d]/85 to-[#450a0a]/90 text-[#fecaca] shadow-[0_0_14px_rgba(220,38,38,0.28)]'
                                                    }`}
                                                >
                                                    {item.sobreviveu ? 'INVICTO' : 'CAPTURADO'}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Coluna Esquerda (Caçadores): Destaque somente a partir da 2ª rodada */}
                            <div className="flex flex-col gap-3">
                                {podeCompararCacadores && melhorCacadorSessao ? (
                                    <article className="rounded-2xl border border-amber-300/40 bg-[#0d162c]/82 px-4 py-4 text-center shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
                                        <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-amber-200 sm:text-[11px]">
                                            MELHOR CAÇADOR DA SESSÃO
                                        </p>
                                        <p className="mt-2 truncate text-lg font-black tracking-wide text-white sm:text-2xl">
                                            {melhorCacadorSessao.displayName}
                                        </p>
                                        <p className="mt-1 text-[10px] font-medium text-slate-300 sm:text-xs">
                                            {melhorCacadorSessao.capturesCount} captura{melhorCacadorSessao.capturesCount === 1 ? '' : 's'} feita{melhorCacadorSessao.capturesCount === 1 ? '' : 's'} · {melhorCacadorSessao.partidasComoCacador} {melhorCacadorSessao.partidasComoCacador === 1 ? 'rodada' : 'rodadas'} como caçador
                                        </p>
                                    </article>
                                ) : (
                                    <article className="rounded-2xl border border-white/15 bg-[#0d162c]/80 px-4 py-4 text-center text-xs leading-relaxed text-slate-300">
                                        <p className="font-bold uppercase tracking-wider text-amber-200">
                                            Ranking dos Caçadores
                                        </p>
                                        <p className="mt-1.5 text-[11px] text-slate-300">
                                            O destaque de Melhor Caçador é liberado a partir da 2ª rodada desta sequência.
                                        </p>
                                    </article>
                                )}
                            </div>

                            {/* Coluna Direita (Caçadores): Lista enxuta */}
                            <div className="flex flex-col gap-2 sm:gap-2.5">
                                {rankingCacadores.map(item => (
                                    <div
                                        key={item.userId}
                                        className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 shadow-[0_6px_20px_rgba(0,0,0,0.35)] sm:px-5 sm:py-3.5 ${
                                            item.isLocal
                                                ? 'border-amber-300/45 bg-gradient-to-r from-amber-400/15 via-[#101a34]/85 to-[#0d162c]/85'
                                                : 'border-white/15 bg-[#0d162c]/80'
                                        }`}
                                    >
                                        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                                            <span className="w-7 shrink-0 text-center font-mono text-lg font-black text-amber-300 sm:w-9 sm:text-2xl">
                                                {item.posicao}º
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate text-sm font-black tracking-wide text-white sm:text-base">
                                                        {item.displayName}
                                                    </span>
                                                    {item.empate && (
                                                        <span className="rounded-full border border-sky-300/45 bg-sky-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-200">
                                                            EMPATE
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[10px] font-medium text-slate-300 sm:text-xs">
                                                    {item.capturesCount} captura{item.capturesCount === 1 ? '' : 's'} feita{item.capturesCount === 1 ? '' : 's'} · {item.partidasComoCacador} {item.partidasComoCacador === 1 ? 'rodada' : 'rodadas'} · Visão {formatarTempoCompacto(item.hunterSpottingSeconds)}
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] sm:px-4 sm:py-1.5 sm:text-xs ${
                                                item.capturou
                                                    ? 'border-amber-300/75 bg-amber-400/20 text-amber-100'
                                                    : 'border-slate-400/50 bg-slate-500/20 text-slate-200'
                                            }`}
                                        >
                                            {item.capturou ? 'CAPTUROU' : 'SEM RASTRO'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* Rodapé fino */}
                <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 pt-2 sm:pt-3">
                    <span className="font-mono text-[11px] font-bold text-slate-400 sm:text-xs">
                        {etapa === 'fugitivos' ? '1 / 2' : '2 / 2'}
                    </span>
                    <span className="hidden text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 sm:inline">
                        {etapa === 'fugitivos' ? 'ETAPA 1 DE 2' : 'ETAPA 2 DE 2'}
                    </span>

                    <div className="flex items-center gap-2">
                        {etapa === 'fugitivos' ? (
                            <button
                                type="button"
                                onClick={() => {
                                    audioEngine.tocarUiConfirmar();
                                    setEtapa('cacadores');
                                }}
                                className="hf-pill-gold !w-auto !px-5 !py-1.5 !text-xs sm:!px-6 sm:!py-2 sm:!text-sm"
                            >
                                VER CAÇADORES
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={aoSairDaSala}
                                    className="hf-pill !w-auto !px-3.5 !py-1.5 !text-[11px] sm:!px-4 sm:!py-2 sm:!text-xs"
                                >
                                    Sair da Sala
                                </button>
                                <button
                                    type="button"
                                    onClick={aoNovaSequencia}
                                    className="hf-pill !w-auto !border-sky-300/45 !px-3.5 !py-1.5 !text-[11px] !text-sky-100 sm:!px-4 sm:!py-2 sm:!text-xs"
                                >
                                    Nova Sequência
                                </button>
                                <button
                                    type="button"
                                    onClick={aoNovaRodada}
                                    className="hf-pill-gold !w-auto !px-4 !py-1.5 !text-[11px] sm:!px-6 sm:!py-2 sm:!text-xs"
                                >
                                    Nova Rodada
                                </button>
                            </>
                        )}
                    </div>
                </footer>
            </div>

            <SessionHistoryModal
                aberto={painelHistorico}
                onFechar={() => setPainelHistorico(false)}
                serverId={servidorId}
                nomeJogador="VOCÊ"
            />
        </main>
    );
}
