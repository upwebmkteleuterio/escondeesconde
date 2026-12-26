import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export default function Menu() {
    const [aberto, abrir] = useState(false);
    const local = useLocation();
    const flutuante = local.pathname === "/playground" || local.pathname === "/cidade" || local.pathname === "/zoo";
    const area = useRef(null);
    const botao = useRef(null);

    useEffect(() => { abrir(false); }, [local.pathname]);
    useEffect(() => {
        if (!aberto) return;
        const fecharFora = event => { if (!area.current?.contains(event.target)) abrir(false); };
        const fecharEscape = event => {
            if (event.key === 'Escape') { abrir(false); botao.current?.focus(); }
        };
        document.addEventListener('pointerdown', fecharFora);
        document.addEventListener('keydown', fecharEscape);
        return () => {
            document.removeEventListener('pointerdown', fecharFora);
            document.removeEventListener('keydown', fecharEscape);
        };
    }, [aberto]);

    return <>
        {flutuante && aberto && <div className="fundo-menu" aria-hidden="true" />}
        <header ref={area} className={flutuante ? "menu-flutuante" : "barra"}>
            <button ref={botao} className="botao-menu" type="button" aria-label="Opções" aria-expanded={aberto} aria-controls="navegacao"
                onClick={() => abrir(!aberto)}><span aria-hidden="true">{aberto ? '×' : '⚙'}</span> <span className="texto-menu">Opções</span></button>
            <nav id="navegacao" aria-label="Navegação principal" hidden={!aberto}>
                <NavLink to="/" end onClick={() => abrir(false)}>Personagem</NavLink>
                <NavLink to="/cidade" onClick={() => abrir(false)}>Fase Cidade</NavLink>
                <NavLink to="/playground" onClick={() => abrir(false)}>Playground</NavLink>
                <NavLink to="/zoo" onClick={() => abrir(false)}>Asset Zoo</NavLink>
            </nav>
        </header>
    </>;
}
