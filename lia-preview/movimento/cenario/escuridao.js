// Sistema leve de Escurecimento Real em Becos e Sombras (Light Probe / Sky Occlusion).
// Calcula matematicamente o quanto um personagem está cercado por paredes altas (beco)
// e bloqueado do sol/lua, escurecendo suavemente sua iluminação sem custo de GPU.

const ALTURA_MINIMA_PAREDE = 1.8;

// Verifica se um raio 2D (origem -> direção solar) atinge algum prédio alto o suficiente para fazer sombra.
function estaNaSombraSolar(px, py, pz, dirParaLuz, buildingData) {
    const dx = dirParaLuz.x;
    const dy = dirParaLuz.y;
    const dz = dirParaLuz.z;
    if (dy <= 0.02) return true;

    for (let i = 0; i < buildingData.length; i++) {
        const b = buildingData[i];
        if (b.height < ALTURA_MINIMA_PAREDE) continue;

        const minX = b.x - b.w * 0.5;
        const maxX = b.x + b.w * 0.5;
        const minZ = b.z - b.d * 0.5;
        const maxZ = b.z + b.d * 0.5;

        let tMin = 0.08;
        let tMax = 42.0;

        if (Math.abs(dx) < 1e-6) {
            if (px < minX || px > maxX) continue;
        } else {
            let t1 = (minX - px) / dx;
            let t2 = (maxX - px) / dx;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) continue;
        }

        if (Math.abs(dz) < 1e-6) {
            if (pz < minZ || pz > maxZ) continue;
        } else {
            let t1 = (minZ - pz) / dz;
            let t2 = (maxZ - pz) / dz;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) continue;
        }

        // Altura do raio ao entrar no volume do prédio
        const alturaRaio = py + dy * tMin;
        if (alturaRaio < b.height) return true;
    }
    return false;
}

// Mede o confinamento de beco (Sky Occlusion) somando a proximidade de paredes altas ao redor.
function medirConfinamentoBeco(px, pz, alcance, buildingData) {
    if (alcance <= 0.1) return 0;
    let oclusao = 0;
    for (let i = 0; i < buildingData.length; i++) {
        const b = buildingData[i];
        if (b.height < ALTURA_MINIMA_PAREDE) continue;
        const distX = Math.max(0, Math.abs(px - b.x) - b.w * 0.5);
        const distZ = Math.max(0, Math.abs(pz - b.z) - b.d * 0.5);
        const dist = Math.hypot(distX, distZ);
        if (dist >= alcance) continue;
        const t = 1 - dist / alcance;
        const pesoAltura = Math.min(1, b.height / 5.5);
        // 1 parede encostada contribui ~0.46; 2 paredes (beco ou quina) chegam perto de 0.9-1.0
        oclusao += t * t * (0.48 + 0.18 * pesoAltura);
    }
    return Math.min(1, oclusao);
}

export function criarSistemaEscuridao(buildingData, dirLight, obterLuzPoste = null) {
    const estado = {
        ativo: true,
        forca: 0.75,      // 0..1 (intensidade do escurecimento em becos/sombras)
        alcance: 3.6,     // metros (distância a partir da parede onde começa a escurecer)
        nivelAtual: 0,    // 0..1 (valor atual da Lia, útil p/ HUD e futura mecânica stealth)
    };

    const dirParaLuz = new BABYLON.Vector3();

    function calcularAlvo(pos, ehNoite) {
        if (!estado.ativo || estado.forca <= 0.001) return 0;
        dirParaLuz.copyFrom(dirLight.direction).normalize().scaleInPlace(-1);

        const beco = medirConfinamentoBeco(pos.x, pos.z, estado.alcance, buildingData);
        const naSombra = estaNaSombraSolar(pos.x, pos.y + 1.0, pos.z, dirParaLuz, buildingData) ? 1 : 0;

        // Sombra aberta contribui um pouco; beco fechado + sombra chega perto de 100%
        let combinado = Math.min(1, beco * 0.78 + naSombra * (ehNoite ? 0.34 : 0.26) + beco * naSombra * 0.25);

        // À noite, estar debaixo de um poste aceso reduz a escuridão sobre o personagem
        if (ehNoite && obterLuzPoste) {
            const luzPoste = obterLuzPoste(pos.x, pos.z, true);
            combinado *= Math.max(0.08, 1 - luzPoste * 0.92);
        }
        return combinado;
    }

    /**
     * Cria um controlador individual de escurecimento para um personagem (Lia ou bot).
     * Ajusta directIntensity dos PBRMaterials sem alterar as cores personalizadas do jogador.
     */
    function criarControladorPersonagem(malhas, registrarComoJogador = false) {
        const materiais = new Set();
        const bases = new Map();
        for (const malha of malhas) {
            const mat = malha?.material;
            if (!mat || materiais.has(mat)) continue;
            materiais.add(mat);
            if (typeof mat.directIntensity === 'number') {
                bases.set(mat, mat.directIntensity);
            }
        }

        let suavizado = 0;
        let luzPosteSuave = 0;

        return function atualizar(dt, pos, ehNoite) {
            const alvo = calcularAlvo(pos, ehNoite);
            const k = 1 - Math.exp(-Math.max(0.001, dt) * 7.5);
            suavizado += (alvo - suavizado) * k;
            if (suavizado < 0.002 && alvo === 0) suavizado = 0;

            const alvoPoste = (ehNoite && obterLuzPoste) ? obterLuzPoste(pos.x, pos.z, true) : 0;
            luzPosteSuave += (alvoPoste - luzPosteSuave) * k;
            if (luzPosteSuave < 0.002 && alvoPoste === 0) luzPosteSuave = 0;

            if (registrarComoJogador) estado.nivelAtual = suavizado;

            // À noite, becos ficam bem escuros; embaixo de um poste aceso, a Lia fica mais iluminada e levemente amarelada!
            const reducaoMax = ehNoite ? 0.86 : 0.62;
            const fatorLuz = Math.max(0.12, 1 - suavizado * estado.forca * reducaoMax) + luzPosteSuave * 0.45;

            for (const [mat, base] of bases.entries()) {
                mat.directIntensity = base * fatorLuz;
                if (mat.emissiveColor) {
                    mat.emissiveColor.set(
                        luzPosteSuave * 0.085,
                        luzPosteSuave * 0.062,
                        luzPosteSuave * 0.022
                    );
                }
            }
            return suavizado;
        };
    }

    function obterVinhetaBeco(ehNoite) {
        if (!estado.ativo) return 0;
        const mult = ehNoite ? 0.34 : 0.20;
        return estado.nivelAtual * estado.forca * mult;
    }

    return {
        estado,
        criarControladorPersonagem,
        obterVinhetaBeco,
        setAtivo(ativo) { estado.ativo = Boolean(ativo); },
        setForca(valor) { estado.forca = Math.max(0, Math.min(1, valor)); },
        setAlcance(metros) { estado.alcance = Math.max(1.2, Math.min(7.0, metros)); },
    };
}
