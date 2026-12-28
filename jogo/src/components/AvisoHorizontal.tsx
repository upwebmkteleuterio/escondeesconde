import { useEffect, useState } from 'react';
import { travarHorizontalETelaCheia } from '@/hooks/usePwaInstall';

/**
 * Em celulares segurados em pé (retrato), convida o jogador a girar para a horizontal
 * para ter a experiência de tela cheia correta do HIDEFALL.
 */
export default function AvisoHorizontal() {
    const [emPeNoCelular, setEmPeNoCelular] = useState(false);
    const [dispensado, setDispensado] = useState(false);

    useEffect(() => {
        const checar = () => {
            const touch = window.matchMedia('(pointer: coarse)').matches;
            const retrato = window.innerHeight > window.innerWidth && window.innerWidth < 760;
            setEmPeNoCelular(touch && retrato);
            if (!retrato) setDispensado(false);
        };
        checar();
        window.addEventListener('resize', checar);
        window.addEventListener('orientationchange', checar);
        return () => {
            window.removeEventListener('resize', checar);
            window.removeEventListener('orientationchange', checar);
        };
    }, []);

    if (!emPeNoCelular || dispensado) return null;

    return (
        <div
            role="dialog"
            aria-label="Gire o celular para a horizontal"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080d1d]/95 p-6 text-center text-white backdrop-blur-md"
        >
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/15 text-3xl shadow-[0_0_28px_rgba(251,191,36,0.28)]">
                📱
            </div>
            <h2 className="mb-2 text-xl font-extrabold tracking-wide">Gire o celular para jogar</h2>
            <p className="mb-6 max-w-xs text-sm text-slate-300">
                O <strong>HIDEFALL</strong> foi feito para tela cheia na horizontal.
            </p>
            <button
                type="button"
                onClick={async () => {
                    await travarHorizontalETelaCheia();
                    setDispensado(true);
                }}
                className="hf-pill-gold mb-3 min-w-[220px]"
            >
                <span className="hf-dot" aria-hidden="true" />
                <span>Tela cheia horizontal</span>
            </button>
            <button
                type="button"
                onClick={() => setDispensado(true)}
                className="text-xs font-medium text-slate-400 underline underline-offset-4 hover:text-slate-200"
            >
                Continuar em pé por enquanto
            </button>
        </div>
    );
}
