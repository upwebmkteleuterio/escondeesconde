import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import BotaoVoltar from '@/components/BotaoVoltar';
import FeixesAnimados from '@/components/FeixesAnimados';
import HidefallModal from '@/components/HidefallModal';
import SessionHistoryModal from '@/components/SessionHistoryModal';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { montarCenaLobby, type ParticipanteLobby3D } from '@/game/lobbyScene';
import { precarregarAssetsCidade } from '@/game/preloadCidade';
import { serversService } from '@/services/serversService';
import { sessionLeaderService } from '@/services/sessionLeaderService';
import { audioEngine } from '@/game/audio/audioEngine';
import type { CoresPersonagem } from '@/types';

interface LobbyScreenProps {
    coresJogador: CoresPersonagem;
}

const ULTIMO_PAPEL_KEY = 'hidefall.ultimo_papel.v1';

function sortearPapelJusto(): 'cacador' | 'fugitivo' {
    try {
        const anterior = sessionStorage.getItem(ULTIMO_PAPEL_KEY);
        // Evita cair como Caçador duas vezes seguidas nos testes locais
        const papel: 'cacador' | 'fugitivo' =
            anterior === 'cacador'
                ? 'fugitivo'
                : Math.random() < 0.45
                  ? 'cacador'
                  : 'fugitivo';
        sessionStorage.setItem(ULTIMO_PAPEL_KEY, papel);
        return papel;
    } catch {
        return Math.random() < 0.5 ? 'cacador' : 'fugitivo';
    }
}

