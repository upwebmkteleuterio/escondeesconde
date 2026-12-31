import { agoraMs } from '../cenario/relogioSincronizado.js';

export const REGRAS_BOMBA_FUMACA = Object.freeze({
    duracaoSegundos: 6,
    intervaloSegundos: 15,
    cargasMaximas: 3,
    raioMetros: 4,
    alturaMetros: 3,
    expansaoSegundos: 0.4,
});

export function criarVolumeBombaFumaca() {
    const regras = REGRAS_BOMBA_FUMACA;
    const estado = { x: 0, y: 0, z: 0, raio: 0, altura: 0, densidade: 0 };
    let inicio = -Infinity;

    function iniciar(pos, tempoMs = agoraMs()) {
        Object.assign(estado, { x: pos.x, y: pos.y, z: pos.z });
        inicio = tempoMs;
        atualizar(tempoMs);
    }

    function atualizar(tempoMs = agoraMs()) {
        const idade = (tempoMs - inicio) / 1000;
        const expansao = Math.max(0, Math.min(1, idade / regras.expansaoSegundos));
        const dispersao = Math.max(0, Math.min(1, (regras.duracaoSegundos - idade) / 0.8));
        estado.densidade = expansao * dispersao;
        estado.raio = regras.raioMetros * (1 - (1 - expansao) ** 2);
        estado.altura = regras.alturaMetros * expansao;
        return idade >= 0 && idade < regras.duracaoSegundos;
    }

    function bloqueiaVisao(origem, alvo) {
        if (estado.densidade < 0.32) return false;
        const dx = alvo.x - origem.x;
        const dz = alvo.z - origem.z;
        const comprimento = Math.hypot(dx, dz);
        if (comprimento <= 0.001) return false;

        const ux = dx / comprimento;
        const uz = dz / comprimento;
        const ox = estado.x - origem.x;
        const oz = estado.z - origem.z;
        const aoLongo = ox * ux + oz * uz;
        const lateral = ox * uz - oz * ux;
        const raioDenso = estado.raio * 0.82;
        if (Math.abs(lateral) >= raioDenso) return false;
        const meiaCorda = Math.sqrt(raioDenso ** 2 - lateral ** 2);
        const dentro = Math.min(comprimento, aoLongo + meiaCorda) - Math.max(0, aoLongo - meiaCorda);
        return dentro * estado.densidade >= 0.7;
    }

    return { estado, iniciar, atualizar, bloqueiaVisao };
}

function criarTexturaFumaca(scene, BABYLON) {
    const textura = new BABYLON.DynamicTexture('hfBombaFumacaTextura', 128, scene, false);
    const ctx = textura.getContext();
    const imagem = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            const nx = (x - 64) / 63;
            const ny = (y - 64) / 63;
            const ondulacao = Math.sin(nx * 8 + ny * 3) * Math.cos(ny * 7 - nx * 2);
            const detalhe = Math.sin(nx * 16 - ny * 5) * Math.sin(ny * 18 + nx * 7);
            const distancia = Math.hypot(nx, ny);
            const borda = Math.max(0, Math.min(1, (0.98 - distancia) * 2.1));
            const densidade = Math.max(0, Math.min(1, borda ** 1.32 * (0.93 + ondulacao * 0.23 + detalhe * 0.09)));
            const brilho = 125 + 59 * borda + 16 * ondulacao + 8 * detalhe;
            const i = (y * 128 + x) * 4;
            imagem.data[i] = brilho - 8;
            imagem.data[i + 1] = brilho + 3;
            imagem.data[i + 2] = brilho + 18;
            imagem.data[i + 3] = densidade * 255;
        }
    }
    ctx.putImageData(imagem, 0, 0);
    textura.hasAlpha = true;
    textura.update();
    return textura;
}

