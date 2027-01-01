/** Grade de navegação da Cidade com A* e validação contínua dos trechos. */

import { LIMITES_CIDADE } from '../cenario/layoutCidade.js';

export const RAIO_NAVEGACAO_BOT = 0.54;
export const ALTURA_MINIMA_OBSTACULO_BOT = 0.45;

const MAX_X = LIMITES_CIDADE.xMax - 2;
const MIN_X = -MAX_X;
const MIN_Z = LIMITES_CIDADE.zMin + 2;
const MAX_Z = LIMITES_CIDADE.zMax - 2;
export const LIMITES_NAVEGACAO_CIDADE = Object.freeze({ minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z });
const CELL = 1.8;

const COLS = Math.ceil((MAX_X - MIN_X) / CELL);
const ROWS = Math.ceil((MAX_Z - MIN_Z) / CELL);
const TOTAL = COLS * ROWS;

// Margem generosa para que frestas/vãos estreitos em "V" fiquem marcados como bloqueados
const MARGEM_OBSTACULO = RAIO_NAVEGACAO_BOT + 0.32;
const FOLGA_NUMERICA = 0.00001;
const RAIO_MEMORIA_TRAVA = 2.7;

const DIRS_8 = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.4142],
    [1, -1, 1.4142],
    [-1, 1, 1.4142],
    [-1, -1, 1.4142],
];

function cruzaRetangulo(ax, az, bx, bz, minX, minZ, maxX, maxZ) {
    if (Math.max(ax, bx) <= minX || Math.min(ax, bx) >= maxX ||
        Math.max(az, bz) <= minZ || Math.min(az, bz) >= maxZ) return false;

    let entrada = 0;
    let saida = 1;
    if (ax !== bx) {
        const x1 = (minX - ax) / (bx - ax);
        const x2 = (maxX - ax) / (bx - ax);
        entrada = Math.max(entrada, Math.min(x1, x2));
        saida = Math.min(saida, Math.max(x1, x2));
    }
    if (az !== bz) {
        const z1 = (minZ - az) / (bz - az);
        const z2 = (maxZ - az) / (bz - az);
        entrada = Math.max(entrada, Math.min(z1, z2));
        saida = Math.min(saida, Math.max(z1, z2));
    }
    return entrada < saida;
}

function entraEmZonaTravada(ax, az, bx, bz, zona) {
    const r = RAIO_MEMORIA_TRAVA;
    // Permite cruzar a borda de saída quando o bot já está na zona.
    if (Math.abs(ax - zona.x) < r && Math.abs(az - zona.z) < r) return false;
    return cruzaRetangulo(ax, az, bx, bz, zona.x - r, zona.z - r, zona.x + r, zona.z + r);
}

