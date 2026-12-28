import { useEffect, useState } from 'react';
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
    cidade: 'Preparando a cidade…',
    zoo: 'Preparando o Asset Zoo…',
};

export default function Playground({ modo = 'playground' }: PlaygroundProps) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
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

    // Começa SEMPRE coberto pelo loading imediato (zero flash azul / zero controles antes da cena 3D pronta)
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
        setPronto(false);
        setOcultarOverlay(false);
        setFimPartida(null);

        let timerRemover: number | undefined;
        const liberar = () => {
            setPronto(true);
            timerRemover = window.setTimeout(() => setOcultarOverlay(true), 480);
        };

        const aoReceberMensagem = (event: MessageEvent) => {
            if (event.data?.tipo === 'hidefall:cena_pronta') {
                liberar();
            } else if (event.data?.tipo === 'hidefall:contexto_perdido') {
                // Recuperação automática se o Android derrubar a GPU ao apagar a tela
                setReconstruirId(id => id + 1);
            } else if (event.data?.tipo === 'hidefall:fim_partida' && event.data?.resultado) {
                const atual = event.data.resultado as RegistroPartida;
                const sessao = matchesService.registrarPartida(atual);
                setFimPartida({ atual, sessao });
            }
        };

        window.addEventListener('message', aoReceberMensagem);
        // Fallback de segurança caso o iframe leve tempo incomum
        const fallback = window.setTimeout(liberar, 16_000);

        return () => {
            window.removeEventListener('message', aoReceberMensagem);
            window.clearTimeout(fallback);
            if (timerRemover) window.clearTimeout(timerRemover);
        };
    }, [chave]);

    return (
        <div className="relative h-full w-full overflow-hidden bg-[#0b1021]">
            <iframe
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
                    className="pointer-events-none fixed left-1/2 top-3 z-50 -translate-x-1/2 rounded-full border border-amber-300/60 bg-[#0b1021]/90 px-4 py-1.5 text-xs font-bold tracking-wide text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)] backdrop-blur-md animate-pulse"
                >
                    📶 Conexão instável — reconectando sem sair da partida…
                </div>
            )}

            {fimPartida && (
                <EndMatchModals
                    partidaAtual={fimPartida.atual}
                    partidasSessao={fimPartida.sessao}
                    onJogarNovamente={() =>
                        navigate(`/lobby?servidor=${encodeURIComponent(servidorId)}`, { replace: true })
                    }
                    onSairDaSala={() => navigate('/', { replace: true })}
                />
            )}

            {!ocultarOverlay && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[#0b1021] text-white transition-opacity duration-450 ${
                        pronto ? 'pointer-events-none opacity-0' : 'opacity-100'
                    }`}
                >
                    <span className="logo-hidefall text-4xl font-black tracking-[0.12em] sm:text-5xl">
                        HIDEFALL
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-200/90">
                        {subtitulos[modo] || subtitulos.cidade}
                    </span>
                    <div className="mt-2 h-1 w-40 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-sky-300" />
                    </div>
                </div>
            )}
        </div>
    );
}
