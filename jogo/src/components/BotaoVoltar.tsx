interface BotaoVoltarProps {
    onClick: () => void;
    ariaLabel?: string;
    className?: string;
}

/**
 * Botão de Voltar padrão do HIDEFALL — estilo chevron duplo dourado/crepuscular
 * aprovado pelo usuário para padronizar todas as telas navegáveis.
 */
export default function BotaoVoltar({
    onClick,
    ariaLabel = 'Voltar',
    className = '',
}: BotaoVoltarProps) {
    return (
        <button
            type="button"
            aria-label={ariaLabel}
            onClick={onClick}
            className={`group flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0e162b]/75 text-amber-300 shadow-[0_4px_14px_rgba(0,0,0,0.4)] transition hover:border-amber-300/65 hover:bg-amber-400/15 hover:text-amber-200 active:scale-95 ${className}`}
        >
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="transition-transform group-hover:-translate-x-0.5"
            >
                <path
                    d="M11 17L6 12L11 7"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M18 17L13 12L18 7"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.72"
                />
            </svg>
        </button>
    );
}
