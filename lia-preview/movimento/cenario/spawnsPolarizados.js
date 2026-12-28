/**
 * Sistema de Nascimento Polarizado — HIDEFALL.
 *
 * Regra oficial:
 * - A cidade tem 4 quadrantes reais de ruas (NO, NE, SO, SE).
 * - Os Fugitivos nascem no mesmo quadrante, mas cada um em um cruzamento/rua diferente
 *   (separados ~18m–25m entre si — nunca um em cima do outro!).
 * - O Caçador nasce obrigatoriamente no QUADRANTE DIAMETRALMENTE OPOSTO (~60m–75m de distância,
 *   bem além do raio de visão de 44m), garantindo um início justo para todos!
 */

const QUADRANTES_CIDADE = {
    NO: {
        nome: 'Noroeste',
        oposto: 'SE',
        pontos: [
            { x: -25.5, z: 22 },
            { x: -44, z: 22 },
            { x: -25.5, z: 41 },
        ],
    },
    SE: {
        nome: 'Sudeste',
        oposto: 'NO',
        pontos: [
            { x: 25.5, z: -22 },
            { x: 44, z: -22 },
            { x: 25.5, z: -41 },
        ],
    },
    NE: {
        nome: 'Nordeste',
        oposto: 'SO',
        pontos: [
            { x: 25.5, z: 22 },
            { x: 44, z: 22 },
            { x: 25.5, z: 41 },
        ],
    },
    SO: {
        nome: 'Sudoeste',
        oposto: 'NE',
        pontos: [
            { x: -25.5, z: -22 },
            { x: -44, z: -22 },
            { x: -25.5, z: -41 },
        ],
    },
};

const CHAVES_QUADRANTES = Object.keys(QUADRANTES_CIDADE);

function embaralhar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copia[i];
        copia[i] = copia[j];
        copia[j] = tmp;
    }
    return copia;
}

/**
 * Sorteia pontos de nascimento polarizados para o jogador local e os 3 bots.
 * - Se `papelJogador === 'cacador'`: jogador nasce no quadrante oposto; 3 bots (fugitivos) nascem separados no quadrante dos fugitivos.
 * - Se `papelJogador === 'fugitivo'`: bot 0 (BRUNO = caçador) nasce no quadrante oposto; jogador + bots 1 e 2 (fugitivos) nascem separados no quadrante dos fugitivos.
 */
export function sortearSpawnsPolarizados(papelJogador = 'fugitivo') {
    const chaveFugitivos = CHAVES_QUADRANTES[Math.floor(Math.random() * CHAVES_QUADRANTES.length)];
    const quadFug = QUADRANTES_CIDADE[chaveFugitivos];
    const quadCac = QUADRANTES_CIDADE[quadFug.oposto];

    const pontosFugitivos = embaralhar(quadFug.pontos);
    const pontoCacador = quadCac.pontos[0]; // Cruzamento interno principal do quadrante oposto

    if (papelJogador === 'cacador') {
        return {
            quadranteFugitivos: quadFug.nome,
            quadranteCacador: quadCac.nome,
            jogador: { ...pontoCacador },
            bots: [
                { ...pontosFugitivos[0] },
                { ...pontosFugitivos[1] },
                { ...pontosFugitivos[2] },
            ],
        };
    }

    return {
        quadranteFugitivos: quadFug.nome,
        quadranteCacador: quadCac.nome,
        jogador: { ...pontosFugitivos[0] },
        bots: [
            { ...pontoCacador },        // Bot 0 (BRUNO) é o Caçador -> ponta oposta!
            { ...pontosFugitivos[1] },  // Bot 1 (MAYA) -> Fugitivo separado
            { ...pontosFugitivos[2] },  // Bot 2 (LEO)  -> Fugitivo separado
        ],
    };
}
