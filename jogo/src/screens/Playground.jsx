import React from 'react';

const titulos = {
    playground: 'Playground da Lia',
    cidade: 'Fase Cidade — Esconde-Esconde',
    zoo: 'Asset Zoo — Elementos Reutilizáveis',
};

export default function Playground({ modo = 'playground' }) {
    const src = modo === 'playground' ? '/movimento/camera.html' : `/movimento/camera.html?modo=${modo}`;
    return <iframe key={modo} className="playground" title={titulos[modo] || titulos.playground} src={src} allow="fullscreen; clipboard-write" />;
}
