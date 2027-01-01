import { limitarPontoAoMundo } from '../fisica/limitesMundo.js';

const RAIO_CLONE = 0.28; // Mesma folga horizontal do personagem local.
const PASSO_MAXIMO = 0.18;

function penetrou(x, z, antesX, antesZ, obstaculos) {
    for (const b of obstaculos) {
        if ((b.height || 0) < 0.6) continue;
        const hw = b.w / 2 + RAIO_CLONE;
        const hd = b.d / 2 + RAIO_CLONE;
        const px = hw - Math.abs(x - b.x);
        const pz = hd - Math.abs(z - b.z);
        if (px <= 1e-6 || pz <= 1e-6) continue;
        const penAntes = Math.min(hw - Math.abs(antesX - b.x), hd - Math.abs(antesZ - b.z));
        // A origem encostada pode sair; nunca deixa a tentativa entrar mais fundo.
        if (Math.min(px, pz) >= penAntes - 1e-6) return true;
    }
    return false;
}

export function resolverMovimentoClone(antesX, antesZ, alvoX, alvoZ, limites, obstaculos) {
    let { x, z } = limitarPontoAoMundo(antesX, antesZ, limites, RAIO_CLONE);
    let bateu = false;
    const numPassos = Math.max(1, Math.ceil(Math.hypot(alvoX - x, alvoZ - z) / PASSO_MAXIMO));
    const dx = (alvoX - x) / numPassos;
    const dz = (alvoZ - z) / numPassos;
    for (let i = 0; i < numPassos; i++) {
        const tentativa = limitarPontoAoMundo(x + dx, z + dz, limites, RAIO_CLONE);
        if (Math.abs(tentativa.x - x - dx) > 1e-6 || Math.abs(tentativa.z - z - dz) > 1e-6) bateu = true;
        if (penetrou(tentativa.x, tentativa.z, x, z, obstaculos)) {
            // Testa os eixos separadamente para deslizar pela face do prédio.
            bateu = true;
            const passoX = limitarPontoAoMundo(tentativa.x, z, limites, RAIO_CLONE);
            if (!penetrou(passoX.x, passoX.z, x, z, obstaculos)) {
                x = passoX.x;
                z = passoX.z;
            }
            const passoZ = limitarPontoAoMundo(x, tentativa.z, limites, RAIO_CLONE);
            if (!penetrou(passoZ.x, passoZ.z, x, z, obstaculos)) {
                x = passoZ.x;
                z = passoZ.z;
            }
        } else {
            x = tentativa.x;
            z = tentativa.z;
        }
    }
    return { x, z, bateu };
}
