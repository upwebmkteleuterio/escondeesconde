import { segmentoBloqueadoPorPredio } from '../fisica/partidaMotor.js';

const EIXOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALCANCES = [3, 6, 9, 13, 17];
const distancia = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const livre = (nav, a, b) => nav.linhaLivreNoGrid(a.x, a.z, b.x, b.z);
const coberto = (a, b, obstaculos) => segmentoBloqueadoPorPredio(a.x, a.z, b.x, b.z, obstaculos);

export const ARSENAL_ESTRATEGIAS_FUGITIVO = Object.freeze([
    {
        id: 'sumir_no_beco',
        avaliar: ({ cargas, visto, dist, rota, perfil }) => cargas.fumaca && visto &&
            dist <= 9 && rota?.estreito ? 92 + perfil.coragemRisco * 6 : 0,
        iniciar: ({ rota }) => ({ rota, abertura: 'bomba_fumaca' }),
    },
    {
        id: 'isca_na_bifurcacao',
        avaliar: ({ cargas, visto, dist, rota, perfil }) => cargas.clones && visto &&
            dist >= 7 && dist <= 19 && rota?.bifurcacao ? 81 + perfil.coragemRisco * 10 : 0,
        iniciar: ({ rota }) => ({ rota, abertura: 'clones' }),
    },
    {
        id: 'arrancada_ate_esquina',
        avaliar: ({ cargas, visto, rota, dist, vida }) => (cargas.adrenalina || cargas.supervelocidade) &&
            visto && dist <= 20 && rota ? 73 + (100 - vida) * 0.18 : 0,
        iniciar: ({ rota, cargas, dist }) => ({
            rota,
            abertura: cargas.supervelocidade && (dist <= 12 || !cargas.adrenalina) ? 'supervelocidade' : 'adrenalina',
        }),
    },
    {
        id: 'volta_pelo_lado_oposto',
        avaliar: ({ vendoPorRaioX, cacadorSeAproxima, dist, rota }) =>
            vendoPorRaioX && cacadorSeAproxima && dist <= 19 && rota ? 95 : 0,
        iniciar: ({ rota }) => ({ rota }),
    },
    {
        id: 'guardar_o_poder',
        avaliar: ({ protegido, estamina, perfil }) =>
            protegido && estamina < 80 ? 60 + perfil.economiaEstamina * 25 : 0,
        iniciar: ({ perfil }) => ({ espera: 5.5 + perfil.economiaEstamina * 3.5 }),
    },
]);

// Busca local limitada por eixos e comprimentos fixos, apenas ao cogitar um novo plano.
export function encontrarManobraComCobertura(eu, ameaca, nav, obstaculos) {
    if (!nav || !ameaca) return null;
    const distInicial = distancia(eu, ameaca);
    let melhor = null;
    let menorCaminho = Infinity;
    for (const [dx, dz] of EIXOS) {
        const paredeDeCadaLado = [-1, 1].every(lado =>
            coberto(eu, { x: eu.x - dz * lado * 4.5, z: eu.z + dx * lado * 4.5 }, obstaculos)
        );
        for (const metros of ALCANCES) {
            const esquina = { x: eu.x + dx * metros, z: eu.z + dz * metros };
            if (!livre(nav, eu, esquina)) break;
            if (distancia(esquina, ameaca) < distInicial + 1) continue;
            const segueReto = livre(nav, esquina, { x: esquina.x + dx * 5, z: esquina.z + dz * 5 });
            for (const lado of [-1, 1]) {
                const saida = { x: esquina.x - dz * lado * 5, z: esquina.z + dx * lado * 5 };
                if (!livre(nav, esquina, saida) || !coberto(ameaca, saida, obstaculos)) continue;
                const continua = { x: saida.x - dz * lado * 3, z: saida.z + dx * lado * 3 };
                if (!livre(nav, saida, continua) || distancia(saida, ameaca) < distInicial + 2) continue;
                const bifurcacao = segueReto ||
                    livre(nav, esquina, { x: esquina.x + dz * lado * 5, z: esquina.z - dx * lado * 5 });
                const custo = metros - (paredeDeCadaLado ? 2 : 0) - (bifurcacao ? 1 : 0);
                if (custo >= menorCaminho) continue;
                menorCaminho = custo;
                melhor = { esquina, saida, estreito: paredeDeCadaLado, bifurcacao };
            }
        }
    }
    return melhor;
}

export function escolherManobraFugitivo(contexto, historico, agora) {
    let melhor = null;
    let maiorNota = 0;
    for (const estrategia of ARSENAL_ESTRATEGIAS_FUGITIVO) {
        const nota = estrategia.avaliar(contexto);
        if (!nota) continue;
        const penalidade = agora - (historico[estrategia.id] ?? -Infinity) < 45 ? 22 : 0;
        if (nota - penalidade <= maiorNota) continue;
        maiorNota = nota - penalidade;
        melhor = estrategia;
    }
    return melhor && { id: melhor.id, ...melhor.iniciar(contexto) };
}
