// Guarda somente a última pisada de cada personagem. O cérebro recebe uma pista estéreo, sem posição ou identidade.
export function criarAudicaoPassos(volumePasso3D, agoraMs) {
    const passos = new Map();

    function registrar(id, pos, correndo) {
        const passo = passos.get(id) || {};
        passo.x = pos.x;
        passo.z = pos.z;
        passo.correndo = correndo;
        passo.tempo = agoraMs();
        passos.set(id, passo);
    }

    function ouvir(ouvinte) {
        const agora = agoraMs();
        const direitaX = Math.cos(ouvinte.heading || 0);
        const direitaZ = -Math.sin(ouvinte.heading || 0);
        let direcao = null;
        let maiorVolume = 0;
        for (const [id, passo] of passos) {
            if (agora - passo.tempo > 650) {
                passos.delete(id);
                continue;
            }
            if (id === ouvinte.id) continue;
            const dx = passo.x - ouvinte.x;
            const dz = passo.z - ouvinte.z;
            const distancia = Math.hypot(dx, dz);
            const volume = volumePasso3D(distancia, passo.correndo);
            if (volume < 0.02 || volume <= maiorVolume) continue;
            const pan = distancia > 0.05 ? (dx * direitaX + dz * direitaZ) / distancia : 0;
            direcao = pan < -0.3 ? -1 : pan > 0.3 ? 1 : 0;
            maiorVolume = volume;
        }
        return direcao;
    }

    return { registrar, ouvir };
}
