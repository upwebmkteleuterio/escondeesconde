import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Menu from '@/components/Menu';
import AvisoHorizontal from '@/components/AvisoHorizontal';
import { TransicaoTelaProvider } from '@/components/TransicaoTela';
import HomeScreen from '@/screens/HomeScreen';
import ServersScreen from '@/screens/ServersScreen';
import LobbyScreen from '@/screens/LobbyScreen';
import ResultScreen from '@/screens/ResultScreen';
import { inicializarPwa } from '@/hooks/usePwaInstall';
import { useUiStore } from '@/store/useUiStore';
import type { CoresPersonagem } from '@/types';
import {
    lerCores,
    salvarCores,
    lerPersonagem,
    salvarPersonagem,
} from '../../lia-preview/movimento/personagens/personalizacao.js';
import './estilo.css';

inicializarPwa();

// Se um novo deploy na Vercel mudar o hash dos arquivos enquanto o PWA estava aberto, recarrega limpo (zero tela preta)
window.addEventListener('vite:preloadError', event => {
    event.preventDefault();
    window.location.reload();
});

// Verifica atualizações do PWA sempre que o jogador volta para o aplicativo
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {});
    }
});

// Carregamento lazy resiliente: se o arquivo mudou de hash num deploy novo, recarrega limpo 1 vez (zero tela preta)
function lazySeguro<T extends React.ComponentType<any>>(factory: () => Promise<{ default: T }>) {
    return lazy(() =>
        factory().catch(err => {
            const chave = 'hidefall.reload_chunk';
            try {
                if (sessionStorage.getItem(chave) !== '1') {
                    sessionStorage.setItem(chave, '1');
                    window.location.reload();
                }
            } catch {
                window.location.reload();
            }
            throw err;
        })
    );
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { erro: boolean }> {
    state = { erro: false };

    static getDerivedStateFromError() {
        return { erro: true };
    }

    componentDidCatch(error: unknown) {
        console.error('Erro recuperável na tela do HIDEFALL:', error);
    }

    render() {
        if (this.state.erro) {
            return (
                <div className="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-[#0b1021] p-6 text-center text-white">
                    <span className="logo-hidefall text-4xl font-black tracking-[0.12em]">HIDEFALL</span>
                    <p className="max-w-sm text-sm text-slate-300">
                        Uma nova versão foi publicada ou a tela precisou ser reiniciada.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            window.location.hash = '#/';
                            window.location.reload();
                        }}
                        className="rounded-full border border-amber-300/70 bg-amber-400/20 px-6 py-2.5 text-sm font-bold text-amber-100"
                    >
                        🔄 Recarregar Jogo
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

const Personagem = lazySeguro(() => import('@/screens/Personagem'));
const Playground = lazySeguro(() => import('@/screens/Playground'));
const RulesBlueprintScreen = lazySeguro(() => import('@/screens/RulesBlueprintScreen'));

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: 1,
        },
    },
});

function App() {
    const [cores, definirCores] = useState<CoresPersonagem>(lerCores);
    const [personagem, definirPersonagem] = useState<string>(lerPersonagem);
    const tema = useUiStore(state => state.tema);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', tema === 'dark');
        try {
            sessionStorage.removeItem('hidefall.reload_chunk');
        } catch {
            // ignora
        }
    }, [tema]);

    function alterarCores(novasCores: CoresPersonagem) {
        salvarCores(novasCores);
        definirCores(novasCores);
    }

    function alterarPersonagem(novoId: string) {
        salvarPersonagem(novoId);
        definirPersonagem(novoId);
    }

    return (
        <AppErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <HashRouter>
                    <TransicaoTelaProvider>
                        <AvisoHorizontal />
                        <Menu />
                        <Suspense
                            fallback={
                                <div className="flex h-dvh w-full flex-col items-center justify-center gap-2 bg-[#0b1021] text-white" role="status">
                                    <span className="logo-hidefall text-3xl font-black tracking-[0.12em]">HIDEFALL</span>
                                    <span className="text-xs uppercase tracking-[0.2em] text-amber-200/90">Carregando…</span>
                                </div>
                            }
                        >
                            <Routes>
                                <Route path="/" element={<HomeScreen />} />
                                <Route path="/servidores" element={<ServersScreen />} />
                                <Route path="/lobby" element={<LobbyScreen coresJogador={cores} />} />
                                <Route path="/regras" element={<RulesBlueprintScreen />} />
                                <Route
                                    path="/personagem"
                                    element={
                                        <Personagem
                                            cores={cores}
                                            alterarCores={alterarCores}
                                            personagem={personagem}
                                            alterarPersonagem={alterarPersonagem}
                                        />
                                    }
                                />
                                <Route path="/cidade" element={<Playground modo="cidade" />} />
                                <Route path="/resultado" element={<ResultScreen />} />
                                <Route path="/playground" element={<Playground modo="playground" />} />
                                <Route path="/zoo" element={<Playground modo="zoo" />} />
                                <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                        </Suspense>
                    </TransicaoTelaProvider>
                </HashRouter>
            </QueryClientProvider>
        </AppErrorBoundary>
    );
}

// Comportamento de jogo nativo no PWA:
// - Ao fechar e reabrir o app (cold start sem sessão ativa) ou recarregar, não fica preso em #/lobby ou #/cidade antigos;
// - Abre sempre limpo na Tela Inicial (#/), exceto links diretos intencionais como #/regras.
const navegacao = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
const sessaoJaAtiva = (() => {
    try {
        const ativa = sessionStorage.getItem('hidefall.sessao_ativa') === '1';
        sessionStorage.setItem('hidefall.sessao_ativa', '1');
        return ativa;
    } catch {
        return false;
    }
})();
const hashAtual = window.location.hash || '#/';
const ehRotaDeSessao =
    hashAtual.startsWith('#/servidores') ||
    hashAtual.startsWith('#/lobby') ||
    hashAtual.startsWith('#/cidade') ||
    hashAtual.startsWith('#/resultado');
if ((navegacao?.type === 'reload' && hashAtual !== '#/') || (!sessaoJaAtiva && ehRotaDeSessao)) {
    window.history.replaceState(window.history.state, '', '#/');
}

const rootEl = document.getElementById('root');
if (rootEl) {
    createRoot(rootEl).render(<App />);
}
