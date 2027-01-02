import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { atualizarJogo } from '@/hooks/usePwaInstall';

export default function Menu() {
    const [aberto, abrir] = useState(false);
    const local = useLocation();

    // Telas oficiais do jogo (incluindo a Fase Cidade) já têm sua própria navegação limpa integrada;
    // Playground e Asset Zoo mantêm o menu flutuante de laboratório.
    const ocultar =
        local.pathname === '/' ||
        local.pathname === '/servidores' ||
        local.pathname === '/lobby' ||
        local.pathname === '/resultado' ||
        local.pathname === '/regras' ||
        local.pathname === '/cidade';
    const flutuante =
        local.pathname === '/playground' ||
        local.pathname === '/zoo';
    const area = useRef<HTMLElement | null>(null);
    const botao = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        abrir(false);
    }, [local.pathname]);

    useEffect(() => {
        if (!aberto) return;
        const fecharFora = (event: PointerEvent) => {
            if (event.target instanceof Node && !area.current?.contains(event.target)) {
                abrir(false);
            }
        };
        const fecharEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                abrir(false);
                botao.current?.focus();
            }
        };
        document.addEventListener('pointerdown', fecharFora);
        document.addEventListener('keydown', fecharEscape);
        return () => {
            document.removeEventListener('pointerdown', fecharFora);
            document.removeEventListener('keydown', fecharEscape);
        };
    }, [aberto]);

    if (ocultar) return null;

    return (
        <>
            {flutuante && aberto && <div className="fundo-menu" aria-hidden="true" />}
            <header ref={area} className={flutuante ? 'menu-flutuante' : 'barra'}>
                <button
                    ref={botao}
                    className="botao-menu"
                    type="button"
                    aria-label="Opções"
                    aria-expanded={aberto}
                    aria-controls="navegacao"
                    onClick={() => abrir(!aberto)}
                >
                    <span aria-hidden="true">{aberto ? '×' : '⚙'}</span>{' '}
                    <span className="texto-menu">Opções</span>
                </button>
                <nav id="navegacao" aria-label="Navegação principal" hidden={!aberto}>
                    <NavLink to="/" end onClick={() => abrir(false)}>
                        Início (HIDEFALL)
                    </NavLink>
                    <NavLink to="/lobby" onClick={() => abrir(false)}>
                        Lobby da Sala
                    </NavLink>
                    <NavLink to="/personagem" onClick={() => abrir(false)}>
                        Personagem
                    </NavLink>
                    <NavLink to="/cidade" onClick={() => abrir(false)}>
                        Fase Cidade
                    </NavLink>
                    <NavLink to="/regras" onClick={() => abrir(false)}>
                        Regras &amp; Blueprint do Jogo
                    </NavLink>
                    <NavLink to="/playground" onClick={() => abrir(false)}>
                        Playground
                    </NavLink>
                    <NavLink to="/zoo" onClick={() => abrir(false)}>
                        Asset Zoo
                    </NavLink>
                    <button type="button" className="acao-menu" onClick={atualizarJogo}>
                        Atualizar Jogo
                    </button>
                </nav>
            </header>
        </>
    );
}
