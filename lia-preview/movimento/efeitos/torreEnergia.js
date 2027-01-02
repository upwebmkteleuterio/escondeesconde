/**
 * Torre de Energia 3D (Teletransporte de nascimento & Torre do Salve).
 *
 * Fiel à arte aprovada do HIDEFALL:
 * - Feixe central luminoso que se dissolve suavemente conforme sobe;
 * - Halo lateral bem macio em billboard (sem bordas duras de cilindro) que vai ficando transparente nas laterais e no alto;
 * - Luz forte no chão com anéis concêntricos pulsantes;
 * - Micro-feixes e partículas luminosas subindo nas laterais.
 */

import { criarMaterialFeixeDistorcido, criarPulsoChaoTorre } from './efeitosTorre.js';

export const TEMAS_TORRE = {
    cacador: {
        rgbNucleo: '255, 224, 185',
        rgbPrimaria: '255, 92, 34',
        rgbHalo: '235, 36, 18',
        particulaA: [1.0, 0.8, 0.42, 1.0],
        particulaB: [1.0, 0.3, 0.1, 0.85],
    },
    fugitivo: {
        rgbNucleo: '220, 250, 255',
        rgbPrimaria: '46, 212, 255',
        rgbHalo: '18, 128, 245',
        particulaA: [0.75, 0.98, 1.0, 1.0],
        particulaB: [0.16, 0.72, 1.0, 0.85],
    },
    salve: {
        rgbNucleo: '255, 248, 214',
        rgbPrimaria: '255, 194, 56',
        rgbHalo: '240, 134, 22',
        particulaA: [1.0, 0.94, 0.62, 1.0],
        particulaB: [1.0, 0.66, 0.14, 0.85],
    },
};

function pintarTexturaColuna(tex, tema) {
    const ctx = tex.getContext();
    const W = 256;
    const H = 256;
    ctx.clearRect(0, 0, W, H);

    // 1. Gradiente horizontal suave (centro quente -> laterais transparentes, zero borda dura)
    const gradX = ctx.createLinearGradient(0, 0, W, 0);
    gradX.addColorStop(0.0, `rgba(${tema.rgbHalo}, 0.0)`);
    gradX.addColorStop(0.24, `rgba(${tema.rgbHalo}, 0.24)`);
    gradX.addColorStop(0.41, `rgba(${tema.rgbPrimaria}, 0.72)`);
    gradX.addColorStop(0.5, `rgba(${tema.rgbNucleo}, 1.0)`);
    gradX.addColorStop(0.59, `rgba(${tema.rgbPrimaria}, 0.72)`);
    gradX.addColorStop(0.76, `rgba(${tema.rgbHalo}, 0.24)`);
    gradX.addColorStop(1.0, `rgba(${tema.rgbHalo}, 0.0)`);
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, W, H);

    // 2. Micro-feixes verticais sutis nas laterais do núcleo
    for (const [xRel, wPx, op] of [
        [0.34, 4, 0.32],
        [0.42, 6, 0.45],
        [0.58, 6, 0.45],
        [0.66, 4, 0.32],
    ]) {
        ctx.fillStyle = `rgba(${tema.rgbNucleo}, ${op})`;
        ctx.fillRect(W * xRel - wPx * 0.5, 0, wPx, H);
    }

    // 3. Máscara vertical: suaviza a base (0 -> 0.95) para nunca formar linha reta no chão, e dissolve suavemente até o topo
    ctx.globalCompositeOperation = 'destination-in';
    const gradY = ctx.createLinearGradient(0, H, 0, 0);
    gradY.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    gradY.addColorStop(0.06, 'rgba(255,255,255,0.92)');
    gradY.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    gradY.addColorStop(0.52, 'rgba(255,255,255,0.32)');
    gradY.addColorStop(0.82, 'rgba(255,255,255,0.10)');
    gradY.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    tex.hasAlpha = true;
    tex.update();
}

function pintarTexturaChao(tex, tema) {
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 256, 256);

    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
    grad.addColorStop(0.0, `rgba(${tema.rgbNucleo}, 1.0)`);
    grad.addColorStop(0.24, `rgba(${tema.rgbPrimaria}, 0.88)`);
    grad.addColorStop(0.55, `rgba(${tema.rgbHalo}, 0.32)`);
    grad.addColorStop(0.84, `rgba(${tema.rgbHalo}, 0.08)`);
    grad.addColorStop(1.0, `rgba(${tema.rgbHalo}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = `rgba(${tema.rgbNucleo}, 0.9)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${tema.rgbPrimaria}, 0.45)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    tex.hasAlpha = true;
    tex.update();
}

