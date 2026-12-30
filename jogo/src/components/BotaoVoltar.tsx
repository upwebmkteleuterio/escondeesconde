import { useId } from 'react';
import { audioEngine } from '@/game/audio/audioEngine';

interface BotaoVoltarProps {
    onClick: () => void;
    ariaLabel?: string;
    className?: string;
}

/**
 * Botão de Voltar padrão do HIDEFALL — réplica fiel da seta dupla dourada
 * (seta externa fina + seta interna menor luminosa + brilho ambiente dourado suave,
 * sem círculo nem borda) aprovada pelo usuário.
 */
export default function BotaoVoltar({
    onClick,
    ariaLabel = 'Voltar',
    className = '',
}: BotaoVoltarProps) {
    const uid = useId().replace(/:/g, '');
    const outerGradId = `hf-back-outer-${uid}`;
    const innerGradId = `hf-back-inner-${uid}`;
    const glowId = `hf-back-glow-${uid}`;

    return (
        <button
            type="button"
            aria-label={ariaLabel}
            onClick={() => {
                audioEngine.tocarUiFechar();
                onClick();
            }}
            className={`group relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent transition-transform duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${className}`}
        >
            {/* Iluminação ambiente dourada suave de fundo */}
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200 opacity-90 group-hover:opacity-100"
                style={{
                    background:
                        'radial-gradient(circle at 52% 50%, rgba(252, 212, 122, 0.34) 0%, rgba(242, 184, 86, 0.14) 44%, rgba(242, 184, 86, 0) 74%)',
                }}
            />

            <svg
                width="26"
                height="26"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
                className="relative z-10 overflow-visible transition-transform duration-150 group-hover:-translate-x-0.5"
                style={{
                    filter: 'drop-shadow(0 0 5px rgba(252, 208, 114, 0.55))',
                }}
            >
                <defs>
                    <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FDE5A0" stopOpacity="0.45" />
                        <stop offset="55%" stopColor="#E9B45A" stopOpacity="0.14" />
                        <stop offset="100%" stopColor="#E9B45A" stopOpacity="0" />
                    </radialGradient>

                    {/* Seta maior externa fina: mais luminosa na ponta e esmaecendo nas extremidades */}
                    <linearGradient id={outerGradId} x1="7" y1="14" x2="19" y2="14" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FDE8AE" stopOpacity="1" />
                        <stop offset="55%" stopColor="#DFB874" stopOpacity="0.92" />
                        <stop offset="100%" stopColor="#A98552" stopOpacity="0.55" />
                    </linearGradient>

                    {/* Seta menor interna cheia e luminosa */}
                    <linearGradient id={innerGradId} x1="13" y1="14" x2="20" y2="14" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFF2C2" />
                        <stop offset="100%" stopColor="#F1BD63" />
                    </linearGradient>
                </defs>

                {/* Halo central bem sutil colado no ícone */}
                <circle cx="14.5" cy="14" r="11" fill={`url(#${glowId})`} />

                {/* Seta maior externa fina (<) */}
                <path
                    d="M17.2 6.2L9.2 14L17.2 21.8"
                    stroke={`url(#${outerGradId})`}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="miter"
                />

                {/* Seta menor interna luminosa encaixada dentro da externa */}
                <path
                    d="M18.1 10.1L13.7 14L18.1 17.9L16.8 14L18.1 10.1Z"
                    fill={`url(#${innerGradId})`}
                />
            </svg>
        </button>
    );
}

