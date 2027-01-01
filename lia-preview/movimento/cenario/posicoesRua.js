/** Origem e destino de portais e de itens devem caber em um trecho livre do asfalto. */
export function criarSeletorRua(limites, piso, obstaculos) {
    const retangular = limites?.tipo === 'retangulo';
    const maxX = limites?.xMax ?? limites?.meiaLargura ?? 49;
    const maxZ = limites?.zMax ?? limites?.meiaProfundidade ?? 46;
    const minZ = limites?.zMin ?? -maxZ;

    function estaNaRuaLimpa(x, z, folga = 2.4) {
        if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
        if (retangular && (Math.abs(x) > maxX - 4.5 || z < minZ + 4.5 || z > maxZ - 4.5)) return false;
        if (piso.estaNoAsfalto && !piso.estaNoAsfalto(x, z)) return false;
        if (piso(x, z) > 0.02 || piso.surfaceType?.(x, z) === 'grama') return false;
        for (const b of obstaculos) {
            if (Math.abs(x - b.x) < b.w * 0.5 + folga && Math.abs(z - b.z) < b.d * 0.5 + folga) {
                return false;
            }
        }
        return true;
    }

    function encontrarPontoNaRua(x, z) {
        const cxBase = retangular ? Math.max(5 - maxX, Math.min(maxX - 5, x)) : x;
        const czBase = retangular ? Math.max(minZ + 5, Math.min(maxZ - 5, z)) : z;
        if (estaNaRuaLimpa(cxBase, czBase)) return { x: cxBase, y: piso(cxBase, czBase), z: czBase };
        for (let raio = 2; raio <= 36; raio += 2) {
            for (let i = 0; i < 16; i++) {
                const ang = i * Math.PI / 8;
                const cx = cxBase + Math.cos(ang) * raio;
                const cz = czBase + Math.sin(ang) * raio;
                if (estaNaRuaLimpa(cx, cz)) return { x: cx, y: piso(cx, cz), z: cz };
            }
        }
        // A interseção central é a reserva da Cidade. Valide também este ponto.
        if (estaNaRuaLimpa(0, 0)) return { x: 0, y: piso(0, 0), z: 0 };
        if (retangular) {
            for (let z = Math.ceil(minZ + 4.5); z <= maxZ - 4.5; z++) {
                for (let x = Math.ceil(4.5 - maxX); x <= maxX - 4.5; x++) {
                    if (estaNaRuaLimpa(x, z)) return { x, y: piso(x, z), z };
                }
            }
        }
        throw new Error('O mapa precisa de pelo menos um ponto livre para portais.');
    }

    return { estaNaRuaLimpa, encontrarPontoNaRua };
}
