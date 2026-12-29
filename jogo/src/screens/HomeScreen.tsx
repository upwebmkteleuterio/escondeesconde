import { useEffect, useState } from 'react';
import FeixesAnimados from '@/components/FeixesAnimados';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useUiStore, type QualidadeGrafica } from '@/store/useUiStore';

const OPCOES_QUALIDADE: { id: QualidadeGrafica; label: string }[] = [
    { id: 'leve', label: 'Leve' },
    { id: 'padrao', label: 'Equilibrado' },
    { id: 'alta', label: 'Alto' },
];

export default function HomeScreen() {
    const { navegar } = useNavegacaoCinematica();
    const [opcoesAbertas, setOpcoesAbertas] = useState(false);
    const [ajudaPwa, setAjudaPwa] = useState(false);
    const [cenaPronta, setCenaPronta] = useState(false);
    const qualidade = useUiStore(s => s.qualidadeGrafica);
    const definirQualidade = useUiStore(s => s.definirQualidadeGrafica);
    const { jaInstalado, ehIos, instalar } = usePwaInstall();

    // Aguarda a imagem de fundo decodificar completamente antes de abrir o véu preto e animar os botões em cascata
    useEffect(() => {
        let ativo = true;
        const revelar = () => {
            if (!ativo) return;
            requestAnimationFrame(() => {
                if (ativo) setCenaPronta(true);
            });
        };
        const img = new Image();
        img.src = '/app/img/hidefall-home-bg.webp';
        if (img.complete) {
            if (typeof img.decode === 'function') {
                img.decode().then(revelar, revelar);
            } else {
                revelar();
            }
        } else {
            img.onload = () => {
                if (typeof img.decode === 'function') {
                    img.decode().then(revelar, revelar);
                } else {
                    revelar();
                }
            };
            img.onerror = revelar;
        }
        const fallbackTimer = window.setTimeout(revelar, 1400);
        return () => {
            ativo = false;
            window.clearTimeout(fallbackTimer);
        };
    }, []);

    async function aoClicarBaixar() {
        const res = await instalar();
        if (res === 'manual') setAjudaPwa(true);
    }

    function aoClicarJogar() {
        navegar('/servidores', { replace: true });
    }

    const estiloCascata = (delayMs: number) => ({
        opacity: cenaPronta ? 1 : 0,
        transform: cenaPronta ? 'translateY(0)' : 'translateY(14px)',
        transition: `opacity 460ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 500ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
    });

    return (
        <main className="fixed inset-0 flex h-full w-full items-center justify-center overflow-hidden bg-[#040711] text-white select-none">
            <img
                src="/app/img/hidefall-home-bg.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out"
                style={{ transform: cenaPronta ? 'scale(1)' : 'scale(1.03)' }}
            />
            <FeixesAnimados variante="home" />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b18]/45 via-transparent to-[#070b18]/55"
                aria-hidden="true"
            />

            {/* Véu preto de abertura: só abre depois que o fundo + efeitos carregaram */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-40 bg-[#040711]"
                style={{
                    opacity: cenaPronta ? 0 : 1,
                    transition: 'opacity 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
            />

            {/* Botão discreto de instalação PWA (some automaticamente quando já está no app instalado) */}
            {!jaInstalado && (
                <button
                    type="button"
                    onClick={aoClicarBaixar}
                    style={estiloCascata(620)}
                    className="absolute right-4 top-4 z-20 inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-900/55 px-4 py-2 text-xs font-semibold tracking-wide text-slate-100 shadow-lg backdrop-blur-md transition hover:border-amber-300/70 hover:bg-slate-800/75 sm:right-6 sm:top-6 sm:text-sm"
                >
                    <span aria-hidden="true" className="text-amber-300">⬇</span>
                    <span>Baixar App</span>
                </button>
            )}

            <div className="hf-home-stack relative z-10 -mt-10 flex flex-col items-center px-4 sm:-mt-14">
                <h1
                    style={estiloCascata(180)}
                    className="logo-hidefall hf-home-logo mb-8 text-center font-black tracking-[0.06em] text-white sm:mb-10"
                >
                    HIDEFALL
                </h1>

                <nav className="hf-home-nav flex w-[250px] flex-col gap-3 sm:w-[276px]" aria-label="Menu principal">
                    <button
                        type="button"
                        onClick={aoClicarJogar}
                        style={estiloCascata(320)}
                        className="hf-pill-gold"
                    >
                        <span className="hf-dot" aria-hidden="true" />
                        <span>Jogar</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => navegar('/personagem')}
                        style={estiloCascata(420)}
                        className="hf-pill"
                    >
                        Personagem
                    </button>

                    <button
                        type="button"
                        onClick={() => navegar('/servidores', { replace: true })}
                        style={estiloCascata(520)}
                        className="hf-pill"
                    >
                        Servidores
                    </button>

                    <button
                        type="button"
                        onClick={() => setOpcoesAbertas(true)}
                        style={estiloCascata(620)}
                        className="hf-pill"
                    >
                        Opções
                    </button>
                </nav>
            </div>

            {opcoesAbertas && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a16]/70 p-4 backdrop-blur-sm"
                    onClick={() => setOpcoesAbertas(false)}
                >
                    <div
                        className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#10182b]/90 p-6 text-white shadow-2xl backdrop-blur-xl"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-lg font-bold tracking-wide">Opções</h2>
                            <button
                                type="button"
                                aria-label="Fechar opções"
                                onClick={() => setOpcoesAbertas(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
                            >
                                ×
                            </button>
                        </div>

                        <div className="mb-5">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-300">
                                Qualidade gráfica
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                                {OPCOES_QUALIDADE.map(op => (
                                    <button
                                        key={op.id}
                                        type="button"
                                        onClick={() => definirQualidade(op.id)}
                                        className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                                            qualidade === op.id
                                                ? 'border-amber-300/80 bg-amber-400/25 text-amber-100'
                                                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="border-t border-white/10 pt-4">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-300">
                                Laboratório 3D
                            </p>
                            <div className="flex flex-col gap-2">
                                <button
                                    type="button"
                                    onClick={() => navegar('/regras')}
                                    className="rounded-full border border-amber-300/50 bg-amber-400/15 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/25"
                                >
                                    📋 Regras &amp; Blueprint do Jogo
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if ('serviceWorker' in navigator) {
                                            navigator.serviceWorker
                                                .getRegistration()
                                                .then(r => r?.update())
                                                .finally(() => window.location.reload());
                                        } else {
                                            window.location.reload();
                                        }
                                    }}
                                    className="rounded-full border border-sky-300/45 bg-sky-400/15 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-400/25"
                                >
                                    🔄 Atualizar Jogo (Puxar nova versão)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate('/playground')}
                                    className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/15"
                                >
                                    Abrir Playground
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate('/zoo')}
                                    className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/15"
                                >
                                    Abrir Asset Zoo (Elementos)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {ajudaPwa && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a16]/75 p-4 backdrop-blur-sm"
                    onClick={() => setAjudaPwa(false)}
                >
                    <div
                        className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#10182b]/95 p-6 text-white shadow-2xl backdrop-blur-xl"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-lg font-bold">Instalar HIDEFALL</h2>
                            <button
                                type="button"
                                aria-label="Fechar"
                                onClick={() => setAjudaPwa(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 hover:bg-white/20"
                            >
                                ×
                            </button>
                        </div>
                        <p className="mb-4 text-sm text-slate-300">
                            {ehIos
                                ? 'No Safari do iPhone/iPad: toque no botão Compartilhar (↑) e escolha "Adicionar à Tela de Início".'
                                : 'No Chrome do Android: toque nos 3 pontinhos (⋮) no topo do navegador e escolha "Instalar aplicativo" para abrir sempre em tela cheia na horizontal.'}
                        </p>
                        <button
                            type="button"
                            onClick={() => setAjudaPwa(false)}
                            className="hf-pill-gold w-full"
                        >
                            Entendi
                        </button>
                    </div>
                </div>
            )}
        </main>
    );
}