export function criarBombaFumaca(scene, BABYLON, { onImpacto }) {
    const volume = criarVolumeBombaFumaca();
    const nucleo = 24;
    const total = nucleo + 6;
    let manager;
    let nevoa;
    let inicioLancamento;
    let capsule;
    let origem;
    let impacto;
    let inicioImpacto = -Infinity;
    let ativo = false;
    let derivaX = 0;
    let derivaZ = 0;
    let cursorRastro = 0;
    let proximoRastroEm = 0;
    const atores = new Map();
    const perturbacao = { x: 0, z: 0, vx: 0, vz: 0, fim: 0 };
    const particulas = [];

    function preparar() {
        if (manager) return;
        manager = new BABYLON.SpriteManager('hfBombaFumacaSprites', '', total, 128, scene);
        manager.texture = criarTexturaFumaca(scene, BABYLON);
        for (let i = 0; i < total; i++) {
            const sprite = new BABYLON.Sprite('hfBombaNuvem_' + i, manager);
            sprite.isVisible = false;
            particulas.push({ sprite, fim: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0 });
        }
        capsule = BABYLON.MeshBuilder.CreateCylinder('hfBombaCapsula', {
            height: 0.22, diameter: 0.14, tessellation: 8,
        }, scene);
        const material = new BABYLON.StandardMaterial('hfBombaCapsulaMat', scene);
        material.diffuseColor = new BABYLON.Color3(0.32, 0.23, 0.16);
        material.emissiveColor = new BABYLON.Color3(0.18, 0.1, 0.04);
        capsule.material = material;
        capsule.isPickable = false;
        capsule.setEnabled(false);
        nevoa = document.createElement('div');
        nevoa.setAttribute('aria-hidden', 'true');
        nevoa.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;background:#a4b1c1;opacity:0';
        document.getElementById('renderCanvas')?.after(nevoa);
    }

    function disparar(posOrigem, posImpacto) {
        preparar();
        origem = { ...posOrigem };
        impacto = { ...posImpacto };
        inicioLancamento = agoraMs();
        inicioImpacto = -Infinity;
        ativo = true;
        derivaX = 0;
        derivaZ = 0;
        proximoRastroEm = 0;
        perturbacao.fim = 0;
        atores.clear();
        for (const p of particulas) {
            p.fim = 0;
            p.sprite.isVisible = false;
        }
        capsule.position.set(origem.x, origem.y, origem.z);
        capsule.setEnabled(true);
    }

    function atualizarRastros(agora, personagens) {
        const centro = volume.estado;
        for (const ator of personagens) {
            if (ator.capturado) {
                atores.delete(ator.id);
                continue;
            }
            const dentro = Math.hypot(ator.x - centro.x, ator.z - centro.z) < centro.raio;
            const anterior = atores.get(ator.id);
            if (!anterior) {
                atores.set(ator.id, { x: ator.x, z: ator.z, t: agora, dentro });
                continue;
            }
            const passoX = ator.x - anterior.x;
            const passoZ = ator.z - anterior.z;
            const estavaDentro = anterior.dentro;
            const intervalo = Math.max(1, agora - anterior.t) / 1000;
            anterior.x = ator.x;
            anterior.z = ator.z;
            anterior.t = agora;
            anterior.dentro = dentro;
            if (!estavaDentro || agora < proximoRastroEm || !centro.densidade) continue;
            const passo = Math.hypot(passoX, passoZ);
            if (passo > 1 || passo / intervalo < 1.8) continue;
            const rastro = particulas[nucleo + (cursorRastro++ % (total - nucleo))];
            rastro.fim = agora + 620;
            rastro.x = ator.x - passoX;
            rastro.z = ator.z - passoZ;
            rastro.y = centro.y + 0.75;
            rastro.vx = passoX / passo * 1.2;
            rastro.vz = passoZ / passo * 1.2;
            perturbacao.x = rastro.x;
            perturbacao.z = rastro.z;
            perturbacao.vx = rastro.vx * 0.4;
            perturbacao.vz = rastro.vz * 0.4;
            perturbacao.fim = agora + 540;
            proximoRastroEm = agora + (dentro ? 190 : 105);
        }
    }

    function atualizar(dt, vento, cameraPos, obterPersonagens) {
        if (!ativo) return;
        const agora = agoraMs();
        if (inicioImpacto === -Infinity) {
            const t = Math.min(1, (agora - inicioLancamento) / 150);
            capsule.position.set(
                origem.x + (impacto.x - origem.x) * t,
                origem.y + (impacto.y - origem.y) * t + 0.22 * Math.sin(t * Math.PI),
                origem.z + (impacto.z - origem.z) * t,
            );
            capsule.rotation.x = t * 5;
            if (t < 1) return;
            capsule.setEnabled(false);
            inicioImpacto = inicioLancamento + 150;
            volume.iniciar(impacto, inicioImpacto);
            onImpacto?.(impacto);
        }

        if (!volume.atualizar(agora)) {
            ativo = false;
            for (const p of particulas) p.sprite.isVisible = false;
            nevoa.style.opacity = '0';
            return;
        }

        const centro = volume.estado;
        const ventoX = vento?.ativo ? vento.dirX * vento.forcaAtual : 0;
        const ventoZ = vento?.ativo ? vento.dirZ * vento.forcaAtual : 0;
        derivaX += ventoX * dt;
        derivaZ += ventoZ * dt;
        const deriva = Math.hypot(derivaX, derivaZ);
        if (deriva > 1.5) {
            derivaX *= 1.5 / deriva;
            derivaZ *= 1.5 / deriva;
        }
        centro.x = impacto.x + derivaX;
        centro.z = impacto.z + derivaZ;
        atualizarRastros(agora, obterPersonagens());
        const idade = (agora - inicioImpacto) / 1000;

        for (let i = 0; i < total; i++) {
            const p = particulas[i];
            const sprite = p.sprite;
            if (i < nucleo) {
                const angulo = i * 2.39996 + idade * (i % 2 === 0 ? 0.11 : -0.08);
                const raio = centro.raio * (0.13 + Math.sqrt(i / nucleo) * 0.64);
                const y = centro.y + centro.altura * (0.16 + (i % 6) * 0.105);
                const sopro = 0.24 * Math.sin(idade * 0.85 + i);
                const x = centro.x + Math.cos(angulo) * raio + sopro * ventoX;
                const z = centro.z + Math.sin(angulo) * raio + sopro * ventoZ;
                const rastroAtivo = Math.max(0, (perturbacao.fim - agora) / 540);
                const pertoRastro = rastroAtivo > 0
                    ? Math.max(0, 1 - Math.hypot(x - perturbacao.x, z - perturbacao.z) / 2)
                    : 0;
                const deslocamento = Math.sin(rastroAtivo * Math.PI) * pertoRastro;
                sprite.position.set(x + perturbacao.vx * deslocamento, y, z + perturbacao.vz * deslocamento);
                sprite.size = (0.25 + centro.raio * (0.49 + (i % 4) * 0.045));
                sprite.angle = angulo * 0.18;
                sprite.color.a = centro.densidade * (0.78 - (i % 4) * 0.06);
            } else {
                if (p.fim <= agora) {
                    sprite.isVisible = false;
                    continue;
                }
                const t = 1 - (p.fim - agora) / 620;
                p.x += (p.vx + ventoX) * dt;
                p.z += (p.vz + ventoZ) * dt;
                sprite.position.set(p.x, p.y + t * 0.32, p.z);
                sprite.size = 0.65 + t * 0.85;
                sprite.color.a = 0.47 * (1 - t) * centro.densidade;
            }
            sprite.isVisible = sprite.color.a > 0.01;
        }

        const distanciaCamera = Math.hypot(cameraPos.x - centro.x, cameraPos.z - centro.z);
        const dentroCamera = cameraPos.y >= centro.y && cameraPos.y <= centro.y + centro.altura
            ? Math.max(0, 1 - distanciaCamera / Math.max(0.01, centro.raio))
            : 0;
        nevoa.style.opacity = (dentroCamera * centro.densidade * 0.52).toFixed(2);
    }

    return {
        disparar,
        atualizar,
        bloqueiaVisao: volume.bloqueiaVisao,
        efeitoAtivo: () => ativo && (inicioImpacto === -Infinity || agoraMs() < inicioImpacto + REGRAS_BOMBA_FUMACA.duracaoSegundos * 1000),
        destruir: () => nevoa?.remove(),
    };
}