function criarTexturaParticula(scene, nome) {
    const tex = new BABYLON.DynamicTexture(nome, { width: 32, height: 64 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 32, 64);
    const grad = ctx.createRadialGradient(16, 32, 1, 16, 32, 16);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.72)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.save();
    ctx.scale(0.6, 1.85);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 52, 34);
    ctx.restore();
    tex.hasAlpha = true;
    tex.update();
    return tex;
}

export function criarTorreEnergia(scene, {
    tipo = 'salve', altura = 26, raioBase = 1.5, pulsoAbertura = false, distorcaoLocal = false,
} = {}) {
    const uid = Math.random().toString(36).slice(2, 7);
    const root = new BABYLON.TransformNode(`torreEnergia_${uid}`, scene);
    root.setEnabled(false);

    const texColuna = new BABYLON.DynamicTexture(`torreColTex_${uid}`, { width: 256, height: 256 }, scene, false);
    const texChao = new BABYLON.DynamicTexture(`torreChaoTex_${uid}`, { width: 256, height: 256 }, scene, false);
    const texParticula = criarTexturaParticula(scene, `torrePartTex_${uid}`);

    function criarMatSuave(nome, tex) {
        const mat = new BABYLON.StandardMaterial(nome, scene);
        mat.disableLighting = true;
        mat.diffuseTexture = tex;
        mat.emissiveTexture = tex;
        mat.useAlphaFromDiffuseTexture = true;
        mat.backFaceCulling = false;
        mat.alphaMode = BABYLON.Engine.ALPHA_ADD;
        mat.disableDepthWrite = true;
        return mat;
    }

    const matColuna = distorcaoLocal
        ? criarMaterialFeixeDistorcido(scene, `torreMatCol_${uid}`, texColuna, 0)
        : criarMatSuave(`torreMatCol_${uid}`, texColuna);
    const matHalo = distorcaoLocal
        ? criarMaterialFeixeDistorcido(scene, `torreMatHalo_${uid}`, texColuna, 1.75)
        : criarMatSuave(`torreMatHalo_${uid}`, texColuna);
    const pulsoChao = pulsoAbertura ? criarPulsoChaoTorre(scene, root, raioBase) : null;
    let distorcaoAtiva = distorcaoLocal;
    const matChao = criarMatSuave(`torreMatChao_${uid}`, texChao);

    // 1. Feixe principal em billboard Y (DOUBLESIDE, sempre voltado para a câmera -> laterais suaves)
    const planoFeixe = BABYLON.MeshBuilder.CreatePlane(`torreFeixe_${uid}`, {
        width: raioBase * 2.5,
        height: altura,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    }, scene);
    planoFeixe.position.y = altura * 0.5 - 0.15;
    planoFeixe.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
    planoFeixe.material = matColuna;
    planoFeixe.isPickable = false;
    planoFeixe.parent = root;

    // 2. Halo lateral mais largo e suave por fora
    const planoHalo = BABYLON.MeshBuilder.CreatePlane(`torreHalo_${uid}`, {
        width: raioBase * 4.2,
        height: altura * 0.92,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    }, scene);
    planoHalo.position.y = altura * 0.46 - 0.15;
    planoHalo.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
    planoHalo.material = matHalo;
    planoHalo.isPickable = false;
    planoHalo.parent = root;

    // 3. Disco + anéis luminosos fortes no chão
    const discoChao = BABYLON.MeshBuilder.CreateGround(`torreChao_${uid}`, {
        width: raioBase * 4.2,
        height: raioBase * 4.2,
    }, scene);
    discoChao.position.y = 0.04;
    discoChao.material = matChao;
    discoChao.isPickable = false;
    discoChao.parent = root;

    // 4. Partículas e micro-feixes subindo nas laterais
    const particulas = new BABYLON.ParticleSystem(`torreParticulas_${uid}`, 95, scene);
    particulas.particleTexture = texParticula;
    particulas.emitter = root;
    particulas.minEmitBox = new BABYLON.Vector3(-raioBase * 1.1, 0.1, -raioBase * 1.1);
    particulas.maxEmitBox = new BABYLON.Vector3(raioBase * 1.1, 1.8, raioBase * 1.1);
    particulas.direction1 = new BABYLON.Vector3(-0.14, 4.8, -0.14);
    particulas.direction2 = new BABYLON.Vector3(0.14, 9.2, 0.14);
    particulas.minSize = 0.16;
    particulas.maxSize = 0.52;
    particulas.minLifeTime = 1.2;
    particulas.maxLifeTime = 2.6;
    particulas.emitRate = 38;
    particulas.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    particulas.gravity = new BABYLON.Vector3(0, 0.7, 0);

    let tipoAtual = tipo;
    let tempo = 0;
    let ativa = false;
    let restante = 0;
    let duracaoTotal = 0;
    let intensidade = 0;

    function aplicarTema(novoTipo) {
        tipoAtual = TEMAS_TORRE[novoTipo] ? novoTipo : 'salve';
        const t = TEMAS_TORRE[tipoAtual];
        pintarTexturaColuna(texColuna, t);
        pintarTexturaChao(texChao, t);
        particulas.color1 = new BABYLON.Color4(...t.particulaA);
        particulas.color2 = new BABYLON.Color4(...t.particulaB);
        particulas.colorDead = new BABYLON.Color4(t.particulaB[0], t.particulaB[1], t.particulaB[2], 0.0);
    }

    aplicarTema(tipoAtual);

    function aplicarIntensidade(alpha) {
        const a = Math.max(0, Math.min(1, alpha));
        if (distorcaoLocal) {
            matColuna.setFloat('opacidade', a * 0.72);
            matHalo.setFloat('opacidade', a * 0.29);
            const forca = distorcaoAtiva ? 1 : 0;
            matColuna.setFloat('forca', forca);
            matHalo.setFloat('forca', forca);
            matColuna.setFloat('tempo', tempo);
            matHalo.setFloat('tempo', tempo);
        } else {
            matColuna.alpha = a * 0.62;
            matHalo.alpha = a * 0.24;
        }
        matChao.alpha = a * 0.92;
    }

    function iniciarPulso() {
        if (!pulsoChao) return;
        const tema = TEMAS_TORRE[tipoAtual];
        const [r, g, b] = tema.particulaB;
        pulsoChao.iniciar(new BABYLON.Color3(r, g, b));
    }

    return {
        root,
        definirTipo: aplicarTema,
        definirDistorcao(ativa) {
            distorcaoAtiva = ativa;
        },
        posicionar(x, y, z) {
            const mudou = Math.hypot(x - root.position.x, z - root.position.z) > 0.1;
            root.position.set(x, y, z);
            if (mudou && ativa) iniciarPulso();
        },
        ativar({ tipo: novoTipo, posicao, duracaoSegundos = 0 } = {}) {
            if (novoTipo) aplicarTema(novoTipo);
            if (posicao) root.position.set(posicao.x, posicao.y, posicao.z);
            ativa = true;
            duracaoTotal = duracaoSegundos;
            restante = duracaoSegundos;
            root.setEnabled(true);
            particulas.start();
            iniciarPulso();
        },
        desativar() {
            ativa = false;
            restante = 0;
            particulas.stop();
            pulsoChao?.parar();
        },
        estaAtiva() {
            return ativa || intensidade > 0.01;
        },
        atualizar(dt) {
            if (!ativa && intensidade <= 0.005) {
                if (root.isEnabled()) root.setEnabled(false);
                return;
            }
            tempo += dt;
            pulsoChao?.atualizar(dt);
            if (ativa && duracaoTotal > 0) {
                restante -= dt;
                if (restante <= 0) {
                    ativa = false;
                    particulas.stop();
                }
            }

            const alvo = ativa ? 1 : 0;
            const velFade = ativa ? 3.8 : 1.7;
            intensidade += (alvo - intensidade) * Math.min(1, dt * velFade);

            const pulso = 0.92 + 0.08 * Math.sin(tempo * 3.8);
            aplicarIntensidade(intensidade * pulso);

            const escalaHalo = 0.95 + 0.08 * Math.sin(tempo * 2.5);
            planoHalo.scaling.x = escalaHalo;
            const escalaChao = 0.96 + 0.06 * Math.sin(tempo * 3.2);
            discoChao.scaling.set(escalaChao, 1, escalaChao);

            if (!ativa && intensidade <= 0.005) {
                intensidade = 0;
                root.setEnabled(false);
            }
        },
        dispose() {
            pulsoChao?.destruir();
            particulas.dispose();
            planoFeixe.dispose();
            planoHalo.dispose();
            discoChao.dispose();
            matColuna.dispose();
            matHalo.dispose();
            matChao.dispose();
            texColuna.dispose();
            texChao.dispose();
            texParticula.dispose();
            root.dispose();
        },
    };
}
