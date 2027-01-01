/** Limita um ponto à área jogável, com folga opcional para o corpo do personagem. */
export function limitarPontoAoMundo(x, z, limites, margem = 0) {
    if (limites?.tipo === 'circulo') {
        const raio = Math.max(0, limites.raio - margem);
        const distancia = Math.hypot(x, z);
        if (distancia > raio) {
            const escala = raio / distancia;
            return { x: x * escala, z: z * escala };
        }
        return { x, z };
    }
    const maxX = limites?.xMax ?? 48;
    const maxZ = limites?.zMax ?? 45;
    const minZ = limites?.zMin ?? -maxZ;
    return {
        x: Math.max(-maxX + margem, Math.min(maxX - margem, x)),
        z: Math.max(minZ + margem, Math.min(maxZ - margem, z)),
    };
}
