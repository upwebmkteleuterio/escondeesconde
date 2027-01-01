import { LIMITES_CIDADE } from './layoutCidade.js';

function material(scene, nome, cor, emissiva) {
    const { StandardMaterial, Color3 } = BABYLON;
    const mat = new StandardMaterial(nome, scene);
    mat.diffuseColor = Color3.FromHexString(cor);
    mat.specularColor = Color3.Black();
    if (emissiva) mat.emissiveColor = Color3.FromHexString(emissiva);
    return mat;
}

function criarCaixa(scene, nome, x, y, z, w, h, d) {
    const mesh = BABYLON.MeshBuilder.CreateBox(nome, { width: w, height: h, depth: d }, scene);
    mesh.position.set(x, y, z);
    return mesh;
}

// Perfil extrudado em tiras entre duas linhas de mesma ordem (frente, verso e bordas).
function criarPerfil(scene, nome, superior, inferior, centroZ, profundidade, { topo = true, base = true } = {}) {
    const { Mesh, VertexData } = BABYLON;
    const posicoes = [];
    const indices = [];
    const quad = (a, b, c, d) => {
        const i = posicoes.length / 3;
        posicoes.push(...a, ...b, ...c, ...d);
        indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
    };
    const frente = centroZ + profundidade / 2;
    const verso = centroZ - profundidade / 2;
    for (let i = 1; i < superior.length; i++) {
        const a = superior[i - 1];
        const b = superior[i];
        const c = inferior[i];
        const d = inferior[i - 1];
        quad([...b, frente], [...a, frente], [...d, frente], [...c, frente]);
        quad([...a, verso], [...b, verso], [...c, verso], [...d, verso]);
        if (topo) quad([...a, frente], [...b, frente], [...b, verso], [...a, verso]);
        if (base) quad([...d, verso], [...c, verso], [...c, frente], [...d, frente]);
    }
    const ultimo = superior.length - 1;
    quad([...superior[0], frente], [...superior[0], verso], [...inferior[0], verso], [...inferior[0], frente]);
    quad([...superior[ultimo], verso], [...superior[ultimo], frente], [...inferior[ultimo], frente], [...inferior[ultimo], verso]);
    const mesh = new Mesh(nome, scene);
    const dados = new VertexData();
    dados.positions = posicoes;
    dados.indices = indices;
    dados.normals = [];
    dados.uvs = [];
    for (let i = 0; i < posicoes.length; i += 3) dados.uvs.push(posicoes[i] / 4, posicoes[i + 1] / 4);
    VertexData.ComputeNormals(posicoes, indices, dados.normals);
    dados.applyToMesh(mesh);
    return mesh;
}

function criarLetreiro(scene, z) {
    const { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial } = BABYLON;
    const tex = new DynamicTexture('EntradaLetreiroAtlas', { width: 1024, height: 256 }, scene, true);
    tex.hasAlpha = true;
    const ctx = tex.getContext();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 118px system-ui, sans-serif';
    ctx.shadowColor = '#332b27';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#dcc6ad';
    const letras = [...'HIDEFALL'];
    letras.forEach((letra, i) => ctx.fillText(letra, 512 + (i - 3.5) * 115, 186));

    ctx.shadowColor = '#ffcf90';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#fff0ca';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'miter';
    ctx.translate(512, 0);
    ctx.scale(1.62, 1);
    ctx.translate(-512, 0);
    for (const pontos of [
        [[386, 91], [464, 27], [518, 71], [567, 37], [638, 91]],
        [[459, 68], [512, 16], [560, 61]],
    ]) {
        ctx.beginPath();
        pontos.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
    }
    tex.update();

    const mat = new StandardMaterial('EntradaLetreiroMat', scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.77, 0.68, 0.54);
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true;
    mat.specularColor = Color3.Black();
    const sinal = MeshBuilder.CreatePlane('EntradaLetreiro', { width: 5.0, height: 1.52, sideOrientation: Mesh.DOUBLESIDE }, scene);
    sinal.rotation.y = Math.PI;
    sinal.position.set(0, 6.65, z);
    sinal.material = mat;
    sinal.isPickable = false;
    sinal.freezeWorldMatrix();
    mat.freeze();
}

