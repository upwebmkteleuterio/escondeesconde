// Módulo global reutilizável de Árvores Low-Poly (3 modelos x 3 cores):
// - 'redonda': copa esférica facetada clássica
// - 'pontuda': copa cônica/gota realmente pontuda para cima (sem parecer bola esticada)
// - 'tripla': 1 copa maior central + 2 copas menores laterais sustentadas por 3 galhos
// Mescla troncos/galhos e copas por material em cada bloco para manter alto FPS no celular.

export const CORES_ARVORES = Object.freeze({
    verdeEscuro: '#4a7a56',
    verdeClaro: '#81a65c',
    laranja: '#f2cf58',
});

export const MODELOS_ARVORES = Object.freeze(['redonda', 'pontuda', 'tripla']);

export function criarCacheArvores(scene) {
    const { StandardMaterial, Color3 } = BABYLON;

    function matFosco(nome, hex, escala = 0.56) {
        const m = new StandardMaterial(nome, scene);
        m.diffuseColor = Color3.FromHexString(hex).scale(escala);
        m.specularColor = Color3.Black();
        m.freeze();
        return m;
    }

    const tronco = matFosco('mat_arvore_tronco', '#7e5d45');
    const copas = {
        verdeEscuro: matFosco('mat_arvore_verdeEscuro', CORES_ARVORES.verdeEscuro),
        verdeClaro: matFosco('mat_arvore_verdeClaro', CORES_ARVORES.verdeClaro),
        laranja: matFosco('mat_arvore_laranja', CORES_ARVORES.laranja, 0.64),
    };

    return { tronco, copas };
}

/**
 * Cria um segmento de galho inclinado ligando dois pontos 3D.
 */
function criarGalho(scene, nome, origem, destino, diamBase, diamPonta) {
    const { MeshBuilder, Vector3, Quaternion } = BABYLON;
    const delta = destino.subtract(origem);
    const comprimento = delta.length();
    const galho = MeshBuilder.CreateCylinder(nome, {
        height: comprimento,
        diameterBottom: diamBase,
        diameterTop: diamPonta,
        tessellation: 6,
    }, scene);
    galho.position.copyFrom(origem.add(destino).scale(0.5));
    const dir = delta.normalize();
    galho.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir, new Quaternion());
    return galho;
}

/**
 * Cria a copa pontuda low-poly real (perfil de gota/cipreste afinando até uma ponta limpa no topo).
 */
function criarCopaPontuda(scene, nome, esc) {
    const { MeshBuilder, Vector3 } = BABYLON;
    const perfil = [
        new Vector3(0.01 * esc, 0.00 * esc, 0),
        new Vector3(0.42 * esc, 0.14 * esc, 0),
        new Vector3(0.84 * esc, 0.56 * esc, 0),
        new Vector3(0.76 * esc, 1.12 * esc, 0),
        new Vector3(0.46 * esc, 1.72 * esc, 0),
        new Vector3(0.16 * esc, 2.18 * esc, 0),
        new Vector3(0.00 * esc, 2.42 * esc, 0),
    ];
    const copa = MeshBuilder.CreateLathe(nome, {
        shape: perfil,
        tessellation: 7,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    }, scene);
    copa.convertToFlatShadedMesh();
    return copa;
}

/**
 * Monta um bloco de árvores e mescla todas as malhas estáticas por material.
 * @param {BABYLON.Scene} scene
 * @param {Array<{x:number, z:number, y?:number, modelo?:'redonda'|'pontuda'|'tripla', cor?:'verdeEscuro'|'verdeClaro'|'laranja', escala?:number, rotacao?:number}>} specs
 * @param {ReturnType<typeof criarCacheArvores>} cache
 * @param {string} [prefixo='bloco']
 */
