import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

type FaseTransicao = 'ocioso' | 'escurecendo' | 'clareando';

interface TransicaoContextValue {
    navegar: (to: To, options?: NavigateOptions) => void;
    emTransicao: boolean;
}

const TransicaoTelaContext = createContext<TransicaoContextValue | null>(null);

/**
 * Curva cinematográfica de transição entre telas do HIDEFALL:
 * - Ao clicar, escurece imediatamente com curva fast-out / slow-finish
 *   (vai rápido de 100% para ~40% de visibilidade e pousa suavemente no preto total);
 * - Troca a rota no pico do preto e revela a nova tela com abertura suave.
 */
export function TransicaoTelaProvider({ children }: { children: ReactNode }) {
    const navigate = useNavigate();
    const [fase, setFase] = useState<FaseTransicao>('ocioso');
    const bloqueadoRef = useRef(false);
    const timersRef = useRef<number[]>([]);

    const limparTimers = useCallback(() => {
        for (const id of timersRef.current) window.clearTimeout(id);
        timersRef.current = [];
    }, []);

    useEffect(() => limparTimers, [limparTimers]);

    const navegar = useCallback(
        (to: To, options?: NavigateOptions) => {
            if (bloqueadoRef.current) return;
            bloqueadoRef.current = true;
            limparTimers();
            setFase('escurecendo');

            const tTroca = window.setTimeout(() => {
                navigate(to, options);
                const tAbrir = window.setTimeout(() => {
                    setFase('clareando');
                    const tFim = window.setTimeout(() => {
                        setFase('ocioso');
                        bloqueadoRef.current = false;
                    }, 380);
                    timersRef.current.push(tFim);
                }, 60);
                timersRef.current.push(tAbrir);
            }, 310);
            timersRef.current.push(tTroca);
        },
        [navigate, limparTimers]
    );

    const visivel = fase === 'escurecendo';
    const estiloTransicao =
        fase === 'escurecendo'
            ? 'opacity 310ms cubic-bezier(0.16, 1, 0.3, 1)'
            : fase === 'clareando'
              ? 'opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none';

    return (
        <TransicaoTelaContext.Provider value={{ navegar, emTransicao: fase !== 'ocioso' }}>
            {children}
            <div
                aria-hidden="true"
                className={`fixed inset-0 z-[9999] bg-[#040711] ${
                    fase === 'ocioso' ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
                style={{
                    opacity: visivel ? 1 : 0,
                    transition: estiloTransicao,
                    willChange: 'opacity',
                }}
            />
        </TransicaoTelaContext.Provider>
    );
}

export function useNavegacaoCinematica() {
    const ctx = useContext(TransicaoTelaContext);
    const fallbackNavigate = useNavigate();
    if (!ctx) {
        return {
            navegar: (to: To, options?: NavigateOptions) => fallbackNavigate(to, options),
            emTransicao: false,
        };
    }
    return ctx;
}