export function criarEntradaCidade(scene, buildingData, cameraObstacleMeshes, sombras) {
    const { Mesh, MeshBuilder } = BABYLON;
    const z = LIMITES_CIDADE.zMin;
    const pedra = material(scene, 'EntradaPedraClara', '#cbb298');
    const fascia = material(scene, 'EntradaFascia', '#a99987');
    const saia = material(scene, 'EntradaPerfilInferior', '#796e62');
    const rosa = material(scene, 'EntradaMuroRosa', '#cb9d92');
    const luz = material(scene, 'EntradaLinhaQuente', '#e1aa68', '#ffdd9b');
    const grama = material(scene, 'EntradaJardineiraGrama', '#526e30');
    const folhas = ['#527338', '#719342', '#3d5c2a'].map((cor, i) => material(scene, 'EntradaFolhagem' + i, cor));
    const grupos = new Map();
    const incluir = (mat, mesh) => {
        if (!grupos.has(mat)) grupos.set(mat, []);
        grupos.get(mat).push(mesh);
    };
    const caixa = (mat, x, y, zz, w, h, d) =>
        incluir(mat, criarCaixa(scene, 'EntradaPeca', x, y, zz, w, h, d));

    const fundo = 1.64;
    const perfilX = [-6.57, -5.55, -4.35, -3.15, -1.85, -0.7, 0.7, 1.85, 3.15, 4.35, 5.55, 6.57];
    const arco = perfilX.map(x => [x, 5.31 - 0.021 * x * x]);
    const travessa = perfilX.map(x => [x, 7.19 - 0.018 * Math.abs(x)]);
    // A faixa escura e a fachada se encontram na mesma linha, sem faces internas ou fundos sobrepostos.
    const juntaFriso = arco.map(([x, y]) => [x, y + 0.31]);
    incluir(fascia, criarPerfil(scene, 'PortalArco', travessa, juntaFriso, z, fundo, { base: false }));
    incluir(saia, criarPerfil(scene, 'PortalFrisoInferior', juntaFriso, arco, z, fundo, { topo: false }));

    incluir(fascia, criarPerfil(scene, 'PortalCoroamento',
        [[-6.9, 7.41], [0, 8.02], [6.9, 7.41]],
        [[-6.9, 6.86], [0, 6.86], [6.9, 6.86]], z - 0.1, 1.54));
    incluir(pedra, criarPerfil(scene, 'PortalCapaSuperior',
        [[-7.02, 7.5], [0, 8.11], [7.02, 7.5]],
        [[-7.02, 7.36], [0, 7.97], [7.02, 7.36]], z - 0.1, 1.94));
    caixa(pedra, 0, 6.91, z + 0.54, 14.62, 0.14, 0.73);
    caixa(luz, 0, 6.83, z + 0.915, 13.35, 0.042, 0.075);

    for (const lado of [-1, 1]) {
        const espelhar = pontos => pontos.map(([x, y]) => [x * lado, y]).sort((a, b) => a[0] - b[0]);
        const topo = espelhar([[5.58, 6.35], [7.18, 6.35]]);
        const base = espelhar([[6.16, 0.12], [8.48, 0.12]]);
        incluir(pedra, criarPerfil(scene, 'PortalPilar', topo, base, z + 0.1, 1.9));
        // O retorno de pedra sob o arco une a parte inclinada à travessa.
        incluir(saia, criarPerfil(scene, 'PortalOmbreira',
            espelhar([[5.55, 6.2], [6.38, 6.2]]), espelhar([[5.73, 0.14], [6.85, 0.14]]), z - 0.07, 1.3));
        caixa(pedra, lado * 6.42, 6.34, z + 0.12, 1.88, 0.15, 2.08);

        const pilar = { x: lado * 7.02, z, w: 2.58, d: 1.9, height: 6.0, bloqueiaVisao: true };
        buildingData.push(pilar);
        const colisorPilar = criarCaixa(scene, 'EntradaColisorPilar', pilar.x, pilar.height / 2, z, pilar.w, pilar.height, pilar.d);
        colisorPilar.isVisible = false;
        colisorPilar.freezeWorldMatrix();
        cameraObstacleMeshes.push(colisorPilar);

        const xMuro = lado * (7 + LIMITES_CIDADE.xMax + 0.6) / 2;
        const comprimento = LIMITES_CIDADE.xMax + 0.6 - 7;
        caixa(rosa, xMuro, 1.19, z, comprimento, 2.38, 0.56);
        const capaMuro = { w: comprimento + 0.08, h: 0.14, d: 0.67 };
        caixa(pedra, xMuro, 2.43, z, capaMuro.w, capaMuro.h, capaMuro.d);
        buildingData.push({ x: xMuro, z, w: comprimento, d: 0.56, height: 2.50, bloqueiaVisao: true });
        // Inclui o ressalto superior no sweep, para a lente não atravessar a borda do muro.
        const colisor = criarCaixa(scene, 'EntradaColisorMuro', xMuro, 1.25, z, capaMuro.w, 2.50, capaMuro.d);
        colisor.isVisible = false;
        colisor.freezeWorldMatrix();
        cameraObstacleMeshes.push(colisor);

        const jardimX = lado * 7.63;
        caixa(pedra, jardimX, 0.14, z + 1.12, 2.25, 0.28, 1.0);
        caixa(grama, jardimX, 0.29, z + 1.12, 2.12, 0.06, 0.9);
        for (const [i, [dx, raio, dz]] of [[-0.65, 0.36, 0.07], [-0.12, 0.56, -0.05], [0.54, 0.43, 0.12]].entries()) {
            const arbusto = MeshBuilder.CreateIcoSphere('EntradaArbusto', { radius: raio, subdivisions: 1, flat: true }, scene);
            arbusto.position.set(jardimX + dx * lado, 0.32 + raio * 0.52, z + 1.15 + dz);
            arbusto.scaling.set(1, 0.85, 0.84);
            incluir(folhas[i], arbusto);
        }
    }

    for (const [mat, malhas] of grupos) {
        const mesh = Mesh.MergeMeshes(malhas, true, true);
        if (!mesh) continue;
        mesh.name = mat.name + 'Malha';
        mesh.material = mat;
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        if (mat !== luz) sombras?.registrar([mesh], true);
        // O material escuro já diferencia as faces internas. Elas projetam sombra,
        // mas ficam fora da própria amostragem rente à face, que gerava riscos no pilar.
        if (mat === saia) mesh.receiveShadows = false;
        mat.freeze();
    }

    criarLetreiro(scene, z + 0.985);
    let noiteAnterior;
    return (ehNoite) => {
        if (ehNoite === noiteAnterior) return;
        noiteAnterior = ehNoite;
        for (const [mat, intensidade] of [[pedra, 0.38], [fascia, 0.19], [saia, 0.11], [rosa, 0.25]]) {
            mat.unfreeze();
            mat.emissiveColor.copyFrom(mat.diffuseColor).scaleInPlace(ehNoite ? 0.035 : intensidade);
            mat.freeze();
        }
    };
}
