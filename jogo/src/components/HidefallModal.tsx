import { useCallback, useEffect, type ReactNode } from 'react';
import { audioEngine } from '@/game/audio/audioEngine';

export interface HidefallModalProps {
    aberto: boolean;
    onFechar: () => void;
    titulo?: string;
    subtitulo?: string;
    mostrarMarcaTopo?: boolean;
    mostrarBotaoFechar?: boolean;
    larguraMaxima?: 'sm' | 'md' | 'lg';
    zIndexClass?: string;
    children: ReactNode;
    rodape?: ReactNode;
}

const LARGURAS: Record<NonNullable<HidefallModalProps['larguraMaxima']>, string> = {
    sm: 'max-w-[400px]',
    md: 'max-w-[560px]',
    lg: 'max-w-[680px]',
};

/**
 * Modal padrão reutilizável do HIDEFALL.
 * Segue 100% a identidade visual aprovada (azul-marinho profundo + moldura metálica dourada
 * com cantos chanfrados, aba opcional "HIDEFALL" no topo e layout responsivo para celular horizontal).
 */
export default function HidefallModal({
    aberto,
    onFechar,
    titulo,
    subtitulo,
    mostrarMarcaTopo = false,
    mostrarBotaoFechar = true,
    larguraMaxima = 'md',
    zIndexClass = 'z-50',
    children,
    rodape,
}: HidefallModalProps) {
    const fecharComSom = useCallback(() => {
        audioEngine.tocarUiFechar();
        onFechar();
    }, [onFechar]);

    useEffect(() => {
        if (!aberto) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') fecharComSom();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [aberto, fecharComSom]);

    if (!aberto) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            onClick={fecharComSom}
            className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#050914]/78 px-3 pt-5 pb-3 text-white backdrop-blur-md sm:p-5`}
        >
            <div
                onClick={e => e.stopPropagation()}
                className={`relative w-full ${LARGURAS[larguraMaxima]} max-h-[84dvh] sm:max-h-[88dvh] flex flex-col rounded-[22px] border border-[#f5c451]/65 bg-gradient-to-b from-[#111b36]/96 via-[#0c1429]/97 to-[#080d1c]/98 shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_28px_rgba(245,196,81,0.16)]`}
            >
                {/* Linha interna dourada delicada (efeito moldura dupla) */}
                <div className="pointer-events-none absolute inset-[5px] rounded-[17px] border border-[#ffe58f]/22" />

                {/* Cantos decorativos metálicos dourados */}
                <span className="pointer-events-none absolute -top-[1px] -left-[1px] h-4 w-4 rounded-tl-[22px] border-t-2 border-l-2 border-[#ffe58f]" />
                <span className="pointer-events-none absolute -top-[1px] -right-[1px] h-4 w-4 rounded-tr-[22px] border-t-2 border-r-2 border-[#ffe58f]" />
                <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-4 w-4 rounded-bl-[22px] border-b-2 border-l-2 border-[#ffe58f]" />
                <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-4 w-4 rounded-br-[22px] border-b-2 border-r-2 border-[#ffe58f]" />

                {/* Aba opcional "HIDEFALL" no topo central */}
                {mostrarMarcaTopo && (
                    <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 rounded-full border border-[#f5c451]/70 bg-[#0d162c] px-3.5 py-0.5 text-[9px] font-extrabold tracking-[0.24em] text-[#ffe58f] shadow-[0_4px_14px_rgba(0,0,0,0.6)] sm:-top-3.5 sm:px-4 sm:text-[10px]">
                        HIDEFALL
                    </div>
                )}

                {/* Cabeçalho */}
                {titulo ? (
                    <div
                        className={`relative shrink-0 flex items-center justify-center border-b border-[#f5c451]/18 px-5 ${
                            mostrarMarcaTopo ? 'pt-4 pb-2 sm:pt-5 sm:pb-2.5' : 'pt-3.5 pb-2 sm:pt-4 sm:pb-2.5'
                        }`}
                    >
                        <div className="text-center">
                            <h2 className="bg-gradient-to-b from-[#fff2c2] via-[#f5c451] to-[#c9871d] bg-clip-text text-base font-black uppercase tracking-[0.12em] text-transparent sm:text-xl">
                                {titulo}
                            </h2>
                            {subtitulo && (
                                <p className="mt-0.5 text-[11px] text-slate-300">{subtitulo}</p>
                            )}
                        </div>
                        {mostrarBotaoFechar && (
                            <button
                                type="button"
                                aria-label="Fechar"
                                onClick={fecharComSom}
                                className="absolute right-4 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-[#f5c451]/45 bg-[#121d3a]/90 text-sm font-bold text-[#ffe58f] transition hover:border-[#ffe58f] hover:bg-[#1c2b52] active:scale-95"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                ) : (
                    mostrarBotaoFechar && (
                        <button
                            type="button"
                            aria-label="Fechar"
                            onClick={fecharComSom}
                            className="absolute right-2.5 top-2.5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-[#f5c451]/45 bg-[#121d3a]/92 text-xs font-bold text-[#ffe58f] transition hover:border-[#ffe58f] hover:bg-[#1c2b52] active:scale-95"
                        >
                            ✕
                        </button>
                    )
                )}

                {/* Conteúdo rolável para caber sempre no celular na horizontal */}
                <div className={`relative min-h-0 touch-pan-y overflow-y-auto overscroll-contain px-4 ${titulo ? 'py-3.5 sm:px-6 sm:py-4' : 'pt-4 pb-3.5 sm:px-5 sm:pt-4.5 sm:pb-4'}`}>
                    {children}
                </div>

                {/* Rodapé opcional */}
                {rodape && (
                    <div className="relative flex shrink-0 items-center justify-between gap-3 border-t border-[#f5c451]/15 px-5 py-3 sm:px-6">
                        {rodape}
                    </div>
                )}
            </div>
        </div>
    );
}