export function criarBlocoArvores(scene, specs, cache, prefixo = 'bloco') {
    const { Mesh, MeshBuilder, Vector3 } = BABYLON;
    const troncos = [];
    const gruposCopa = {
        verdeEscuro: [],
        verdeClaro: [],
        laranja: [],
    };
    const obstaculosTronco = [];

    for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        // Compatibilidade com nomes antigos caso algum arquivo ainda passe 'alongada' ou 'dupla'
        const modelo = s.modelo === 'alongada' ? 'pontuda'
            : s.modelo === 'dupla' ? 'tripla'
            : (s.modelo || 'redonda');
        const cor = gruposCopa[s.cor] ? s.cor : 'verdeEscuro';
        const esc = s.escala || 1;
        const baseY = s.y || 0;
        const rot = s.rotacao ?? ((i * 1.7) % (Math.PI * 2));
        const listaCopa = gruposCopa[cor];

        if (modelo === 'pontuda') {
            const alturaTronco = 1.55 * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaTronco,
                diameterTop: 0.16 * esc,
                diameterBottom: 0.25 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(s.x, baseY + alturaTronco * 0.5, s.z);
            troncos.push(tronco);

            const copa = criarCopaPontuda(scene, `${prefixo}_cp_${i}`, esc);
            copa.position.set(s.x, baseY + alturaTronco - 0.14 * esc, s.z);
            copa.rotation.y = rot;
            listaCopa.push(copa);
            obstaculosTronco.push({ x: s.x, z: s.z, w: 0.40 * esc, d: 0.40 * esc, height: alturaTronco });
        } else if (modelo === 'tripla') {
            // Tronco central segurando a copa maior + 2 galhos laterais segurando 2 copas menores
            const alturaCentral = 2.05 * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaCentral,
                diameterTop: 0.14 * esc,
                diameterBottom: 0.26 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(s.x, baseY + alturaCentral * 0.5, s.z);
            troncos.push(tronco);

            // Copa central maior no topo do galho central
            const copaMaior = MeshBuilder.CreateIcoSphere(`${prefixo}_cpM_${i}`, {
                radius: 0.86 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copaMaior.position.set(s.x, baseY + alturaCentral + 0.50 * esc, s.z);
            listaCopa.push(copaMaior);

            // 2 galhos menores em lados opostos/assimétricos segurando 2 bolinhas menores
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);

            const ramo1Origem = new Vector3(s.x, baseY + 1.15 * esc, s.z);
            const ramo1Fim = new Vector3(s.x + cosR * 0.68 * esc, baseY + 1.72 * esc, s.z + sinR * 0.68 * esc);
            troncos.push(criarGalho(scene, `${prefixo}_g1_${i}`, ramo1Origem, ramo1Fim, 0.13 * esc, 0.08 * esc));

            const copa1 = MeshBuilder.CreateIcoSphere(`${prefixo}_cp1_${i}`, {
                radius: 0.56 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copa1.position.copyFrom(ramo1Fim.add(new Vector3(cosR * 0.14 * esc, 0.26 * esc, sinR * 0.14 * esc)));
            listaCopa.push(copa1);

            const cosR2 = Math.cos(rot + 2.35);
            const sinR2 = Math.sin(rot + 2.35);
            const ramo2Origem = new Vector3(s.x, baseY + 0.95 * esc, s.z);
            const ramo2Fim = new Vector3(s.x + cosR2 * 0.64 * esc, baseY + 1.48 * esc, s.z + sinR2 * 0.64 * esc);
            troncos.push(criarGalho(scene, `${prefixo}_g2_${i}`, ramo2Origem, ramo2Fim, 0.12 * esc, 0.08 * esc));

            const copa2 = MeshBuilder.CreateIcoSphere(`${prefixo}_cp2_${i}`, {
                radius: 0.48 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copa2.position.copyFrom(ramo2Fim.add(new Vector3(cosR2 * 0.12 * esc, 0.22 * esc, sinR2 * 0.12 * esc)));
            listaCopa.push(copa2);

            obstaculosTronco.push({ x: s.x, z: s.z, w: 0.44 * esc, d: 0.44 * esc, height: alturaCentral });
        } else {
            // 'redonda' clássica
            const alturaTronco = 1.65 * esc;
            const tronco = MeshBuilder.CreateCylinder(`${prefixo}_tr_${i}`, {
                height: alturaTronco,
                diameterTop: 0.17 * esc,
                diameterBottom: 0.26 * esc,
                tessellation: 7,
            }, scene);
            tronco.position.set(s.x, baseY + alturaTronco * 0.5, s.z);
            troncos.push(tronco);

            const copa = MeshBuilder.CreateIcoSphere(`${prefixo}_cp_${i}`, {
                radius: 0.96 * esc,
                subdivisions: 2,
                flat: true,
            }, scene);
            copa.position.set(s.x, baseY + alturaTronco + 0.52 * esc, s.z);
            listaCopa.push(copa);
            obstaculosTronco.push({ x: s.x, z: s.z, w: 0.42 * esc, d: 0.42 * esc, height: alturaTronco });
        }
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
            todasMalhas.push(mCopa);
            malhasSombra.push(mCopa);
        }
    }

    return { todasMalhas, malhasSombra, obstaculosTronco };
}