export function criarNavGridCidade(obstaculos = []) {
    // 0 = livre, 1 = bloqueado
    const bloqueado = new Uint8Array(TOTAL);
    // Custo extra por célula (1.0 = centro de rua/calçada, 1.38 = rente a obstáculo)
    const custoExtra = new Float32Array(TOTAL);
    custoExtra.fill(1.0);

    const cellParaMundoX = (cx) => MIN_X + (cx + 0.5) * CELL;
    const cellParaMundoZ = (cz) => MIN_Z + (cz + 0.5) * CELL;
    const mundoParaCellX = (x) => Math.max(0, Math.min(COLS - 1, Math.floor((x - MIN_X) / CELL)));
    const mundoParaCellZ = (z) => Math.max(0, Math.min(ROWS - 1, Math.floor((z - MIN_Z) / CELL)));
    const idx = (cx, cz) => cz * COLS + cx;

    const caixas = [];
    const arestas = new Uint8Array(TOTAL);
    function dentroDosLimites(x, z) {
        return x >= MIN_X && x <= MAX_X && z >= MIN_Z && z <= MAX_Z;
    }

    function linhaLivreNoGrid(ax, az, bx, bz) {
        if (!dentroDosLimites(ax, az) || !dentroDosLimites(bx, bz)) return false;
        for (const caixa of caixas) {
            if (cruzaRetangulo(ax, az, bx, bz, caixa.minX, caixa.minZ, caixa.maxX, caixa.maxZ)) return false;
        }
        return true;
    }

    function linhaEvitaZonas(ax, az, bx, bz, zonas) {
        return !zonas?.some(zona => entraEmZonaTravada(ax, az, bx, bz, zona));
    }

    // 1. Carimba todos os obstáculos (prédios, árvores, postes, bancos) no grid
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || b.height < ALTURA_MINIMA_OBSTACULO_BOT) continue;
        const larguraColisor = b.w * 0.5 + RAIO_NAVEGACAO_BOT - FOLGA_NUMERICA;
        const profundidadeColisor = b.d * 0.5 + RAIO_NAVEGACAO_BOT - FOLGA_NUMERICA;
        caixas.push({
            minX: b.x - larguraColisor, maxX: b.x + larguraColisor,
            minZ: b.z - profundidadeColisor, maxZ: b.z + profundidadeColisor,
        });
        const hw = b.w * 0.5 + MARGEM_OBSTACULO;
        const hd = b.d * 0.5 + MARGEM_OBSTACULO;
        const cMinX = mundoParaCellX(b.x - hw);
        const cMaxX = mundoParaCellX(b.x + hw);
        const cMinZ = mundoParaCellZ(b.z - hd);
        const cMaxZ = mundoParaCellZ(b.z + hd);
        for (let cz = cMinZ; cz <= cMaxZ; cz++) {
            const wz = cellParaMundoZ(cz);
            if (Math.abs(wz - b.z) > hd) continue;
            for (let cx = cMinX; cx <= cMaxX; cx++) {
                const wx = cellParaMundoX(cx);
                if (Math.abs(wx - b.x) <= hw) {
                    bloqueado[idx(cx, cz)] = 1;
                }
            }
        }
    }

    // Precalcula as ligações físicas para que o A* nunca atravesse obstáculos entre células livres.
    for (let cz = 0; cz < ROWS; cz++) {
        for (let cx = 0; cx < COLS; cx++) {
            const id = idx(cx, cz);
            if (bloqueado[id]) continue;
            let vizinhosBloq = 0;
            const x = cellParaMundoX(cx);
            const z = cellParaMundoZ(cz);
            for (let d = 0; d < DIRS_8.length; d++) {
                const [dx, dz] = DIRS_8[d];
                const nx = cx + dx;
                const nz = cz + dz;
                if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS || bloqueado[idx(nx, nz)] ||
                    (dx && dz && (bloqueado[idx(cx + dx, cz)] || bloqueado[idx(cx, cz + dz)])) ||
                    !linhaLivreNoGrid(x, z, cellParaMundoX(nx), cellParaMundoZ(nz))) {
                    if (d < 4) vizinhosBloq++;
                    continue;
                }
                arestas[id] |= 1 << d;
            }
            if (vizinhosBloq >= 2) custoExtra[id] = 1.65;
            else if (vizinhosBloq === 1) custoExtra[id] = 1.32;
        }
    }

    function celulaLivreMaisProxima(cx, cz, origem = null) {
        const acessivel = (x, z) => !bloqueado[idx(x, z)] && arestas[idx(x, z)] !== 0 &&
            (!origem || linhaLivreNoGrid(origem.x, origem.z, cellParaMundoX(x), cellParaMundoZ(z)));
        if (acessivel(cx, cz)) return { cx, cz };
        for (let r = 1; r <= 6; r++) {
            for (let dz = -r; dz <= r; dz++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
                    const nx = cx + dx;
                    const nz = cz + dz;
                    if (nx >= 0 && nx < COLS && nz >= 0 && nz < ROWS && acessivel(nx, nz)) {
                        return { cx: nx, cz: nz };
                    }
                }
            }
        }
        return null;
    }

    function pontoLivreMaisProximo(x, z) {
        const res = celulaLivreMaisProxima(mundoParaCellX(x), mundoParaCellZ(z));
        if (!res) return { x, z };
        return { x: cellParaMundoX(res.cx), z: cellParaMundoZ(res.cz) };
    }

    function encontrarSaidaCurta(x, z, recuoAngulo, zonas) {
        let melhor = null;
        let maiorNota = -Infinity;
        for (const distancia of [2.2, 3.5, 5]) {
            for (let i = 0; i < 16; i++) {
                const desvio = i * Math.PI / 8;
                const angulo = recuoAngulo + desvio;
                const bx = x + Math.cos(angulo) * distancia;
                const bz = z + Math.sin(angulo) * distancia;
                if (!linhaLivreNoGrid(x, z, bx, bz)) continue;
                const folga = arestas[idx(mundoParaCellX(bx), mundoParaCellZ(bz))] !== 0;
                const nota = distancia + Math.cos(desvio) * 2.5 + (folga ? 4 : 0)
                    - (linhaEvitaZonas(x, z, bx, bz, zonas) ? 0 : 12);
                if (nota > maiorNota) {
                    melhor = { x: bx, z: bz };
                    maiorNota = nota;
                }
            }
        }
        return melhor;
    }

    // Buffers reutilizáveis (zero GC / zero alocação de TypedArrays por busca!)
    const gScore = new Float32Array(TOTAL);
    const fScore = new Float32Array(TOTAL);
    const cameFrom = new Int32Array(TOTAL);
    const closedStamp = new Int32Array(TOTAL);
    const openStamp = new Int32Array(TOTAL);
    let stampAtual = 0;

    // Min-heap simples de índices para A* ultrarrápido (com folga 4x contra reinserções)
    const heap = new Int32Array(TOTAL * 4);

    function encontrarCaminho(ax, az, bx, bz, zonas = null) {
        const destinoLivre = linhaLivreNoGrid(bx, bz, bx, bz);
        if (destinoLivre && linhaLivreNoGrid(ax, az, bx, bz) && linhaEvitaZonas(ax, az, bx, bz, zonas)) {
            return [{ x: bx, z: bz }];
        }
        const inicio = celulaLivreMaisProxima(mundoParaCellX(ax), mundoParaCellZ(az), { x: ax, z: az });
        const fim = celulaLivreMaisProxima(mundoParaCellX(bx), mundoParaCellZ(bz));
        if (!inicio || !fim) return [];

        const startId = idx(inicio.cx, inicio.cz);
        const goalId = idx(fim.cx, fim.cz);
        const destX = cellParaMundoX(fim.cx);
        const destZ = cellParaMundoZ(fim.cz);

        stampAtual++;
        if (stampAtual >= 1_000_000_000) {
            closedStamp.fill(0);
            openStamp.fill(0);
            stampAtual = 1;
        }

        let heapSize = 0;
        const pushHeap = (nodeId) => {
            let i = heapSize++;
            heap[i] = nodeId;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (fScore[heap[p]] <= fScore[heap[i]]) break;
                const tmp = heap[p];
                heap[p] = heap[i];
                heap[i] = tmp;
                i = p;
            }
        };
        const popHeap = () => {
            const top = heap[0];
            const last = heap[--heapSize];
            if (heapSize > 0) {
                heap[0] = last;
                let i = 0;
                while (true) {
                    const l = (i << 1) + 1;
                    const r = l + 1;
                    let smallest = i;
                    if (l < heapSize && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l;
                    if (r < heapSize && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r;
                    if (smallest === i) break;
                    const tmp = heap[i];
                    heap[i] = heap[smallest];
                    heap[smallest] = tmp;
                    i = smallest;
                }
            }
            return top;
        };

        gScore[startId] = 0;
        fScore[startId] = Math.hypot(fim.cx - inicio.cx, fim.cz - inicio.cz);
        cameFrom[startId] = -1;
        openStamp[startId] = stampAtual;
        pushHeap(startId);

        let iteracoes = 0;
        let melhorAproximacao = startId;
        let melhorDistHeur = fScore[startId];

        while (heapSize > 0 && iteracoes < 900) {
            iteracoes++;
            const atual = popHeap();
            if (closedStamp[atual] === stampAtual) continue;
            if (atual === goalId) {
                melhorAproximacao = goalId;
                break;
            }
            closedStamp[atual] = stampAtual;

            const cx = atual % COLS;
            const cz = (atual / COLS) | 0;
            const heurAtual = Math.hypot(fim.cx - cx, fim.cz - cz);
            if (heurAtual < melhorDistHeur) {
                melhorDistHeur = heurAtual;
                melhorAproximacao = atual;
            }

            const gAtual = gScore[atual];
            for (let d = 0; d < 8; d++) {
                if (!(arestas[atual] & (1 << d))) continue;
                const dx = DIRS_8[d][0];
                const dz = DIRS_8[d][1];
                const nx = cx + dx;
                const nz = cz + dz;
                const nid = idx(nx, nz);
                if (closedStamp[nid] === stampAtual) continue;
                const desvio = linhaEvitaZonas(cellParaMundoX(cx), cellParaMundoZ(cz),
                    cellParaMundoX(nx), cellParaMundoZ(nz), zonas) ? 0 : 16;
                const tentG = gAtual + DIRS_8[d][2] * custoExtra[nid] + desvio;
                if (openStamp[nid] !== stampAtual || tentG < gScore[nid]) {
                    cameFrom[nid] = atual;
                    gScore[nid] = tentG;
                    fScore[nid] = tentG + Math.hypot(fim.cx - nx, fim.cz - nz);
                    openStamp[nid] = stampAtual;
                    pushHeap(nid);
                }
            }
        }

        // Reconstrói caminho bruto
        const bruto = [];
        let cur = melhorAproximacao;
        let seguranca = 0;
        while (cur !== -1 && cur !== startId && seguranca < 200) {
            seguranca++;
            const cx = cur % COLS;
            const cz = (cur / COLS) | 0;
            bruto.push({ x: cellParaMundoX(cx), z: cellParaMundoZ(cz) });
            cur = cameFrom[cur];
        }
        bruto.push({ x: cellParaMundoX(inicio.cx), z: cellParaMundoZ(inicio.cz) });
        bruto.reverse();
        if (melhorAproximacao === goalId && destinoLivre && linhaLivreNoGrid(destX, destZ, bx, bz)) {
            bruto.push({ x: bx, z: bz });
        }

        const suavizado = [];
        let ancoraX = ax;
        let ancoraZ = az;
        let i = 0;
        while (i < bruto.length) {
            let maisLonge = i;
            for (let j = bruto.length - 1; j > i; j--) {
                const { x, z } = bruto[j];
                if (linhaLivreNoGrid(ancoraX, ancoraZ, x, z) && linhaEvitaZonas(ancoraX, ancoraZ, x, z, zonas)) {
                    maisLonge = j;
                    break;
                }
            }
            suavizado.push(bruto[maisLonge]);
            ancoraX = bruto[maisLonge].x;
            ancoraZ = bruto[maisLonge].z;
            i = maisLonge + 1;
        }
        return suavizado;
    }

    return {
        encontrarCaminho,
        pontoLivreMaisProximo,
        linhaLivreNoGrid,
        linhaEvitaZonas,
        encontrarSaidaCurta,
    };
}
