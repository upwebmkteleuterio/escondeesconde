import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { coresPadrao, paleta } from '../../../lia-preview/movimento/personagens/personalizacao.js';
import { montarPrevia } from '../game/previa.js';

export default function Personagem({ cores, alterarCores }) {
    const canvas = useRef(null);
    const [aplicar, definirAplicar] = useState(null);
    const [erro, definirErro] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        montarPrevia(canvas.current, controller.signal).then(personalizar => {
            if (!controller.signal.aborted) definirAplicar(() => personalizar);
        }).catch(error => {
            if (!controller.signal.aborted) {
                console.error(error);
                definirErro(true);
            }
        });
        return () => controller.abort();
    }, []);
    useEffect(() => { aplicar?.(cores); }, [aplicar, cores]);

    return <main className="selecao">
        <div className="previa">
            <canvas ref={canvas} aria-label="Lia em 3D, em repouso" />
            <p className="legenda" role="status">
                {erro ? 'A prévia 3D não pôde ser carregada.' : aplicar ? 'Arraste para girar · Use a pinça ou a roda para aproximar' : 'Carregando a Lia…'}
            </p>
        </div>
        <section className="personalizacao" aria-labelledby="nome">
            <h1 id="nome">Lia</h1>
            {Object.keys(coresPadrao).map(peca => <fieldset key={peca}>
                <legend>{peca}</legend>
                <div className="paleta">
                    {paleta.map(([nome, hex]) => <button key={hex} type="button" className="cor"
                        style={{ '--cor': hex }} aria-label={peca + ' · ' + nome} title={nome}
                        aria-pressed={cores[peca] === hex}
                        onClick={() => alterarCores({ ...cores, [peca]: hex })} />)}
                </div>
            </fieldset>)}
            <button type="button" className="restaurar" onClick={() => alterarCores({ ...coresPadrao })}>Restaurar cores</button>
            <Link className="acao" to="/cidade">Entrar na Fase Cidade <span aria-hidden="true">→</span></Link>
            <Link className="acao" to="/playground">Ir para o Playground <span aria-hidden="true">→</span></Link>
            <Link className="acao" to="/zoo">Abrir Asset Zoo (Elementos) <span aria-hidden="true">→</span></Link>
        </section>
    </main>;
}
