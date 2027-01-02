// Escolhe como gastar o arsenal durante uma perseguição. A rota, o abrigo e a Torre
// continuam sob controle do cérebro. O segundo poder é apenas uma intenção.
export function escolherEstrategiaFugitivo({
    dist, visto, vida, stress, estamina, desespero, perfil, cargas,
    agora, plano, ultimoPlano,
}) {
    const arrancada = cargas.adrenalina > 0 && (dist <= 18 || vida < 55);
    const superImediata = cargas.supervelocidade > 0 && (dist <= 12 || (visto && vida < 50));

    if (superImediata) return { poder: 'supervelocidade' };
    // Colado no caçador, abre distância antes de tentar enganar.
    if (dist < 7) return arrancada ? { poder: 'adrenalina' } : null;

    const clones = cargas.clones > 0 && dist <= 19 && (visto || stress > 0.38);
    const invisibilidade = cargas.invisibilidade > 0 && visto && dist >= 8 && dist <= 26 &&
        42 + stress * 34 + desespero * 44 + perfil.usoPoderAgressivo * 16 > 70;

    if (plano) {
        if (plano.proximo === 'invisibilidade' && invisibilidade) return { poder: plano.proximo };
        if (plano.proximo === 'adrenalina' && arrancada && visto) return { poder: plano.proximo };
        if (plano.proximo === 'clones' && clones) return { poder: plano.proximo };
    }

    const opcoes = [];
    if (clones && cargas.invisibilidade > 0) {
        opcoes.push({ id: 'despistar', poder: 'clones', proximo: 'invisibilidade',
            nota: 76 + perfil.economiaEstamina * 10 });
    }
    if (invisibilidade && cargas.adrenalina > 0) {
        opcoes.push({ id: 'sumir_e_disparar', poder: 'invisibilidade', proximo: 'adrenalina',
            nota: 69 + perfil.economiaEstamina * 15 + desespero * 10 });
    }
    if (arrancada && cargas.clones > 0) {
        opcoes.push({ id: 'abrir_distancia', poder: 'adrenalina', proximo: 'clones',
            nota: 68 + perfil.coragemRisco * 14 + Math.max(0, 14 - dist) + (estamina < 35 ? 5 : 0) });
    }

    let melhor = null;
    let melhorNota = -Infinity;
    for (const opcao of opcoes) {
        const repetindo = ultimoPlano?.id === opcao.id && agora - ultimoPlano.tempo < 45;
        const nota = opcao.nota - (repetindo ? 19 : 0);
        if (nota > melhorNota) {
            melhor = opcao;
            melhorNota = nota;
        }
    }
    if (melhor) return melhor;
    if (clones) return { poder: 'clones' };
    if (invisibilidade) return { poder: 'invisibilidade' };
    return arrancada ? { poder: 'adrenalina' } : null;
}
