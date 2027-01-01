import { LIMITES_CIDADE, LARGURA_AVENIDA, ROTATORIA, COMPRIMENTO_VIA_EXTERIOR, desvioViaExterior } from './layoutCidade.js';

export function criarTerminaisCidade(scene, materiais, sombras) {
    const { Mesh, MeshBuilder, Vector3, VertexBuffer } = BABYLON;
    const { asfalto, grama, calcada, meioFio, amarelo, branco } = materiais;
    const { z, raio, ilha } = ROTATORIA;
    const solo = MeshBuilder.CreateGround('CidadeTerrenoExterior', { width: 151, height: 152 }, scene);
    solo.position.set(0, -0.045, -8);
    solo.material = grama;
    const uvSolo = solo.getVerticesData(VertexBuffer.UVKind);
    for (let i = 0; i < uvSolo.length; i++) uvSolo[i] *= 26;
    solo.setVerticesData(VertexBuffer.UVKind, uvSolo);

    const via = (nome, minX, maxX, altura, mat, de = 0, ate = 1) => {
        const trilha = x => Array.from({ length: 9 }, (_, i) => {
            const t = de + (ate - de) * i / 8;
            return new Vector3(x + desvioViaExterior(t), altura, LIMITES_CIDADE.zMin - COMPRIMENTO_VIA_EXTERIOR * t);
        });
        const m = MeshBuilder.CreateRibbon(nome, {
            pathArray: [trilha(minX), trilha(maxX)],
            sideOrientation: Mesh.DOUBLESIDE,
        }, scene);
        m.material = mat;
        const uv = m.getVerticesData(VertexBuffer.UVKind);
        const posicoes = m.getVerticesData(VertexBuffer.PositionKind);
        const larga = mat === asfalto || mat === calcada;
        for (let i = 0, pos = 0; i < uv.length; i += 2, pos += 3) {
            const t = (LIMITES_CIDADE.zMin - posicoes[pos + 2]) / COMPRIMENTO_VIA_EXTERIOR;
            uv[i] = (posicoes[pos] - desvioViaExterior(t) - minX) / (larga ? 4 : maxX - minX);
            uv[i + 1] = t * (larga ? COMPRIMENTO_VIA_EXTERIOR / 4 : 1);
        }
        m.setVerticesData(VertexBuffer.UVKind, uv);
        m.isPickable = false;
        m.freezeWorldMatrix();
        return m;
    };

    const metade = LARGURA_AVENIDA / 2;
    const estrada = via('EstradaExterior', -metade, metade, 0, asfalto);
    via('EstradaExteriorFaixaDupla', -0.36, 0.36, 0.015, amarelo);
    const tracos = [];
    for (const x of [-2.75, 2.75]) {
        for (const inicio of [1.1, 5.2, 9.3, 13.4, 17.5]) {
            tracos.push(via('EstradaTraco', x - 0.14, x + 0.14, 0.016, branco,
                inicio / COMPRIMENTO_VIA_EXTERIOR, (inicio + 1.7) / COMPRIMENTO_VIA_EXTERIOR));
        }
    }
    const faixas = Mesh.MergeMeshes(tracos, true, true);
    faixas.name = 'EstradaExteriorFaixasBrancas';
    faixas.material = branco;
    faixas.isPickable = false;
    faixas.freezeWorldMatrix();
    for (const lado of [-1, 1]) {
        const borda = metade * lado;
        via('EstradaExteriorAcostamento', Math.min(borda, borda + lado * 0.65),
            Math.max(borda, borda + lado * 0.65), 0.005, calcada);
    }

    const encaixe = MeshBuilder.CreateGround('RotatoriaAcesso', { width: LARGURA_AVENIDA, height: 6.0 }, scene);
    encaixe.position.set(0, 0.001, 43.8);
    encaixe.material = asfalto;
    const disco = (nome, raioDisco, altura, mat) => {
        const m = MeshBuilder.CreateDisc(nome, { radius: raioDisco, tessellation: 44, sideOrientation: Mesh.DOUBLESIDE }, scene);
        m.rotation.x = Math.PI / 2;
        m.position.set(0, altura, z);
        m.material = mat;
        return m;
    };
    const borda = disco('RotatoriaBorda', raio + 0.23, 0.008, meioFio);
    const piso = disco('RotatoriaPista', raio, 0.023, asfalto);
    const uv = piso.getVerticesData(VertexBuffer.UVKind);
    for (let i = 0; i < uv.length; i++) uv[i] *= 3.8;
    piso.setVerticesData(VertexBuffer.UVKind, uv);
    // Cobre o arco externo na boca da avenida, formando uma única pista contínua.
    const boca = MeshBuilder.CreateGround('RotatoriaBoca', { width: LARGURA_AVENIDA - 0.05, height: 4.8 }, scene);
    boca.position.set(0, 0.029, 41.0);
    boca.material = asfalto;
    const ilhaBase = MeshBuilder.CreateCylinder('RotatoriaMeioFio', {
        diameter: ilha * 2, height: 0.15, tessellation: 36,
    }, scene);
    ilhaBase.position.set(0, 0.085, z);
    ilhaBase.material = meioFio;
    const ilhaGrama = disco('RotatoriaIlha', ilha - 0.16, 0.162, grama);

    const marcas = [];
    for (const graus of [-55, 45, 153, 212]) {
        const angulo = graus * Math.PI / 180;
        const r = (raio + ilha) / 2;
        const seta = MeshBuilder.CreateGround('RotatoriaSeta', { width: 0.12, height: 0.85 }, scene);
        const x = Math.cos(angulo) * r;
        const zz = z + Math.sin(angulo) * r;
        const rumo = Math.atan2(-Math.sin(angulo), Math.cos(angulo));
        seta.rotation.y = rumo;
        seta.position.set(x, 0.042, zz);
        marcas.push(seta);
        for (const lado of [-1, 1]) {
            const aleta = MeshBuilder.CreateGround('RotatoriaSetaPonta', { width: 0.115, height: 0.44 }, scene);
            aleta.rotation.y = rumo + lado * 0.62;
            aleta.position.set(
                x + Math.sin(rumo) * 0.29 + lado * Math.cos(rumo) * 0.12,
                0.042,
                zz + Math.cos(rumo) * 0.29 - lado * Math.sin(rumo) * 0.12
            );
            marcas.push(aleta);
        }
    }
    const setas = Mesh.MergeMeshes(marcas, true, true);
    setas.name = 'RotatoriaSinalizacao';
    setas.material = branco;
    for (const m of [solo, estrada, encaixe, borda, piso, boca, ilhaBase, ilhaGrama]) sombras?.registrar([m], false);
    for (const m of [solo, estrada, encaixe, borda, piso, boca, ilhaBase, ilhaGrama, setas]) {
        m.isPickable = false;
        m.freezeWorldMatrix();
    }
}
