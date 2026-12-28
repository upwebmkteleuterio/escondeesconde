import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FeixesAnimados from '@/components/FeixesAnimados';
import { useUiStore, type QualidadeGrafica } from '@/store/useUiStore';

const OPCOES_QUALIDADE: { id: QualidadeGrafica; label: string }[] = [
    { id: 'leve', label: 'Leve' },
    { id: 'padrao', label: 'Equilibrado' },
    { id: 'alta', label: 'Alto' },
];

export default function HomeScreen() {
    const navigate = useNavigate();
    const [opcoesAbertas, setOpcoesAbertas] = useState(false);
    const qualidade = useUiStore(s => s.qualidadeGrafica);
    const definirQualidade = useUiStore(s => s.definirQualidadeGrafica);

    return (
        <main className="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-[#0b1021] text-white select-none">
            <img
                src="/app/img/hidefall-home-bg.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <FeixesAnimados variante="home" />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b18]/45 via-transparent to-[#070b18]/55"
                aria-hidden="true"
            />

            <div className="relative z-10 -mt-10 flex flex-col items-center px-4 sm:-mt-14">
                <h1 className="logo-hidefall mb-8 text-center font-black tracking-[0.06em] text-white sm:mb-10">
                    HIDEFALL
                </h1>

                <nav className="flex w-[250px] flex-col gap-3 sm:w-[276px]" aria-label="Menu principal">
                    <button
                        type="button"
                        onClick={() => navigate('/lobby')}
                        className="hf-pill-gold"
                    >
                        <span className="hf-dot" aria-hidden="true" />
                        <span>Jogar</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate('/personagem')}
                        className="hf-pill"
                    >
                        Personagem
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate('/lobby?painel=servidores')}
                        className="hf-pill"
                    >
                        Servidores
                    </button>

                    <button
                        type="button"
                        onClick={() => setOpcoesAbertas(true)}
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
        </main>
    );
}
