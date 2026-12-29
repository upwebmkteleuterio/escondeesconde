import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import CidadeHudOverlay from '@/components/CidadeHudOverlay';
import MenuJogoFase from '@/components/MenuJogoFase';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { iniciarMotorCidade } from '@/game/engine/motorCidade';
import type { InstanciaMotorCidade, ModoCena, PapelJogador } from '@/game/engine/tipos';
import { salvarResultadoTemporario } from '@/screens/ResultScreen';
import { matchesService, type RegistroPartida } from '@/services/matchesService';

interface PlaygroundProps {
    modo?: ModoCena;
}

const subtitulos: Record<ModoCena, string> = {
    playground: 'Preparando o Playground…',
    cidade: 'Inicializando motor 3D…',
    zoo: 'Preparando o Asset Zoo…',
};

// Limite oficial da Barreira de Prontidão (Ready Barrier): 15s máximo aguardando jogadores
const READY_BARRIER_TIMEOUT_MS = 15_000;

export default function Playground({ modo = 'playground' }: PlaygroundProps) {
    const navigate = useNavigate();
    const { navegar: navegarCinematica } = useNavegacaoCinematica();
    const [searchParams] = useSearchParams();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const motorRef = useRef<InstanciaMotorCidade | null>(null);

    const emPartida = searchParams.get('partida') === '1';
    const papelJogador: PapelJogador = searchParams.get('papel') === 'cacador' ? 'cacador' : 'fugitivo';
    const servidorId = searchParams.get('servidor') || 'srv-familia';

    const [reconstruirId, setReconstruirId] = useState(0);
    const [semRede, setSemRede] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
    const [erroCarga, setErroCarga] = useState<string | null>(null);

    // Barra de Carregamento Real por Marcos (0% -> 100%) + Barreira de Prontidão (player_loaded -> match_go)
    const [progressoPct, setProgressoPct] = useState(8);
    const [etapaTexto, setEtapaTexto] = useState(subtitulos[modo] || subtitulos.cidade);
    const [prontosSync, setProntosSync] = useState<{ prontos: number; total: number } | null>(null);
    const [pronto, setPronto] = useState(false);
    const [ocultarOverlay, setOcultarOverlay] = useState(false);

    useEffect(() => {
        const aoFicarOffline = () => setSemRede(true);
        const aoFicarOnline = () => setSemRede(false);
        window.addEventListener('offline', aoFicarOffline);
        window.addEventListener('online', aoFicarOnline);
        return () => {
            window.removeEventListener('offline', aoFicarOffline);
            window.removeEventListener('online', aoFicarOnline);
        };
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const controller = new AbortController();
        setErroCarga(null);
        setProgressoPct(8);
        setEtapaTexto(subtitulos[modo] || subtitulos.cidade);
        setProntosSync(null);
        setPronto(false);
        setOcultarOverlay(false);

        let liberado = false;
        let timerRemover: number | undefined;
        let timerMatchGo: number | undefined;

        const dispararMatchGo = () => {
            if (liberado || controller.signal.aborted) return;
            liberado = true;
            setProgressoPct(100);
            motorRef.current?.dispararMatchGo(Date.now());
            setPronto(true);
            timerRemover = window.setTimeout(() => {
                if (!controller.signal.aborted) setOcultarOverlay(true);
            }, 460);
        };

        const fallback = window.setTimeout(dispararMatchGo, READY_BARRIER_TIMEOUT_MS);

        iniciarMotorCidade({
            canvas,
            modo,
            emPartida,
            papelJogador,
            servidorId,
            signal: controller.signal,
            onProgressoCarga: (pct, etapa) => {
                const seguro = Math.max(5, Math.min(99, Number(pct) || 10));
                setProgressoPct((prev) => Math.max(prev, seguro));
                if (etapa) setEtapaTexto(etapa);
            },
            onCenaPronta: () => {
                if (liberado || controller.signal.aborted) return;
                setProgressoPct(100);
                if (emPartida) {
                    setProntosSync({ prontos: 4, total: 4 });
                    setEtapaTexto('Todos prontos (4/4) · Iniciando partida…');
                    timerMatchGo = window.setTimeout(dispararMatchGo, 260);
                } else {
                    dispararMatchGo();
                }
            },
            onContextoPerdido: () => {
                if (!controller.signal.aborted) setReconstruirId((id) => id + 1);
            },
            onEventoCaptura: (evento) => {
                matchesService.registrarEventoCaptura(evento);
            },
            onCheckpointPartida: (checkpoint) => {
                matchesService.salvarCheckpointPartida(checkpoint);
            },
            onFimPartida: (atual: RegistroPartida) => {
                const sessao = matchesService.registrarPartida(atual);
                const payload = { atual, sessao, servidorId };
                salvarResultadoTemporario(payload);
                navigate('/resultado', { replace: true, state: payload });
            },
        })
            .then((instancia) => {
                if (controller.signal.aborted) {
                    instancia.dispose();
                    return;
                }
                motorRef.current = instancia;
                if (liberado) {
                    instancia.dispararMatchGo(Date.now());
                }
            })
            .catch((erro) => {
                if (controller.signal.aborted) return;
                console.error('[Playground] Falha ao iniciar motor 3D:', erro);
                setErroCarga('Falha ao carregar o motor 3D. Toque para tentar novamente.');
            });

        return () => {
            controller.abort();
            window.clearTimeout(fallback);
            if (timerRemover) window.clearTimeout(timerRemover);
            if (timerMatchGo) window.clearTimeout(timerMatchGo);
            motorRef.current?.dispose();
            motorRef.current = null;
        };
    }, [modo, emPartida, papelJogador, servidorId, reconstruirId, navigate]);

    return (
        <div className="cidade-stage-root relative h-full w-full overflow-hidden bg-[#0b1021]">
            <canvas
                id="renderCanvas"
                key={reconstruirId}
                ref={canvasRef}
                className="block h-full w-full outline-none"
            />

            <CidadeHudOverlay
                emPartida={emPartida}
                ocultarMenuDebug={modo === 'cidade'}
                onAbrirPersonalizacao={() => navegarCinematica('/personagem')}
            />

            {modo === 'cidade' && (
                <MenuJogoFase
                    onAplicarConfig={quick => {
                        motorRef.current?.aplicarConfiguracoesRapidas(quick);
                    }}
                    onRestaurarPadrao={() => {
                        motorRef.current?.restaurarConfiguracoesPadrao();
                    }}
                    onConfirmarSaida={() => {
                        navegarCinematica('/');
                    }}
                />
            )}

            {erroCarga && (
                <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#0b1021]/95 px-6 text-center text-white">
                    <p className="text-sm font-semibold text-rose-200">{erroCarga}</p>
                    <button
                        type="button"
                        onClick={() => setReconstruirId((id) => id + 1)}
                        className="rounded-xl border border-amber-300/60 bg-amber-500/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-100"
                    >
                        Tentar novamente
                    </button>
                </div>
            )}

            {semRede && (
                <div
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none fixed left-1/2 top-3 z-50 -translate-x-1/2 rounded-full border border-amber-300/60 bg-[#0b1021]/90 px-4 py-1.5 text-xs font-bold tracking-wide text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)] animate-pulse"
                >
                    Conexão instável — reconectando sem sair da partida…
                </div>
            )}

            {!ocultarOverlay && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[#0b1021] px-6 text-white transition-opacity duration-450 ${
                        pronto ? 'pointer-events-none opacity-0' : 'opacity-100'
                    }`}
                >
                    <style>{`
                        @keyframes hfLoadShimmer {
                            0% { transform: translateX(-100%); }
                            100% { transform: translateX(220%); }
                        }
                    `}</style>
                    <span className="logo-hidefall text-4xl font-black tracking-[0.12em] sm:text-5xl">
                        HIDEFALL
                    </span>
                    <span className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-amber-200/95">
                        {etapaTexto}
                    </span>

                    <div className="mt-1 w-full max-w-[260px]">
                        <div className="relative h-2 w-full overflow-hidden rounded-full border border-white/15 bg-white/10">
                            <div
                                className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-sky-300 transition-[width] duration-300 ease-out"
                                style={{ width: `${progressoPct}%` }}
                            >
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                                    style={{ animation: 'hfLoadShimmer 1.25s linear infinite' }}
                                />
                            </div>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold tracking-wider text-slate-300">
                            <span>
                                {prontosSync
                                    ? `Sincronizado ${prontosSync.prontos}/${prontosSync.total}`
                                    : 'Carregando fase…'}
                            </span>
                            <span className="font-mono text-amber-200">{Math.round(progressoPct)}%</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
