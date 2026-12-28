import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import EndMatchModals from '@/components/EndMatchModals';
import { matchesService, type RegistroPartida } from '@/services/matchesService';

type ModoPlayground = 'playground' | 'cidade' | 'zoo';

interface PlaygroundProps {
    modo?: ModoPlayground;
}

const titulos: Record<ModoPlayground, string> = {
    playground: 'Playground · HIDEFALL',
    cidade: 'Fase Cidade — HIDEFALL',
    zoo: 'Asset Zoo — Elementos Reutilizáveis',
};

const subtitulos: Record<ModoPlayground, string> = {
    playground: 'Preparando o Playground…',
    cidade: 'Inicializando motor 3D…',
    zoo: 'Preparando o Asset Zoo…',
};

// Limite oficial da Barreira de Prontidão (Ready Barrier): 15s máximo aguardando jogadores
const READY_BARRIER_TIMEOUT_MS = 15_000;

export default function Playground({ modo = 'playground' }: PlaygroundProps) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const params = new URLSearchParams();
    if (modo !== 'playground') params.set('modo', modo);

    const partida = searchParams.get('partida');
    const papel = searchParams.get('papel');
    const servidorId = searchParams.get('servidor') || 'srv-familia';
    if (partida === '1') params.set('partida', '1');
    if (papel === 'cacador' || papel === 'fugitivo') params.set('papel', papel);
    if (servidorId) params.set('servidor', servidorId);

    const qs = params.toString();
    const src = qs ? `/movimento/camera.html?${qs}` : '/movimento/camera.html';
    const [reconstruirId, setReconstruirId] = useState(0);
    const [semRede, setSemRede] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
    const [fimPartida, setFimPartida] = useState<{
        atual: RegistroPartida;
        sessao: RegistroPartida[];
    } | null>(null);
    const chave = `${modo}-${qs}-${reconstruirId}`;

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
        setProgressoPct(8);
        setEtapaTexto(subtitulos[modo] || subtitulos.cidade);
        setProntosSync(null);
        setPronto(false);
        setOcultarOverlay(false);
        setFimPartida(null);

        let liberado = false;
        let timerRemover: number | undefined;
        let timerMatchGo: number | undefined;

        const dispararMatchGo = () => {
            if (liberado) return;
            liberado = true;
            setProgressoPct(100);
            try {
                iframeRef.current?.contentWindow?.postMessage(
                    { tipo: 'hidefall:match_go', startedAtMs: Date.now() },
                    '*'
                );
            } catch {
                // ignora
            }
            setPronto(true);
            timerRemover = window.setTimeout(() => setOcultarOverlay(true), 460);
        };

        const aoReceberMensagem = (event: MessageEvent) => {
            const msg = event.data;
            if (!msg || typeof msg !== 'object') return;

            if (msg.tipo === 'hidefall:progresso_carga') {
                const pct = Math.max(5, Math.min(99, Number(msg.pct) || 10));
                setProgressoPct(prev => Math.max(prev, pct));
                if (typeof msg.etapa === 'string' && msg.etapa) {
                    setEtapaTexto(msg.etapa);
                }
            } else if (msg.tipo === 'hidefall:player_loaded' || msg.tipo === 'hidefall:cena_pronta') {
                if (liberado) return;
                setProgressoPct(100);
                if (partida === '1') {
                    // Protocolo Ready Barrier: no modo com bots, 4/4 sincronizam imediatamente e disparam match_go!
                    setProntosSync({ prontos: 4, total: 4 });
                    setEtapaTexto('Todos prontos (4/4) · Iniciando partida…');
                    timerMatchGo = window.setTimeout(dispararMatchGo, 260);
                } else {
                    dispararMatchGo();
                }
            } else if (msg.tipo === 'hidefall:contexto_perdido') {
                setReconstruirId(id => id + 1);
            } else if (msg.tipo === 'hidefall:fim_partida' && msg.resultado) {
                const atual = msg.resultado as RegistroPartida;
                const sessao = matchesService.registrarPartida(atual);
                setFimPartida({ atual, sessao });
            }
        };

        window.addEventListener('message', aoReceberMensagem);
        // Timeout oficial de segurança da Barreira de Prontidão (15s)
        const fallback = window.setTimeout(dispararMatchGo, READY_BARRIER_TIMEOUT_MS);

        return () => {
            window.removeEventListener('message', aoReceberMensagem);
            window.clearTimeout(fallback);
            if (timerRemover) window.clearTimeout(timerRemover);
            if (timerMatchGo) window.clearTimeout(timerMatchGo);
        };
    }, [chave, modo, partida]);

    return (
        <div className="relative h-full w-full overflow-hidden bg-[#0b1021]">
            <iframe
                ref={iframeRef}
                key={chave}
                className="playground h-full w-full"
                title={titulos[modo] || titulos.playground}
                src={src}
                allow="fullscreen; clipboard-write"
            />

            {semRede && (
                <div
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none fixed left-1/2 top-3 z-50 -translate-x-1/2 rounded-full border border-amber-300/60 bg-[#0b1021]/90 px-4 py-1.5 text-xs font-bold tracking-wide text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)] animate-pulse"
                >
                    📶 Conexão instável — reconectando sem sair da partida…
                </div>
            )}

            {fimPartida && (
                <EndMatchModals
                    partidaAtual={fimPartida.atual}
                    partidasSessao={fimPartida.sessao}
                    onNovaRodada={() =>
                        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true })
                    }
                    onNovaSequencia={() => {
                        matchesService.iniciarNovaSessao(servidorId);
                        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true });
                    }}
                    onSairDaSala={() => navigate('/', { replace: true })}
                />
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

                    {/* Barra Real de Progresso por Marcos com brilho shimmer da esquerda para a direita */}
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
