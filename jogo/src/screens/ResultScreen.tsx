import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import FeixesAnimados from '@/components/FeixesAnimados';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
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
                    onClick={() => navigate('/', { replace: true })}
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
        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true });
    }

    function aoNovaSequencia() {
        matchesService.iniciarNovaSessao(servidorId);
        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true });
    }

    function aoSairDaSala() {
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

            {/* Container 100% sem rolagem no celular horizontal (390px de altura) */}
            <div className="relative z-10 mx-auto flex h-full w-full max-w-5xl flex-col justify-between px-4 py-2.5 sm:px-8 sm:py-4">
                {/* Cabeçalho fino em 1 única linha (sem setinha ao lado de Rodada!) */}
                <header className="flex shrink-0 flex-nowrap items-center justify-between gap-3 border-b border-amber-300/20 pb-2">
                    <div className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
                        <h1 className="text-sm font-black uppercase tracking-[0.12em] text-sky-300 md:text-lg">
                            {etapa === 'fugitivos' ? 'RESULTADO DOS FUGITIVOS' : 'RESULTADO DOS CAÇADORES'}
                        </h1>
                        <span className="shrink-0 text-xs font-bold tracking-[0.12em] text-white/90 md:text-sm">
                            · RODADA {totalPartidasSessao}
                        </span>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300/45 bg-amber-400/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200 md:text-xs">
                        {textoMotivoFim(partidaAtual.endReason)}
                    </span>
                </header>

                {/* Corpo em 2 colunas horizontais (cabe 100% na tela do celular sem rolagem e sem sobrepor o rodapé!) */}
                <section className="grid min-h-0 flex-1 grid-cols-[35%_1fr] items-center gap-3 py-2 md:gap-5">
                    {etapa === 'fugitivos' ? (
                        <>
                            {/* Coluna Esquerda: 2 Destaques empilhados compactos */}
                            <div className="flex flex-col gap-2">
                                {temDestaqueFugitivo && melhorFugitivoPartida ? (
                                    <>
                                        <article className="rounded-2xl border border-amber-300/35 bg-[#0d162c]/82 px-3 py-2.5 text-center shadow-[0_8px_24px_rgba(0,0,0,0.42)] md:px-4 md:py-3.5">
                                            <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-amber-200/90 md:text-[10px]">
                                                MELHOR FUGITIVO DA PARTIDA
                                            </p>
                                            <div className="mt-1 flex items-center justify-center gap-1.5">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-amber-300">
                                                    <path d="M12 2L15 5H19V9L22 12L19 15V19H15L12 22L9 19H5V15L2 12L5 9V5H9L12 2Z" stroke="currentColor" strokeWidth="1.8" fill="rgba(251,191,36,0.18)" />
                                                    <path d="M12 8L13.3 10.6L16 11L14 12.9L14.5 15.6L12 14.3L9.5 15.6L10 12.9L8 11L10.7 10.6L12 8Z" fill="currentColor" />
                                                </svg>
                                                <span className="truncate text-sm font-black tracking-wide text-white md:text-lg">
                                                    {melhorFugitivoPartida.displayName}
                                                </span>
                                            </div>
                                            <p className="mt-0.5 text-[10px] font-medium text-slate-300">
                                                {melhorFugitivoPartida.capturesCount} Captura{melhorFugitivoPartida.capturesCount === 1 ? '' : 's'} · Visto {formatarTempoCompacto(melhorFugitivoPartida.secondsSpotted)}
                                            </p>
                                        </article>

                                        {melhorFugitivoSessao && (
                                            <article className="rounded-2xl border border-sky-300/30 bg-[#0d162c]/82 px-3 py-2.5 text-center shadow-[0_8px_24px_rgba(0,0,0,0.42)] md:px-4 md:py-3.5">
                                                <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-amber-200/90 md:text-[10px]">
                                                    MELHOR FUGITIVO DA SESSÃO
                                                </p>
                                                <div className="mt-1 flex items-center justify-center gap-1.5">
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-amber-300">
                                                        <path d="M6 4H18V9C18 12.3 15.3 15 12 15C8.7 15 6 12.3 6 9V4Z" stroke="currentColor" strokeWidth="1.8" fill="rgba(251,191,36,0.18)" />
                                                        <path d="M9 20H15M12 15V20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                                                    </svg>
                                                    <span className="truncate text-sm font-black tracking-wide text-white md:text-lg">
                                                        {melhorFugitivoSessao.displayName}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-[10px] font-medium text-slate-300">
                                                    {melhorFugitivoSessao.capturesCount} Captura{melhorFugitivoSessao.capturesCount === 1 ? '' : 's'} · {totalPartidasSessao} {totalPartidasSessao === 1 ? 'rodada' : 'rodadas'}
                                                </p>
                                            </article>
                                        )}
                                    </>
                                ) : (
                                    <article className="rounded-2xl border border-white/15 bg-[#0d162c]/75 p-3 text-center text-xs text-slate-300">
                                        Destaque de Melhor Fugitivo exibido com 2 ou mais fugitivos na partida.
                                    </article>
                                )}
                            </div>

                            {/* Coluna Direita: Lista ranqueada compacta (3 linhas sem sobreposição em 390px!) */}
                            <div className="flex flex-col gap-1.5 md:gap-2">
                                {rankingFugitivos.map(item => (
                                    <div
                                        key={item.userId}
                                        className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2 shadow-[0_6px_18px_rgba(0,0,0,0.35)] md:px-4 md:py-2.5 ${
                                            item.posicao === 1
                                                ? 'border-amber-300/45 bg-gradient-to-r from-amber-400/18 via-[#101a34]/85 to-[#0d162c]/85'
                                                : item.isLocal
                                                  ? 'border-sky-300/45 bg-gradient-to-r from-sky-400/16 via-[#101a34]/85 to-[#0d162c]/85'
                                                  : 'border-white/15 bg-[#0d162c]/80'
                                        }`}
                                    >
                                        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                                            <span
                                                className={`w-7 shrink-0 text-center font-mono text-lg font-black sm:w-9 sm:text-2xl ${
                                                    item.posicao === 1
                                                        ? 'text-amber-300'
                                                        : item.posicao === 2
                                                          ? 'text-slate-200'
                                                          : 'text-amber-500/90'
                                                }`}
                                            >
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
                                                    · Visto {formatarTempoCompacto(item.secondsSpotted)} · {formatarTempoCompacto(item.survivalSeconds)}
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] sm:px-4 sm:py-1.5 sm:text-xs ${
                                                item.sobreviveu
                                                    ? 'border-amber-300/75 bg-gradient-to-b from-amber-300/30 to-amber-500/20 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                                                    : 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                                            }`}
                                        >
                                            {item.sobreviveu ? 'INVICTO' : 'CAPTURADO'}
                                        </span>
                                    </div>
                                ))}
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
                                onClick={() => setEtapa('cacadores')}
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
        </main>
    );
}
