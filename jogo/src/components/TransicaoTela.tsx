import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useLocation, useNavigate, type NavigateOptions, type To } from 'react-router-dom';

type FaseTransicao = 'ocioso' | 'escurecendo' | 'aguardando_rota' | 'clareando';

interface TransicaoContextValue {
    navegar: (to: To, options?: NavigateOptions) => void;
    emTransicao: boolean;
}

const TransicaoTelaContext = createContext<TransicaoContextValue | null>(null);

/**
 * Curva cinematográfica de transição entre telas do HIDEFALL:
 * - Ao clicar, escurece imediatamente com curva fast-out / slow-finish
 *   (vai rápido de 100% para ~40% de visibilidade e pousa suavemente no preto total);
 * - Troca a rota no pico do preto e AGUARDA a nova rota realmente montar e pintar
 *   (useLocation + 2 frames) antes de abrir a cortina — nunca volta um flash da tela anterior!
 */
export function TransicaoTelaProvider({ children }: { children: ReactNode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [fase, setFase] = useState<FaseTransicao>('ocioso');
    const bloqueadoRef = useRef(false);
    const chaveRotaAnteriorRef = useRef('');
    const timersRef = useRef<number[]>([]);

    const chaveRotaAtual = `${location.pathname}${location.search}`;

    const limparTimers = useCallback(() => {
        for (const id of timersRef.current) window.clearTimeout(id);
        timersRef.current = [];
    }, []);

    useEffect(() => limparTimers, [limparTimers]);

    const abrirCortina = useCallback(() => {
        limparTimers();
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                setFase('clareando');
                const tFim = window.setTimeout(() => {
                    setFase('ocioso');
                    bloqueadoRef.current = false;
                }, 380);
                timersRef.current.push(tFim);
            });
        });
    }, [limparTimers]);

    // Assim que a nova rota realmente montou, abre a cortina suavemente
    useEffect(() => {
        if (fase === 'aguardando_rota' && chaveRotaAtual !== chaveRotaAnteriorRef.current) {
            abrirCortina();
        }
    }, [fase, chaveRotaAtual, abrirCortina]);

    const navegar = useCallback(
        (to: To, options?: NavigateOptions) => {
            if (bloqueadoRef.current) return;
            bloqueadoRef.current = true;
            chaveRotaAnteriorRef.current = chaveRotaAtual;
            limparTimers();
            setFase('escurecendo');

            const tTroca = window.setTimeout(() => {
                setFase('aguardando_rota');
                navigate(to, options);
                // Fallback de segurança caso o destino seja a própria rota atual
                const tSeguranca = window.setTimeout(() => {
                    abrirCortina();
                }, 900);
                timersRef.current.push(tSeguranca);
            }, 310);
            timersRef.current.push(tTroca);
        },
        [navigate, chaveRotaAtual, limparTimers, abrirCortina]
    );

    const cortinaFechada = fase === 'escurecendo' || fase === 'aguardando_rota';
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
                    opacity: cortinaFechada ? 1 : 0,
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