export default function LobbyScreen({ coresJogador }: LobbyScreenProps) {
    const { navegar: navigate } = useNavegacaoCinematica();
    const [searchParams] = useSearchParams();
    const queryClient = useQueryClient();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ocultoEmRef = useRef<number | null>(null);
    const [canvasKey, setCanvasKey] = useState(0);
    const [copiado, setCopiado] = useState(false);
    const [painelHistorico, setPainelHistorico] = useState(false);
    const [painelMembros, setPainelMembros] = useState(
        () => searchParams.get('painel') === 'servidores'
    );
    const [codigoBusca, setCodigoBusca] = useState('');
    const [msgServidor, setMsgServidor] = useState('');

    const { data: servidores = [] } = useQuery({
        queryKey: ['servers'],
        queryFn: () => serversService.getAll(),
    });
    const servidorIdParam = searchParams.get('servidor');
    const servidorAtual =
        (servidorIdParam ? servidores.find(s => s.id === servidorIdParam) : null) ??
        servidores[0];

    const { data: membros = [] } = useQuery({
        queryKey: ['server-members', servidorAtual?.id],
        queryFn: () => (servidorAtual ? serversService.getMembers(servidorAtual.id) : Promise.resolve([])),
        enabled: Boolean(servidorAtual?.id),
    });

    const aprovarMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: 'approved' | 'banned' }) =>
            serversService.updateMemberStatus(id, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['server-members', servidorAtual?.id] });
        },
    });

    const participantes = useMemo<ParticipanteLobby3D[]>(
        () => [
            { id: 'voce', nome: 'VOCÊ', pronto: true, cores: coresJogador },
            { id: 'bot-1', nome: 'BRUNO', pronto: true, cores: { Blusa: '#edaf50', Calça: '#29596b' } },
            { id: 'bot-2', nome: 'MAYA', pronto: false, cores: { Blusa: '#e18baa', Calça: '#272a40' } },
            { id: 'bot-3', nome: 'LEO', pronto: false, cores: { Blusa: '#eee2cc', Calça: '#588149' } },
        ],
        [coresJogador]
    );

    // Tolerância de 20s no Lobby ao apagar a tela/minimizar: passou de 20s, volta limpo para a Tela Inicial
    useEffect(() => {
        const aoMudarVisibilidade = () => {
            if (document.hidden) {
                ocultoEmRef.current = Date.now();
            } else if (ocultoEmRef.current !== null) {
                const tempoForaMs = Date.now() - ocultoEmRef.current;
                ocultoEmRef.current = null;
                if (tempoForaMs > 20_000) {
                    navigate('/', { replace: true });
                }
            }
        };
        document.addEventListener('visibilitychange', aoMudarVisibilidade);
        return () => document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    }, [navigate]);

    useEffect(() => {
        precarregarAssetsCidade();
    }, []);

    useEffect(() => {
        if (!canvasRef.current) return;
        const controller = new AbortController();
        montarCenaLobby(canvasRef.current, participantes, controller.signal, () => {
            setCanvasKey(k => k + 1);
        }).catch(err => {
            if (!controller.signal.aborted) console.error(err);
        });
        return () => controller.abort();
    }, [participantes, canvasKey]);

    const pendentes = membros.filter(m => m.status === 'pending');

    async function copiarCodigo() {
        if (!servidorAtual) return;
        try {
            await navigator.clipboard.writeText(servidorAtual.invite_code);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1800);
        } catch {
            setCopiado(false);
        }
    }

    async function simularPedidoEntrada() {
        if (!servidorAtual) return;
        const encontrados = await serversService.findByInviteCode(
            codigoBusca.trim() || servidorAtual.invite_code
        );
        if (!encontrados) {
            setMsgServidor('Servidor não encontrado.');
            return;
        }
        await serversService.requestJoin(encontrados.id, `convidado-${Date.now()}`, 'Amigo Convidado');
        queryClient.invalidateQueries({ queryKey: ['server-members', servidorAtual.id] });
        setCodigoBusca('');
        setMsgServidor('Pedido enviado para aprovação do anfitrião!');
    }

    function iniciarPartida() {
        audioEngine.tocarUiConfirmar();
        const papel = sortearPapelJusto();
        const srvId = servidorAtual?.id ?? 'srv-familia';
        navigate(`/cidade?partida=1&papel=${papel}&servidor=${encodeURIComponent(srvId)}`, {
            replace: true,
        });
    }

    return (
        <main className="relative h-dvh w-full overflow-hidden bg-[#0b1021] text-white select-none">
            {/* Palco 16:9 ancorado na base: garante que o piso de concreto e os 4 bonecos 3D fiquem sempre sincronizados no PC e no celular */}
            <div className="pointer-events-none absolute bottom-0 left-1/2 aspect-video min-h-full min-w-full -translate-x-1/2">
                <img
                    src="/app/img/hidefall-lobby-bg.webp"
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover object-bottom"
                />
                <FeixesAnimados variante="lobby" />

                {/* Palco 3D transparente com as 4 personagens + sombra de contato + anéis no chão */}
                <canvas
                    key={canvasKey}
                    ref={canvasRef}
                    aria-label="Personagens reunidos no Lobby"
                    className="absolute inset-0 z-10 h-full w-full"
                />

                {/* Nomes discretos flutuando acima das cabeças no mesmo espaço do palco */}
                <div
                    className="absolute inset-x-0 top-[61.5%] z-20 mx-auto grid w-[42%] grid-cols-4 items-end text-center"
                    aria-hidden="true"
                >
                    {(() => {
                        const liderAtual = sessionLeaderService.obterLiderAtual(
                            servidorAtual?.id ?? 'srv-familia-01'
                        );
                        return participantes.map(p => (
                            <div key={p.id} className="flex flex-col items-center">
                                {liderAtual.leaderUserId === p.id && (
                                    <img
                                        src="/app/img/ui/coroa-lider.webp"
                                        alt="Líder da Rodada"
                                        className="mb-0.5 h-5 w-5 object-contain drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                                    />
                                )}
                                <span className="text-[10px] font-bold tracking-[0.12em] text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] sm:text-[11px]">
                                    {p.nome}
                                </span>
                            </div>
                        ));
                    })()}
                </div>
            </div>

            {/* Topo esquerdo: tipografia flutuante limpa (zero card de sistema) */}
            <header className="absolute left-5 top-5 z-20 flex items-start gap-3 sm:left-8 sm:top-7">
                <BotaoVoltar
                    onClick={() => navigate('/servidores', { replace: true })}
                    ariaLabel="Voltar para seleção de redes"
                    className="mt-0.5"
                />
                <div>
                    <h1 className="text-lg font-extrabold uppercase tracking-[0.08em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)] sm:text-2xl">
                        {servidorAtual?.name ?? 'SALA DA FAMÍLIA'}
                    </h1>
                    <button
                        type="button"
                        onClick={copiarCodigo}
                        className="mt-0.5 flex items-center gap-1.5 text-xs font-medium tracking-wider text-slate-200/85 transition hover:text-amber-200 sm:text-sm"
                    >
                        <span>#{servidorAtual?.invite_code ?? 'FAM-2026'}</span>
                        <span>·</span>
                        <span>4/4</span>
                        {copiado && <span className="text-amber-300">· Copiado!</span>}
                    </button>
                </div>
            </header>

            {/* Topo direito: histórico da sessão, membros e personalização */}
            <div className="absolute right-5 top-5 z-20 flex items-center gap-2.5 sm:right-8 sm:top-7">
                <button
                    type="button"
                    aria-label="Meu histórico da sessão"
                    title="Meu Histórico da Sessão"
                    onClick={() => {
                        audioEngine.tocarUiAbrir();
                        setPainelHistorico(true);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f5c451]/45 bg-slate-900/55 backdrop-blur-md transition hover:border-[#ffe58f] hover:bg-slate-800/75"
                >
                    <img
                        src="/app/img/ui/coroa-lider.webp"
                        alt="Histórico da Sessão"
                        className="h-6 w-6 object-contain"
                    />
                </button>

                <button
                    type="button"
                    aria-label="Membros e servidores"
                    onClick={() => {
                        audioEngine.tocarUiAbrir();
                        setPainelMembros(true);
                    }}
                    className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-900/50 text-lg text-white backdrop-blur-md transition hover:bg-slate-800/70"
                >
                    <span aria-hidden="true">👥</span>
                    {(pendentes.length > 0 || true) && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-slate-950 shadow">
                            {pendentes.length > 0 ? pendentes.length : 1}
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    aria-label="Personalizar personagem"
                    onClick={() => navigate('/personagem')}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-900/50 text-lg text-white backdrop-blur-md transition hover:bg-slate-800/70"
                >
                    <span aria-hidden="true">⚙</span>
                </button>
            </div>

            {/* Rodapé esquerdo: etiqueta sutil flutuando direto no cenário */}
            <div className="absolute bottom-6 left-6 z-20 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-slate-100/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:bottom-8 sm:left-8 sm:text-sm">
                <span className="text-amber-300" aria-hidden="true">☀</span>
                <span>CIDADE · 7 MIN</span>
            </div>

            {/* Rodapé direito: botão Iniciar Partida na mesma proporção fina do Jogar */}
            <div className="absolute bottom-5 right-5 z-20 sm:bottom-7 sm:right-8">
                <button
                    type="button"
                    onClick={iniciarPartida}
                    className="hf-pill-gold min-w-[215px] px-7 sm:min-w-[240px]"
                >
                    <span className="hf-dot" aria-hidden="true" />
                    <span>Iniciar Partida</span>
                </button>
            </div>

            {/* Modal padronizado de Servidores & Aprovação (pronto para Supabase) */}
            <HidefallModal
                aberto={painelMembros}
                onFechar={() => setPainelMembros(false)}
                titulo="Membros & Servidor"
                subtitulo={`Código da sala: ${servidorAtual?.invite_code || '—'}`}
                mostrarMarcaTopo
                larguraMaxima="md"
                zIndexClass="z-30"
            >
                <div className="mb-4 flex gap-2">
                    <input
                        type="text"
                        value={codigoBusca}
                        onChange={e => setCodigoBusca(e.target.value)}
                        placeholder="Código do servidor (ex: FAM-2026)"
                        className="flex-1 rounded-full border border-white/15 bg-black/35 px-4 py-2 text-sm text-white placeholder:text-slate-400 focus:border-[#f5c451]/70 focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={simularPedidoEntrada}
                        className="rounded-full border border-[#f5c451]/60 bg-[#f5c451]/20 px-4 py-2 text-xs font-bold text-[#ffe58f] hover:bg-[#f5c451]/30"
                    >
                        Pedir entrada
                    </button>
                </div>
                {msgServidor && <p className="mb-3 text-xs text-[#ffe58f]">{msgServidor}</p>}

                <div className="max-h-52 space-y-2 overflow-y-auto">
                    {membros.map(m => (
                        <div
                            key={m.id}
                            className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm"
                        >
                            <div>
                                <p className="font-semibold">{m.display_name}</p>
                                <p className="text-[11px] uppercase tracking-wider text-slate-300">
                                    {m.status === 'approved'
                                        ? 'Autorizado'
                                        : m.status === 'pending'
                                          ? 'Aguardando aprovação'
                                          : 'Removido'}
                                </p>
                            </div>
                            {m.status === 'pending' && (
                                <div className="flex gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => aprovarMutation.mutate({ id: m.id, status: 'approved' })}
                                        className="rounded-full bg-emerald-500/80 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                                    >
                                        Aceitar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => aprovarMutation.mutate({ id: m.id, status: 'banned' })}
                                        className="rounded-full bg-rose-500/80 px-3 py-1 text-xs font-bold text-white hover:bg-rose-400"
                                    >
                                        Recusar
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </HidefallModal>

            <SessionHistoryModal
                aberto={painelHistorico}
                onFechar={() => setPainelHistorico(false)}
                serverId={servidorAtual?.id ?? 'srv-familia-01'}
                nomeJogador="VOCÊ"
            />
        </main>
    );
}
