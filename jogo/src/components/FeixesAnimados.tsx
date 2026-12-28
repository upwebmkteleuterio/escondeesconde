interface FeixesAnimadosProps {
    variante: 'home' | 'lobby';
}

/**
 * Camada CSS ultra-leve que anima os feixes de energia (dourado e ciano)
 * sobre a arte de fundo, criando sensação de cena viva sem pesar no celular.
 */
export default function FeixesAnimados({ variante }: FeixesAnimadosProps) {
    const posOuro = variante === 'home' ? 'left-[26.2%]' : 'left-[38.6%]';
    const posCiano = variante === 'home' ? 'left-[70.4%]' : 'left-[59.2%]';

    return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {/* Feixe Dourado (Torre do Salve) */}
            <div className={`feixe-energia feixe-ouro ${posOuro}`}>
                <span className="feixe-fluxo" />
                <span className="feixe-faisca feixe-faisca-1" />
                <span className="feixe-faisca feixe-faisca-2" />
                <span className="feixe-faisca feixe-faisca-3" />
            </div>

            {/* Feixe Ciano (Abdução / Energia) */}
            <div className={`feixe-energia feixe-ciano ${posCiano}`}>
                <span className="feixe-fluxo" />
                <span className="feixe-faisca feixe-faisca-1" />
                <span className="feixe-faisca feixe-faisca-2" />
                <span className="feixe-faisca feixe-faisca-3" />
            </div>
        </div>
    );
}
