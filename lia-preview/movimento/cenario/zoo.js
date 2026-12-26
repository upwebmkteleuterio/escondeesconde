// Asset Zoo — Galeria 3D de Elementos Reutilizáveis do jogo.
// Reúne lado a lado todos os módulos globais (árvores, prédios escuros, prédios brancos,
// postes, calçada/meio-fio, faixa de pedestres e degraus) para você andar com a Lia e validar
// escala, cores e iluminação (Dia/Noite) em um único lugar.

import { criarCachePredios, criarBlocoPredios, encaixarPredio } from './predios.js';
import { criarCacheArvores, criarBlocoArvores, MODELOS_ARVORES } from './arvores.js';
import {
    criarMaterialCalcadaBlocos,
    aplicarUvCalcadaBlocos,
    criarMaterialGramaRealista,
    aplicarUvGrama,
    criarCacheMobiliario,
    criarBlocoMobiliario,
} from './mobiliario.js';
import { criarEscada } from './escada.js';

function criarPlacaChao(scene, texto, x, z, largura = 6.2) {
    const { MeshBuilder, DynamicTexture, StandardMaterial } = BABYLON;
    const tex = new DynamicTexture(`placa_${texto}`, { width: 512, height: 96 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 256, 50);
    tex.update(true);

    const mat = new StandardMaterial(`mat_placa_${texto}`, scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.specularColor = BABYLON.Color3.Black();
    mat.disableLighting = true;
    mat.freeze();

    const plano = MeshBuilder.CreateGround(`Placa_${texto}`, { width: largura, height: largura * (96 / 512) }, scene);
    plano.position.set(x, 0.018, z);
    plano.material = mat;
    plano.isPickable = false;
    plano.freezeWorldMatrix();
    return plano;
}

export function criarAssetZoo(scene, { buildingData, cameraObstacleMeshes, sombras, postes, matte }) {
    const { Mesh, MeshBuilder, StandardMaterial, Color3 } = BABYLON;

    // Piso amplo e neutro de galeria com grade suave para facilitar leitura de escala
    const chao = MeshBuilder.CreateGround('ZooPiso', { width: 84, height: 64 }, scene);
    const matPiso = new StandardMaterial('zoo_piso', scene);
    matPiso.diffuseColor = Color3.FromHexString('#3a404a');
    matPiso.specularColor = Color3.Black();
    chao.material = matPiso;
    chao.freezeWorldMatrix();
    sombras?.registrar([chao], false);

    // Grade de referência 2m x 2m no piso
    const linhas = [];
    for (let x = -38; x <= 38; x += 2) linhas.push([new BABYLON.Vector3(x, 0.008, -28), new BABYLON.Vector3(x, 0.008, 28)]);
    for (let z = -28; z <= 28; z += 2) linhas.push([new BABYLON.Vector3(-38, 0.008, z), new BABYLON.Vector3(38, 0.008, z)]);
    const grade = MeshBuilder.CreateLineSystem('ZooGrade', { lines: linhas }, scene);
    grade.color = new Color3(0.55, 0.60, 0.68);
    grade.alpha = 0.22;
    grade.isPickable = false;

    const cachePredios = criarCachePredios(scene);
    const cacheArvores = criarCacheArvores(scene);
    const cacheMob = criarCacheMobiliario(scene);
    const matCalcadaBlocos = criarMaterialCalcadaBlocos(scene);

    // === SETOR 1 (Z = +10, X = -18..-2): PRÉDIOS ESCUROS (Térreo + Padrão 4 + Largo Encaixado + Rodapé) ===
    criarPlacaChao(scene, 'PRÉDIOS ESCUROS (MODULARES)', -10.5, 4.8, 7.6);
    const escuroTorre = {
        nome: 'zoo_escuro_torre',
        tema: 'escuro',
        x: -13.5,
        z: 10.5,
        w: 3.8,
        d: 3.8,
        andares: ['terreo', 'padrao4', 'padrao4', 'padrao4'],
        icone: 'fone',
        frente: 'sul',
    };
    const dimAnexoEsc = { w: 4.8, d: 3.8 };
    const posAnexoEsc = encaixarPredio(escuroTorre, dimAnexoEsc, 'leste', 'centro');
    const escuroLargo = {
        nome: 'zoo_escuro_largo',
        tema: 'escuro',
        x: posAnexoEsc.x,
        z: posAnexoEsc.z,
        w: dimAnexoEsc.w,
        d: dimAnexoEsc.d,
        andares: ['terreo', 'largo'],
        icone: 'balao',
        frente: 'sul',
    };

    // === SETOR 2 (Z = +10, X = +4..+20): PRÉDIOS BRANCOS (Térreo + Padrão 4 + Largo Encaixado + Rodapé) ===
    criarPlacaChao(scene, 'PRÉDIOS BRANCOS (MODULARES)', 10.5, 4.8, 7.6);
    const brancoTorre = {
        nome: 'zoo_branco_torre',
        tema: 'branco',
        x: 7.5,
        z: 10.5,
        w: 3.8,
        d: 3.8,
        andares: ['terreo', 'padrao4', 'padrao4', 'padrao4'],
        icone: 'grafico',
        frente: 'sul',
    };
    const posAnexoBra = encaixarPredio(brancoTorre, dimAnexoEsc, 'leste', 'centro');
    const brancoLargo = {
        nome: 'zoo_branco_largo',
        tema: 'branco',
        x: posAnexoBra.x,
        z: posAnexoBra.z,
        w: dimAnexoEsc.w,
        d: dimAnexoEsc.d,
        andares: ['terreo', 'largo'],
        icone: 'fone',
        frente: 'sul',
    };

    const blocoPred = criarBlocoPredios(scene, [escuroTorre, escuroLargo, brancoTorre, brancoLargo], cachePredios);
    for (const d of blocoPred.dadosPredios) buildingData.push(d);
    for (const c of blocoPred.colisores) cameraObstacleMeshes.push(c);
    sombras?.registrar(blocoPred.malhasComSombra, true);

    // === SETOR 3 (Z = -10, X = -18..+14): ÁRVORES — 3 MODELOS (REDONDA, PONTUDA, TRIPLA) × 3 CORES ===
    criarPlacaChao(scene, 'ÁRVORES · REDONDA · PONTUDA · TRIPLA', -2.0, -6.2, 8.8);
    const canteiro = MeshBuilder.CreateBox('ZooCanteiroArvores', { width: 32, height: 0.14, depth: 4.8 }, scene);
    canteiro.position.set(-2.0, 0.07, -10.5);
    aplicarUvGrama(canteiro, 32, 4.8, 5.5);
    canteiro.material = criarMaterialGramaRealista(scene);
    canteiro.isPickable = false;
    canteiro.receiveShadows = true;
    canteiro.freezeWorldMatrix();

    const coresLista = ['verdeEscuro', 'verdeClaro', 'laranja'];
    const specsArvores = [];
    let idx = 0;
    for (const modelo of MODELOS_ARVORES) {
        for (const cor of coresLista) {
            specsArvores.push({
                x: -16.0 + idx * 3.5,
                z: -10.5,
                y: 0.14,
                modelo,
                cor,
                escala: 1.0,
                rotacao: 0.4,
            });
            idx++;
        }
    }
    const blocoArv = criarBlocoArvores(scene, specsArvores, cacheArvores, 'zoo');
    sombras?.registrar(blocoArv.malhasSombra, true);
    for (const m of blocoArv.todasMalhas) {
        if (m.name.includes('_copa_')) m.receiveShadows = false;
    }
    for (const tr of blocoArv.obstaculosTronco) buildingData.push(tr);

    // === SETOR 4 (X = -21.5): POSTES + CALÇADA DE BLOCOS + MEIO-FIO + FAIXA + BANCOS + CERCAS VIVAS ===
    criarPlacaChao(scene, 'POSTES · CALÇADA · BANCOS · CERCAS', -21.5, 4.5, 8.6);
    const amostraCalcada = MeshBuilder.CreateBox('ZooCalcada', { width: 9.0, height: 0.14, depth: 4.4 }, scene);
    amostraCalcada.position.set(-21.5, 0.07, -0.5);
    aplicarUvCalcadaBlocos(amostraCalcada, 9.0, 4.4);
    amostraCalcada.material = matCalcadaBlocos;
    amostraCalcada.isPickable = false;
    amostraCalcada.receiveShadows = true;
    amostraCalcada.freezeWorldMatrix();

    const matBranco = new StandardMaterial('zoo_branco', scene);
    matBranco.diffuseColor = Color3.FromHexString('#e4e8ef');
    matBranco.specularColor = Color3.Black();
    matBranco.freeze();

    const meioFio = MeshBuilder.CreateGround('ZooMeioFio', { width: 9.0, height: 0.24 }, scene);
    meioFio.position.set(-21.5, 0.148, 1.58);
    meioFio.material = matBranco;
    meioFio.isPickable = false;
    meioFio.freezeWorldMatrix();

    const listras = [];
    for (let k = 0; k < 5; k++) {
        const l = MeshBuilder.CreateGround(`zoo_z_${k}`, { width: 0.45, height: 1.8 }, scene);
        l.position.set(-23.5 + k * 1.0, 0.015, 2.85);
        listras.push(l);
    }
    const mZebra = Mesh.MergeMeshes(listras, true, true, undefined, false, false);
    if (mZebra) {
        mZebra.material = matBranco;
        mZebra.isPickable = false;
        mZebra.receiveShadows = true;
        mZebra.freezeWorldMatrix();
    }

    const blocoPostes = postes.criarBlocoPostes([
        { x: -24.5, z: -0.5, y: 0.14, angulo: -Math.PI * 0.5 },
        { x: -18.5, z: -0.5, y: 0.14, angulo: -Math.PI * 0.5 },
    ], 'zoo');
    sombras?.registrar(blocoPostes.malhasSombra, true);
    for (const pCol of blocoPostes.obstaculosPostes) buildingData.push(pCol);

    const blocoMob = criarBlocoMobiliario(scene, {
        bancos: [
            { x: -22.5, z: -0.5, y: 0.14, rotacao: 0 },
            { x: -20.2, z: -0.5, y: 0.14, rotacao: 0 },
        ],
        cercas: [
            { x: -21.5, z: -2.2, y: 0.14, w: 6.4, d: 0.36, h: 0.42 },
        ],
    }, cacheMob, 'zoo');
    sombras?.registrar(blocoMob.malhasSombra, true);
    for (const c of blocoMob.colisoes) buildingData.push(c);

    // === SETOR 5: MURO + ESCADA DE REFERÊNCIA ===
    const wall = MeshBuilder.CreateBox('muroTeste', { width: 3, height: 2.2, depth: 0.34 }, scene);
    wall.position.set(-5, 1.1, 0);
    wall.material = matte('#aaa28c');
    cameraObstacleMeshes.push(wall);
    buildingData.push({ x: -5, z: 0, w: 3, d: 0.34, height: 2.2 });
    const escadaFloor = criarEscada(scene, matte, cameraObstacleMeshes);
    sombras?.registrar(cameraObstacleMeshes.filter(m => m.isVisible));

    // Permite subir na calçada, canteiro, bancos e cercas vivas no Asset Zoo
    const plataformasZoo = [
        { x: -21.5, z: -0.5, rx: 4.5, rz: 2.2, h: 0.14, degrau: true },
        { x: -2.0, z: -10.5, rx: 16.0, rz: 2.4, h: 0.14, degrau: true },
        ...blocoMob.superficies.map(s => ({ x: s.x, z: s.z, rx: s.rx, rz: s.rz, h: s.topo, degrau: false })),
    ];
    const insetPlat = (p, x, z) => Math.min(p.rx - Math.abs(x - p.x), p.rz - Math.abs(z - p.z));
    const floorHeight = (x, z) => {
        let y = escadaFloor(x, z);
        for (const p of plataformasZoo) if (insetPlat(p, x, z) >= (p.degrau ? 0 : 0.02)) y = Math.max(y, p.h);
        return y;
    };
    floorHeight.nearSteps = (x, z) => escadaFloor.nearSteps(x, z)
        || plataformasZoo.some(p => { if (!p.degrau) return false; const d = insetPlat(p, x, z); return d > -0.45 && d < 0.45; });
    floorHeight.guide = (x, z) => {
        let y = escadaFloor.guide(x, z);
        for (const p of plataformasZoo) {
            if (p.degrau) {
                const f = BABYLON.Scalar.Clamp(0.5 + insetPlat(p, x, z) / 0.45, 0, 1);
                if (f > 0) y = Math.max(y, p.h * f);
            } else if (insetPlat(p, x, z) >= 0.02) {
                y = Math.max(y, p.h);
            }
        }
        return y;
    };
    floorHeight.surfaceType = (x, z) => {
        // Canteiro de grama das árvores no Asset Zoo (margem interna ~1.0m para dentro da grama)
        const d = Math.min(16.0 - Math.abs(x - (-2.0)), 2.4 - Math.abs(z - (-10.5)));
        return d >= 1.0 ? 'grama' : 'concreto';
    };

    return {
        asfalto: [chao],
        floorHeight,
        spawn: { x: 0, z: -3.5 },
        limites: { tipo: 'retangulo', xMax: 36, zMax: 25 },
        atualizarArvores: cacheArvores.atualizarInteracao,
    };
}
