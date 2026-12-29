/**
 * NavGrid 2D + A* + Path Smoothing (String Pulling) — HIDEFALL.
 *
 * Constrói 1 única vez na carga da fase um grid navegável real a partir de TODOS os
 * obstáculos da cidade (prédios, árvores, postes, bancos), com margem de segurança do
 * corpo do personagem e penalidade suave perto de paredes.
 *
 * Benefícios:
 * - Bots NUNCA entram em vãos em "V" onde não cabem nem ficam girando esquerda/direita.
 * - Bots planejam rotas reais contornando quarteirões e cortando caminho por esquinas livres.
 * - Ultraleve para celular (~2.600 células, < 0.15ms por consulta A*).
 */

const MIN_X = -47;
const MAX_X = 47;
const MIN_Z = -44;
const MAX_Z = 44;
const CELL = 1.8;

const COLS = Math.ceil((MAX_X - MIN_X) / CELL);
const ROWS = Math.ceil((MAX_Z - MIN_Z) / CELL);
const TOTAL = COLS * ROWS;

// Margem generosa para que frestas/vãos estreitos em "V" fiquem marcados como bloqueados
const MARGEM_OBSTACULO = 0.86;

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

    // 1. Carimba todos os obstáculos (prédios, árvores, postes, bancos) no grid
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || b.height < 0.45) continue;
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

    // 2. Penalidade suave nas células coladas em paredes (bots andam naturalmente pelo meio das vias!)
    for (let cz = 0; cz < ROWS; cz++) {
        for (let cx = 0; cx < COLS; cx++) {
            const id = idx(cx, cz);
            if (bloqueado[id]) continue;
            let vizinhosBloq = 0;
            for (let d = 0; d < 4; d++) {
                const nx = cx + DIRS_8[d][0];
                const nz = cz + DIRS_8[d][1];
                if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS || bloqueado[idx(nx, nz)]) {
                    vizinhosBloq++;
                }
            }
            if (vizinhosBloq >= 2) custoExtra[id] = 1.65;
            else if (vizinhosBloq === 1) custoExtra[id] = 1.32;
        }
    }

    function celulaLivreMaisProxima(cx, cz) {
        if (!bloqueado[idx(cx, cz)]) return { cx, cz };
        for (let r = 1; r <= 6; r++) {
            for (let dz = -r; dz <= r; dz++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
                    const nx = cx + dx;
                    const nz = cz + dz;
                    if (nx >= 0 && nx < COLS && nz >= 0 && nz < ROWS && !bloqueado[idx(nx, nz)]) {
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

    // Linha de visão no grid (supercover simples por amostragem) para suavizar o caminho (String Pulling)
    function linhaLivreNoGrid(ax, az, bx, bz) {
        const dist = Math.hypot(bx - ax, bz - az);
        const passos = Math.max(2, Math.ceil(dist / (CELL * 0.45)));
        for (let i = 1; i < passos; i++) {
            const t = i / passos;
            const cx = mundoParaCellX(ax + (bx - ax) * t);
            const cz = mundoParaCellZ(az + (bz - az) * t);
            if (bloqueado[idx(cx, cz)]) return false;
        }
        return true;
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

    function encontrarCaminho(ax, az, bx, bz) {
        const inicio = celulaLivreMaisProxima(mundoParaCellX(ax), mundoParaCellZ(az));
        const fim = celulaLivreMaisProxima(mundoParaCellX(bx), mundoParaCellZ(bz));
        if (!inicio || !fim) return [{ x: bx, z: bz }];

        const startId = idx(inicio.cx, inicio.cz);
        const goalId = idx(fim.cx, fim.cz);
        if (startId === goalId) {
            return [{ x: cellParaMundoX(fim.cx), z: cellParaMundoZ(fim.cz) }];
        }

        // Atalho O(1): se há linha totalmente livre no grid direto ao destino, vai reto sem rodar A*!
        const destX = cellParaMundoX(fim.cx);
        const destZ = cellParaMundoZ(fim.cz);
        if (linhaLivreNoGrid(ax, az, destX, destZ)) {
            return [{ x: destX, z: destZ }];
        }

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
                const dx = DIRS_8[d][0];
                const dz = DIRS_8[d][1];
                const nx = cx + dx;
                const nz = cz + dz;
                if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS) continue;
                const nid = idx(nx, nz);
                if (bloqueado[nid] || closedStamp[nid] === stampAtual) continue;

                // Impede cortar quinas diagonais encostando em prédio/árvore!
                if (dx !== 0 && dz !== 0) {
                    if (bloqueado[idx(cx + dx, cz)] || bloqueado[idx(cx, cz + dz)]) continue;
                }

                const tentG = gAtual + DIRS_8[d][2] * custoExtra[nid];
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
        bruto.reverse();
        if (bruto.length === 0) return [{ x: destX, z: destZ }];

        // String Pulling (remove waypoints redundantes quando há linha reta limpa!)
        const suavizado = [];
        let ancoraX = ax;
        let ancoraZ = az;
        let i = 0;
        while (i < bruto.length) {
            let maisLonge = i;
            for (let j = bruto.length - 1; j > i; j--) {
                if (linhaLivreNoGrid(ancoraX, ancoraZ, bruto[j].x, bruto[j].z)) {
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
    };
}
