// Módulo global reutilizável de Árvores Low-Poly (3 modelos x 3 cores).
// Mescla troncos e copas por material em cada bloco/quarteirão para manter alto FPS no celular.

export const CORES_ARVORES = Object.freeze({
    verdeEscuro: '#4a7a56',
    verdeClaro: '#81a65c',
    laranja: '#e29f46',
});

export const MODELOS_ARVORES = Object.freeze(['redonda', 'alongada', 'dupla']);

export function criarCacheArvores(scene) {
    const { StandardMaterial, Color3 } = BABYLON;

    function matFosco(nome, hex) {
        const m = new StandardMaterial(nome, scene);
        m.diffuseColor = Color3.FromHexString(hex).scale(0.56);
        m.specularColor = Color3.Black();
        m.freeze();
        return m;
    }

    const tronco = matFosco('mat_arvore_tronco', '#7e5d45');
    const copas = {
        verdeEscuro: matFosco('mat_arvore_verdeEscuro', CORES_ARVORES.verdeEscuro),
        verdeClaro: matFosco('mat_arvore_verdeClaro', CORES_ARVORES.verdeClaro),
        laranja: matFosco('mat_arvore_laranja', CORES_ARVORES.laranja),
    };

    return { tronco, copas };
}

/**
 * Monta um bloco de árvores e mescla todas as malhas estáticas por material.
 * @param {BABYLON.Scene} scene
 * @param {Array<{x:number, z:number, y?:number, modelo?:'redonda'|'alongada'|'dupla', cor?:'verdeEscuro'|'verdeClaro'|'laranja', escala?:number}>} specs
 * @param {ReturnType<typeof criarCacheArvores>} cache
 * @param {string} [prefixo='bloco']
 */
export function criarBlocoArvores(scene, specs, cache, prefixo = 'bloco') {
    const { Mesh, MeshBuilder } = BABYLON;
    const troncos = [];
    const gruposCopa = {
        verdeEscuro: [],
        verdeClaro: [],
        laranja: [],
    };
    const obstaculosTronco = [];

    for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        const modelo = s.modelo || 'redonda';
        const cor = gruposCopa[s.cor] ? s.cor : 'verdeEscuro';
        const esc = s.escala || 1;
        const baseY = s.y || 0;

        // Tronco
        const alturaTronco = (modelo === 'alongada' ? 1.85 : modelo === 'dupla' ? 1.75 : 1.65) * esc;
        const diamTronco = 0.24 * esc;
        const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
            height: alturaTronco,
            diameterTop: diamTronco * 0.78,
            diameterBottom: diamTronco * 1.08,
            tessellation: 7,
        }, scene);
        tronco.position.set(s.x, baseY + alturaTronco * 0.5, s.z);
        troncos.push(tronco);

        // Copa conforme o modelo
        const listaCopa = gruposCopa[cor];
        if (modelo === 'alongada') {
            const copa = MeshBuilder.CreateIcoSphere(`${prefixo}_cp_${i}`, {
                radius: 0.78 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copa.scaling.set(0.86, 1.65, 0.86);
            copa.position.set(s.x, baseY + alturaTronco + 0.82 * esc, s.z);
            listaCopa.push(copa);
        } else if (modelo === 'dupla') {
            const copaBase = MeshBuilder.CreateIcoSphere(`${prefixo}_cpA_${i}`, {
                radius: 0.96 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copaBase.scaling.set(1.08, 0.92, 1.08);
            copaBase.position.set(s.x, baseY + alturaTronco + 0.42 * esc, s.z);
            listaCopa.push(copaBase);

            const copaTopo = MeshBuilder.CreateIcoSphere(`${prefixo}_cpB_${i}`, {
                radius: 0.68 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copaTopo.position.set(s.x + 0.16 * esc, baseY + alturaTronco + 1.18 * esc, s.z - 0.10 * esc);
            listaCopa.push(copaTopo);
        } else {
            // 'redonda'
            const copa = MeshBuilder.CreateIcoSphere(`${prefixo}_cp_${i}`, {
                radius: 0.98 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copa.scaling.set(1.0, 1.06, 1.0);
            copa.position.set(s.x, baseY + alturaTronco + 0.52 * esc, s.z);
            listaCopa.push(copa);
        }

        obstaculosTronco.push({ x: s.x, z: s.z, w: 0.42 * esc, d: 0.42 * esc, height: alturaTronco });
    }

    const malhasSombra = [];
    const todasMalhas = [];

    if (troncos.length) {
        const mTronco = Mesh.MergeMeshes(troncos, true, true, undefined, false, false);
        if (mTronco) {
            mTronco.name = `${prefixo}_arvores_troncos`;
            mTronco.material = cache.tronco;
            mTronco.isPickable = false;
            mTronco.freezeWorldMatrix();
            mTronco.doNotSyncBoundingInfo = true;
            todasMalhas.push(mTronco);
            malhasSombra.push(mTronco);
        }
    }

    for (const [cor, lista] of Object.entries(gruposCopa)) {
        if (!lista.length) continue;
        const mCopa = Mesh.MergeMeshes(lista, true, true, undefined, false, false);
        if (mCopa) {
            mCopa.name = `${prefixo}_arvores_copa_${cor}`;
            mCopa.material = cache.copas[cor];
            mCopa.isPickable = false;
            mCopa.freezeWorldMatrix();
            mCopa.doNotSyncBoundingInfo = true;
            // Copas projetam sombra no chão, mas não recebem auto-sombra p/ evitar pontilhados nos triângulos planos
            todasMalhas.push(mCopa);
            malhasSombra.push(mCopa);
        }
    }

    return { todasMalhas, malhasSombra, obstaculosTronco };
}
