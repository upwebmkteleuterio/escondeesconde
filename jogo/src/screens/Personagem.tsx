import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CoresPersonagem, PersonagemInfo } from '@/types';
import {
    coresPadrao,
    paleta,
    personagens,
    obterPersonagem,
} from '../../../lia-preview/movimento/personagens/personalizacao.js';
import { montarPrevia, type AplicarCoresFn } from '@/game/previa';

interface PersonagemProps {
    cores: CoresPersonagem;
    alterarCores: (novasCores: CoresPersonagem) => void;
    personagem: string;
    alterarPersonagem: (novoId: string) => void;
}

export default function Personagem({
    cores,
    alterarCores,
    personagem,
    alterarPersonagem,
}: PersonagemProps) {
    const canvas = useRef<HTMLCanvasElement | null>(null);
    const [aplicar, definirAplicar] = useState<AplicarCoresFn | null>(null);
    const [erro, definirErro] = useState(false);
    const atual = obterPersonagem(personagem) as PersonagemInfo;
    const listaPersonagens = personagens as PersonagemInfo[];
    const listaPaleta = paleta as [string, string][];

    useEffect(() => {
        if (!canvas.current) return;
        const controller = new AbortController();
        definirAplicar(null);
        definirErro(false);
        montarPrevia(canvas.current, controller.signal, atual.id)
            .then(personalizar => {
                if (!controller.signal.aborted && personalizar) {
                    definirAplicar(() => personalizar);
                }
            })
            .catch(error => {
                if (!controller.signal.aborted) {
                    console.error(error);
                    definirErro(true);
                }
            });
        return () => controller.abort();
    }, [atual.id]);

    useEffect(() => {
        aplicar?.(cores);
    }, [aplicar, cores]);

    return (
        <main className="selecao">
            <div className="previa">
                <canvas ref={canvas} aria-label={`${atual.nome} em 3D, em repouso`} />
                <p className="legenda" role="status">
                    {erro
                        ? 'A prévia 3D não pôde ser carregada.'
                        : aplicar
                          ? 'Arraste para girar · Use a pinça ou a roda para aproximar'
                          : `Carregando ${atual.nome}…`}
                </p>
            </div>
            <section className="personalizacao" aria-labelledby="nome">
                <div className="seletor-personagem" role="group" aria-label="Escolher personagem">
                    {listaPersonagens.map(p => (
                        <button
                            key={p.id}
                            type="button"
                            className="aba-personagem"
                            aria-pressed={p.id === atual.id}
                            onClick={() => alterarPersonagem(p.id)}
                        >
                            {p.nome}
                        </button>
                    ))}
                </div>
                <h1 id="nome">{atual.nome}</h1>
                {Object.keys(coresPadrao).map(peca => (
                    <fieldset key={peca}>
                        <legend>{peca}</legend>
                        <div className="paleta">
                            {listaPaleta.map(([nome, hex]) => (
                                <button
                                    key={hex}
                                    type="button"
                                    className="cor"
                                    style={{ '--cor': hex } as CSSProperties}
                                    aria-label={`${peca} · ${nome}`}
                                    title={nome}
                                    aria-pressed={cores[peca] === hex}
                                    onClick={() => alterarCores({ ...cores, [peca]: hex })}
                                />
                            ))}
                        </div>
                    </fieldset>
                ))}
                <button
                    type="button"
                    className="restaurar"
                    onClick={() => alterarCores({ ...coresPadrao })}
                >
                    Restaurar cores
                </button>
                <Link className="acao" to="/cidade">
                    Entrar na Fase Cidade <span aria-hidden="true">→</span>
                </Link>
                <Link className="acao" to="/playground">
                    Ir para o Playground <span aria-hidden="true">→</span>
                </Link>
                <Link className="acao" to="/zoo">
                    Abrir Asset Zoo (Elementos) <span aria-hidden="true">→</span>
                </Link>
            </section>
        </main>
    );
}
