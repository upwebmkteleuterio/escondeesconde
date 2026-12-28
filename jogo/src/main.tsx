import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Menu from '@/components/Menu';
import AvisoHorizontal from '@/components/AvisoHorizontal';
import HomeScreen from '@/screens/HomeScreen';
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

const LobbyScreen = lazy(() => import('@/screens/LobbyScreen'));
const Personagem = lazy(() => import('@/screens/Personagem'));
const Playground = lazy(() => import('@/screens/Playground'));
const RulesBlueprintScreen = lazy(() => import('@/screens/RulesBlueprintScreen'));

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
        <QueryClientProvider client={queryClient}>
            <HashRouter>
                <AvisoHorizontal />
                <Menu />
                <Suspense fallback={<p className="espera" role="status">Carregando…</p>}>
                    <Routes>
                        <Route path="/" element={<HomeScreen />} />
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
                        <Route path="/playground" element={<Playground modo="playground" />} />
                        <Route path="/zoo" element={<Playground modo="zoo" />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </Suspense>
            </HashRouter>
        </QueryClientProvider>
    );
}

const navegacao = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (navegacao?.type === 'reload' && window.location.hash !== '#/') {
    window.history.replaceState(window.history.state, '', '#/');
}

const rootEl = document.getElementById('root');
if (rootEl) {
    createRoot(rootEl).render(<App />);
}
