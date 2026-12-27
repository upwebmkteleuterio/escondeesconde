import React, { lazy, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Menu from './components/Menu.jsx';
import { lerCores, salvarCores, lerPersonagem, salvarPersonagem } from '../../lia-preview/movimento/personagens/personalizacao.js';
import './estilo.css';

const Personagem = lazy(() => import('./screens/Personagem.jsx'));
const Playground = lazy(() => import('./screens/Playground.jsx'));

function App() {
    const [cores, definirCores] = useState(lerCores);
    const [personagem, definirPersonagem] = useState(lerPersonagem);
    function alterarCores(novasCores) {
        salvarCores(novasCores);
        definirCores(novasCores);
    }
    function alterarPersonagem(novoId) {
        salvarPersonagem(novoId);
        definirPersonagem(novoId);
    }
    return <HashRouter>
        <Menu />
        <Suspense fallback={<p className="espera" role="status">Carregando…</p>}>
            <Routes>
                <Route path="/" element={<Personagem cores={cores} alterarCores={alterarCores} personagem={personagem} alterarPersonagem={alterarPersonagem} />} />
                <Route path="/cidade" element={<Playground modo="cidade" />} />
                <Route path="/playground" element={<Playground modo="playground" />} />
                <Route path="/zoo" element={<Playground modo="zoo" />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    </HashRouter>;
}

const navegacao = performance.getEntriesByType('navigation')[0];
if (navegacao?.type === 'reload' && window.location.hash !== '#/') {
    window.history.replaceState(window.history.state, '', '#/');
}

createRoot(document.getElementById('root')).render(<App />);
