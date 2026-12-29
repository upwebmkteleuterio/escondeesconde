import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import BotaoVoltar from '@/components/BotaoVoltar';
import FeixesAnimados from '@/components/FeixesAnimados';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { serversService } from '@/services/serversService';

/**
 * Tela de Seleção & Criação de Redes — HIDEFALL.
 * - Layout 16:9 compacto pensado para celular na horizontal (barra superior fina + cards lado a lado).
 * - Botões ENTRAR padronizados no mesmo estilo dourado da Tela Inicial (sem duas cores diferentes).
 * - Sem selos decorativos fora do banco, sem emojis, tag de código bem discreta.
 */
export default function ServersScreen() {
    const { navegar: navigate } = useNavegacaoCinematica();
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
            setFeedback('Digite um nome com pelo menos 2 letras.');
            return;
        }
        setFeedback(null);
        criarSalaMutation.mutate(limpo);
    }

    return (
        <main className="fixed inset-0 flex h-dvh w-full flex-col overflow-hidden bg-[#0b1021] text-white select-none">
            <img
                src="/app/img/hidefall-home-bg.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
            />
            <FeixesAnimados variante="home" />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b18]/72 via-[#090f22]/65 to-[#070b18]/90"
                aria-hidden="true"
            />

            <div className="relative z-10 mx-auto flex h-full w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-8 sm:py-5">
                {/* Barra superior super fina (1 única linha sem sobreposição em 844x390) */}
                <header className="flex shrink-0 flex-nowrap items-center justify-between gap-2.5 rounded-2xl border border-white/15 bg-[#0e162b]/84 px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.45)] sm:gap-4 sm:px-4 sm:py-2.5">
                    <div className="flex shrink-0 items-center gap-2.5">
                        <BotaoVoltar
                            onClick={() => navigate('/', { replace: true })}
                            ariaLabel="Voltar para a tela inicial"
                        />
                        <h1 className="whitespace-nowrap text-xs font-black uppercase tracking-[0.14em] text-white sm:text-base">
                            SELECIONAR REDE
                        </h1>
                    </div>

                    <form
                        onSubmit={aoBuscarPorCodigo}
                        className="flex min-w-0 flex-1 max-w-[290px] items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-2.5 py-1"
                    >
                        <input
                            type="text"
                            value={codigoBusca}
                            onChange={e => setCodigoBusca(e.target.value)}
                            placeholder="Código da rede"
                            className="min-w-0 flex-1 bg-transparent px-1 text-[11px] text-white placeholder-slate-400 outline-none sm:text-xs"
                        />
                        <button
                            type="submit"
                            className="shrink-0 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-100 transition hover:border-amber-300/60 hover:bg-amber-400/20 sm:text-xs"
                        >
                            Entrar
                        </button>
                    </form>

                    <button
                        type="button"
                        onClick={() => {
                            setFeedback(null);
                            setModalCriar(true);
                        }}
                        className="shrink-0 whitespace-nowrap rounded-full border border-amber-200/80 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#1a1205] shadow-[0_4px_16px_rgba(251,191,36,0.35)] transition hover:brightness-105 active:scale-95 sm:px-5 sm:py-2 sm:text-xs"
                    >
                        + Criar Rede
                    </button>
                </header>

                {feedback && (
                    <div
                        role="alert"
                        className="shrink-0 rounded-xl border border-rose-400/45 bg-rose-500/15 px-3.5 py-1.5 text-center text-[11px] font-semibold text-rose-200"
                    >
                        {feedback}
                    </div>
                )}

                {/* Grade horizontal de redes (2 colunas — cabe limpa na tela sem rolagem!) */}
                <section
                    aria-label="Redes disponíveis"
                    className="my-auto grid min-h-0 flex-1 grid-cols-2 content-center gap-3 overflow-y-auto py-1 sm:gap-5"
                >
                    {isLoading ? (
                        <div className="col-span-full rounded-2xl border border-white/10 bg-[#0e162b]/75 p-5 text-center text-xs text-slate-300">
                            Carregando redes…
                        </div>
                    ) : (
                        servidores.map(srv => (
                            <article
                                key={srv.id}
                                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-[#0e162b]/82 px-4 py-3.5 shadow-[0_12px_34px_rgba(0,0,0,0.45)] transition hover:border-amber-300/50 sm:gap-5 sm:px-6 sm:py-5"
                            >
                                <div className="min-w-0">
                                    <h2 className="truncate text-sm font-black uppercase tracking-[0.06em] text-amber-200 sm:text-lg">
                                        {srv.name}
                                    </h2>
                                    <p className="mt-0.5 font-mono text-[10px] tracking-wider text-slate-400 sm:text-[11px]">
                                        #{srv.invite_code}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 sm:pt-3.5">
                                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200 sm:text-sm">
                                        <span
                                            aria-hidden="true"
                                            className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                                        />
                                        <span>4/4</span>
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate(`/lobby?servidor=${encodeURIComponent(srv.id)}`, {
                                                replace: true,
                                            })
                                        }
                                        className="hf-pill-gold !w-auto !px-4 !py-1.5 !text-[11px] sm:!px-6 sm:!py-2 sm:!text-xs"
                                    >
                                        ENTRAR
                                    </button>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            </div>

            {/* Modal compacto Criar Nova Rede */}
            {modalCriar && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a16]/80 p-4"
                    onClick={() => setModalCriar(false)}
                >
                    <form
                        onSubmit={aoCriarSala}
                        onClick={e => e.stopPropagation()}
                        className="w-full max-w-sm rounded-2xl border border-amber-300/35 bg-[#10182b] p-5 shadow-2xl"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-black uppercase tracking-wider text-white">
                                Criar Nova Rede
                            </h2>
                            <button
                                type="button"
                                aria-label="Fechar"
                                onClick={() => setModalCriar(false)}
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm text-white hover:bg-white/20"
                            >
                                ×
                            </button>
                        </div>
                        <input
                            type="text"
                            autoFocus
                            value={nomeNovaSala}
                            onChange={e => setNomeNovaSala(e.target.value)}
                            placeholder="Nome da rede (ex.: Turma do Sábado)"
                            className="mb-4 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-amber-300/70 sm:text-sm"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setModalCriar(false)}
                                className="hf-pill !w-auto !px-4 !py-1.5 !text-xs"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={criarSalaMutation.isPending}
                                className="hf-pill-gold !w-auto !px-5 !py-1.5 !text-xs disabled:opacity-50"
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
