type ModoPlayground = 'playground' | 'cidade' | 'zoo';

interface PlaygroundProps {
    modo?: ModoPlayground;
}

const titulos: Record<ModoPlayground, string> = {
    playground: 'Playground da Lia',
    cidade: 'Fase Cidade — Esconde-Esconde',
    zoo: 'Asset Zoo — Elementos Reutilizáveis',
};

export default function Playground({ modo = 'playground' }: PlaygroundProps) {
    const src = modo === 'playground' ? '/movimento/camera.html' : `/movimento/camera.html?modo=${modo}`;
    return (
        <iframe
            key={modo}
            className="playground"
            title={titulos[modo] || titulos.playground}
            src={src}
            allow="fullscreen; clipboard-write"
        />
    );
}
