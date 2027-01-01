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
            { x: 25.5, z: 4 },
            { x: 25.5, z: 41 },
        ],
    },
    SO: {
        nome: 'Sudoeste',
        oposto: 'NE',
        pontos: [
            { x: -25.5, z: -22 },
            { x: -25.5, z: -4 },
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
export function sortearSpawnsPolarizados(papelJogador = 'fugitivo', estaNaRuaLimpa = () => true) {
    const pontosLivres = ({ pontos }) => pontos.filter(({ x, z }) => estaNaRuaLimpa(x, z));
    const elegiveis = CHAVES_QUADRANTES.filter(chave => {
        const quad = QUADRANTES_CIDADE[chave];
        return pontosLivres(quad).length >= 3 && pontosLivres(QUADRANTES_CIDADE[quad.oposto]).length > 0;
    });
    if (!elegiveis.length) return null;
    const chaveFugitivos = elegiveis[Math.floor(Math.random() * elegiveis.length)];
    const quadFug = QUADRANTES_CIDADE[chaveFugitivos];
    const quadCac = QUADRANTES_CIDADE[quadFug.oposto];

    const pontosFugitivos = embaralhar(pontosLivres(quadFug));
    const pontoCacador = pontosLivres(quadCac)[0]; // Cruzamento interno principal do quadrante oposto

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

/**
 * Encontra o cruzamento de rua MAIS DISTANTE do Caçador para o renascimento após os 10s de Limbo.
 * Sorteia entre os 2 pontos mais distantes para não ficar 100% previsível, mas sempre longe do Caçador!
 */
export function encontrarSpawnMaisDistante(cacadorPos, estaNaRuaLimpa = () => true) {
    const cx = cacadorPos?.x ?? 0;
    const cz = cacadorPos?.z ?? 0;
    const todos = [];
    for (const chave of CHAVES_QUADRANTES) {
        for (const pt of QUADRANTES_CIDADE[chave].pontos) {
            if (!estaNaRuaLimpa(pt.x, pt.z)) continue;
            const d2 = (pt.x - cx) * (pt.x - cx) + (pt.z - cz) * (pt.z - cz);
            todos.push({ x: pt.x, z: pt.z, d2 });
        }
    }
    if (!todos.length) return null;
    todos.sort((a, b) => b.d2 - a.d2);
    const escolha = todos[Math.random() < 0.65 ? 0 : Math.min(1, todos.length - 1)];
    return { x: escolha.x, z: escolha.z };
}
