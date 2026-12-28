import { useSearchParams } from 'react-router-dom';

type ModoPlayground = 'playground' | 'cidade' | 'zoo';

interface PlaygroundProps {
    modo?: ModoPlayground;
}

const titulos: Record<ModoPlayground, string> = {
    playground: 'Playground · HIDEFALL',
    cidade: 'Fase Cidade — HIDEFALL',
    zoo: 'Asset Zoo — Elementos Reutilizáveis',
};

export default function Playground({ modo = 'playground' }: PlaygroundProps) {
    const [searchParams] = useSearchParams();
    const params = new URLSearchParams();
    if (modo !== 'playground') params.set('modo', modo);

    const partida = searchParams.get('partida');
    const papel = searchParams.get('papel');
    if (partida === '1') params.set('partida', '1');
    if (papel === 'cacador' || papel === 'fugitivo') params.set('papel', papel);

    const qs = params.toString();
    const src = qs ? `/movimento/camera.html?${qs}` : '/movimento/camera.html';

    return (
        <iframe
            key={`${modo}-${qs}`}
            className="playground"
            title={titulos[modo] || titulos.playground}
            src={src}
            allow="fullscreen; clipboard-write"
        />
    );
}
