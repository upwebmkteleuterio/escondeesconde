import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import FeixesAnimados from '@/components/FeixesAnimados';
import { serversService } from '@/services/serversService';

/**
 * Tela de Seleção & Criação de Redes (Salas) — HIDEFALL (Bloco 2C).
 * Fluxo profissional: Tela Inicial -> Selecionar Rede -> Lobby -> Partida.
 * 100% desacoplada via `serversService` (pronta para trocar localStorage pelo Supabase).
 */
export default function ServersScreen() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [codigoBusca, setCodigoBusca] = useState('');
    const [nomeNovaSala, setNomeNovaSala] = useState('');
    const [modalCriar, setModalCriar] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const { data: servidores = [], isLoading } = useQuery({
        queryKey: ['servers'],
        queryFn: () => serversService.getAll(),
    });

    const criarSalaMutation = useMutation({
        mutationFn: (nome: string) => serversService.create(nome, 'user-voce', 'Você'),
        onSuccess: nova => {
            queryClient.invalidateQueries({ queryKey: ['servers'] });
            setModalCriar(false);
            setNomeNovaSala('');
            navigate(`/lobby?servidor=${encodeURIComponent(nova.id)}`, { replace: true });
        },
    });

    async function aoBuscarPorCodigo(e: React.FormEvent) {
        e.preventDefault();
        const limpo = codigoBusca.trim();
        if (!limpo) return;
        setFeedback(null);
        const encontrada = await serversService.findByInviteCode(limpo);
        if (!encontrada) {
            setFeedback(`Nenhuma rede encontrada com o código "${limpo.toUpperCase()}".`);
            return;
        }
        navigate(`/lobby?servidor=${encodeURIComponent(encontrada.id)}`, { replace: true });
    }

    function aoCriarSala(e: React.FormEvent) {
        e.preventDefault();
        const limpo = nomeNovaSala.trim();
        if (limpo.length < 2) {
            setFeedback('Digite um nome com pelo menos 2 letras para a nova rede.');
            return;
        }
        setFeedback(null);
        criarSalaMutation.mutate(limpo);
    }

    return (
        <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#0b1021] text-white select-none">
            <img
                src="/app/img/hidefall-home-bg.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
            />
            <FeixesAnimados variante="home" />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b18]/75 via-[#090f22]/70 to-[#070b18]/92"
                aria-hidden="true"
            />

            {/* Topo */}
            <header className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-8 sm:pt-6">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        aria-label="Voltar para a tela inicial"
                        onClick={() => navigate('/', { replace: true })}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-lg text-white transition hover:bg-white/20"
                    >
                        ←
                    </button>
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">
                            HIDEFALL · Multijogador &amp; Bots
                        </p>
                        <h1 className="text-lg font-black tracking-wide text-white sm:text-2xl">
                            Selecionar Rede
                        </h1>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setFeedback(null);
                        setModalCriar(true);
                    }}
                    className="hf-pill-gold !w-auto !px-4 !py-2 !text-xs sm:!px-5 sm:!py-2.5 sm:!text-sm"
                >
                    + Criar Rede
                </button>
            </header>

            {/* Área rolável principal */}
            <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6 sm:px-8">
                {/* Busca rápida por código */}
                <form
                    onSubmit={aoBuscarPorCodigo}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#0e162b]/85 p-3"
                >
                    <input
                        type="text"
                        value={codigoBusca}
                        onChange={e => setCodigoBusca(e.target.value)}
                        placeholder="Digite o código da rede (ex.: FAM-2026)"
                        className="min-w-[180px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 text-sm text-white placeholder-slate-400 outline-none focus:border-amber-300/70"
                    />
                    <button
                        type="submit"
                        className="rounded-xl border border-amber-300/60 bg-amber-400/20 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-100 transition hover:bg-amber-400/30 sm:text-sm"
                    >
                        Entrar por Código
                    </button>
                </form>

                {feedback && (
                    <div
                        role="alert"
                        className="rounded-2xl border border-rose-400/45 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200"
                    >
                        {feedback}
                    </div>
                )}

                {/* Lista de Redes */}
                <section aria-label="Redes disponíveis" className="grid gap-3 sm:grid-cols-2">
                    {isLoading ? (
                        <div className="col-span-full rounded-3xl border border-white/10 bg-white/5 p-6 text-center text-sm text-slate-300">
                            Carregando redes…
                        </div>
                    ) : (
                        servidores.map((srv, idx) => (
                            <article
                                key={srv.id}
                                className="flex flex-col justify-between gap-4 rounded-3xl border border-white/15 bg-[#0e162b]/85 p-5 shadow-xl transition hover:border-amber-300/50"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                                            ● Online · Bots Prontos
                                        </span>
                                        <span className="font-mono text-xs font-bold tracking-wider text-amber-200">
                                            #{srv.invite_code}
                                        </span>
                                    </div>
                                    <h2 className="mt-2.5 text-base font-extrabold tracking-wide text-white sm:text-lg">
                                        {srv.name}
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-300">
                                        {idx === 0
                                            ? 'Sala principal com 3 bots humanizados (Bruno, Maya e Leo) prontos para jogar.'
                                            : 'Rede privada pronta para reunir família, amigos ou testar com bots.'}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                                    <span className="text-xs font-semibold text-slate-300">
                                        👥 4/4 no Lobby
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate(`/lobby?servidor=${encodeURIComponent(srv.id)}`, {
                                                replace: true,
                                            })
                                        }
                                        className="rounded-full border border-amber-300/75 bg-amber-400/20 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-100 transition hover:bg-amber-400/35"
                                    >
                                        Entrar no Lobby →
                                    </button>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            </div>

            {/* Modal Criar Nova Rede */}
            {modalCriar && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a16]/80 p-4"
                    onClick={() => setModalCriar(false)}
                >
                    <form
                        onSubmit={aoCriarSala}
                        onClick={e => e.stopPropagation()}
                        className="w-full max-w-sm rounded-3xl border border-amber-300/30 bg-[#10182b] p-6 shadow-2xl"
                    >
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-extrabold text-white">Criar Nova Rede</h2>
                            <button
                                type="button"
                                aria-label="Fechar"
                                onClick={() => setModalCriar(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                            >
                                ×
                            </button>
                        </div>
                        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">
                            Nome da Rede
                        </label>
                        <input
                            type="text"
                            autoFocus
                            value={nomeNovaSala}
                            onChange={e => setNomeNovaSala(e.target.value)}
                            placeholder="Ex.: Turma do Sábado"
                            className="mb-4 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-amber-300/70"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setModalCriar(false)}
                                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/10"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={criarSalaMutation.isPending}
                                className="rounded-full border border-amber-300/75 bg-amber-400/25 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-100 hover:bg-amber-400/40 disabled:opacity-50"
                            >
                                {criarSalaMutation.isPending ? 'Criando…' : 'Criar e Entrar'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </main>
    );
}
