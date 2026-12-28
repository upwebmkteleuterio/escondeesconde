/**
 * Efeito de Fumaça Estilizada ao Ser Capturado — HIDEFALL.
 *
 * - Usa Object Pooling (14 nuvens leves pré-criadas 1 única vez): 0% de custo em repouso
 *   e zero Garbage Collection durante o gameplay no celular.
 * - Ao disparar `estourar(pos)`, as nuvens sobem, expandem e se dissipam suavemente em ~1,6s.
 */

export function criarFumacaCaptura(scene) {
    const TOTAL_NUVENS = 14;
    const matBase = new BABYLON.StandardMaterial('hfSmokeCaptureMat', scene);
    matBase.diffuseColor = new BABYLON.Color3(0.78, 0.86, 0.96);
    matBase.emissiveColor = new BABYLON.Color3(0.28, 0.42, 0.58);
    matBase.specularColor = BABYLON.Color3.Black();
    matBase.disableLighting = true;
    matBase.alpha = 0;

    const nuvens = [];
    for (let i = 0; i < TOTAL_NUVENS; i++) {
        const mat = matBase.clone(`hfSmokeMat_${i}`);
        const mesh = BABYLON.MeshBuilder.CreateIcoSphere(
            `hfSmokePuff_${i}`,
            { radius: 0.28, subdivisions: 1 },
            scene
        );
        mesh.material = mat;
        mesh.isPickable = false;
        mesh.receiveShadows = false;
        mesh.setEnabled(false);
        nuvens.push({
            mesh,
            mat,
            ativa: false,
            idade: 0,
            vida: 1.5,
            vx: 0,
            vy: 0,
            vz: 0,
            escalaIni: 0.5,
            escalaFim: 2.1,
        });
    }

    let ativasCount = 0;

    function estourar(pos) {
        if (!pos) return;
        for (let i = 0; i < TOTAL_NUVENS; i++) {
            const p = nuvens[i];
            const ang = (i / TOTAL_NUVENS) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
            const raio = 0.15 + Math.random() * 0.35;
            const velHoriz = 0.55 + Math.random() * 1.15;

            p.ativa = true;
            p.idade = 0;
            p.vida = 1.25 + Math.random() * 0.55;
            p.vx = Math.cos(ang) * velHoriz;
            p.vy = 0.95 + Math.random() * 1.15;
            p.vz = Math.sin(ang) * velHoriz;
            p.escalaIni = 0.45 + Math.random() * 0.35;
            p.escalaFim = 1.75 + Math.random() * 0.85;

            p.mesh.position.set(
                pos.x + Math.cos(ang) * raio,
                (pos.y || 0) + 0.55 + Math.random() * 0.85,
                pos.z + Math.sin(ang) * raio
            );
            p.mesh.scaling.setAll(p.escalaIni);
            p.mat.alpha = 0.78;
            p.mesh.setEnabled(true);
        }
        ativasCount = TOTAL_NUVENS;
    }

    function atualizar(dt) {
        if (ativasCount <= 0 || dt <= 0) return;
        let restantes = 0;
        for (let i = 0; i < TOTAL_NUVENS; i++) {
            const p = nuvens[i];
            if (!p.ativa) continue;
            p.idade += dt;
            if (p.idade >= p.vida) {
                p.ativa = false;
                p.mesh.setEnabled(false);
                continue;
            }
            restantes++;
            const t = p.idade / p.vida;
            const amort = 1 - t * 0.65;
            p.mesh.position.x += p.vx * amort * dt;
            p.mesh.position.y += p.vy * amort * dt;
            p.mesh.position.z += p.vz * amort * dt;

            const esc = p.escalaIni + (p.escalaFim - p.escalaIni) * (1 - (1 - t) * (1 - t));
            p.mesh.scaling.setAll(esc);
            p.mat.alpha = Math.max(0, 0.78 * (1 - t) * (1 - t));
        }
        ativasCount = restantes;
    }

    return { estourar, atualizar };
}
