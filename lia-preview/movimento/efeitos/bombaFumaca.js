import { agoraMs } from '../cenario/relogioSincronizado.js';
import { criarSilhuetaFumaca } from './silhuetaFumaca.js';

export const REGRAS_BOMBA_FUMACA = Object.freeze({
    duracaoSegundos: 6,
    intervaloDisparoMs: 250,
    cargasMaximas: 3,
    raioMetros: 6,
    alturaMetros: 6,
    expansaoSegundos: 0.4,
});

const TEMPO_IMPACTO_MS = 150;
const TUFOS_BASE = 15;
const PLANOS_POR_TUFO = 3;
const SPRITES_TOPO = 8;
const INCLINACOES_BASE = [0.23, 0.61, 0.99];
const SPRITES_POR_NUVEM = SPRITES_TOPO + 6;
const DURACAO_LANCAMENTO_MS = TEMPO_IMPACTO_MS + REGRAS_BOMBA_FUMACA.duracaoSegundos * 1000;
const MAX_NUVENS = REGRAS_BOMBA_FUMACA.cargasMaximas;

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

function criarMaterialBaseFumaca(scene, BABYLON, textura) {
    const material = new BABYLON.ShaderMaterial('hfBombaBaseMaterial', scene, {
        vertexSource: `
            attribute vec3 position;
            attribute vec2 uv;
            attribute vec4 color;
            uniform mat4 worldViewProjection;
            varying vec2 vUV;
            varying float vOpacidade;
            void main() {
                gl_Position = worldViewProjection * vec4(position, 1.0);
                vUV = uv;
                vOpacidade = color.a;
            }
        `,
        fragmentSource: `
            precision mediump float;
            uniform sampler2D fumaca;
            varying vec2 vUV;
            varying float vOpacidade;
            void main() {
                vec4 texel = texture2D(fumaca, vUV);
                float opacidade = texel.a * vOpacidade;
                if (opacidade < 0.01) discard;
                gl_FragColor = vec4(texel.rgb, opacidade);
            }
        `,
    }, {
        attributes: ['position', 'uv', 'color'],
        uniforms: ['worldViewProjection'],
        samplers: ['fumaca'],
        needAlphaBlending: true,
    });
    material.setTexture('fumaca', textura);
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    return material;
}

function criarBaseFumaca(scene, BABYLON, material) {
    const mesh = new BABYLON.Mesh('hfBombaBaseCruzada', scene);
    const posicoes = new Float32Array(TUFOS_BASE * PLANOS_POR_TUFO * 4 * 3);
    const cores = new Float32Array(TUFOS_BASE * PLANOS_POR_TUFO * 4 * 4).fill(1);
    const indices = [];
    const uvs = [];
    for (let plano = 0; plano < TUFOS_BASE * PLANOS_POR_TUFO; plano++) {
        const i = plano * 4;
        indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
        uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.PositionKind, posicoes, true);
    mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind, cores, true);
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uvs);
    mesh.setIndices(indices);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.setEnabled(false);

    function atualizar(centro, idade, ventoX, ventoZ, cameraPos, escalaOpacidade) {
        mesh.position.set(centro.x, centro.y, centro.z);
        for (let tufo = 0; tufo < TUFOS_BASE; tufo++) {
            const fase = tufo * 2.39996;
            const angulo = fase + idade * (tufo % 2 === 0 ? 0.11 : -0.08);
            const raio = centro.raio * Math.sqrt(tufo / (TUFOS_BASE - 1)) * (0.68 + (tufo % 3) * 0.03);
            const sopro = 0.24 * Math.sin(idade * 0.85 + tufo);
            const x = Math.cos(angulo) * raio + sopro * ventoX;
            const z = Math.sin(angulo) * raio + sopro * ventoZ;
            const tamanho = 0.25 + centro.raio * (0.52 + (tufo % 4) * 0.045);
            const opacidade = escalaOpacidade * centro.densidade * (0.79 - (tufo % 3) * 0.04);

            // Pétalas arredondadas sobrepostas em alturas e inclinações diferentes.
            // As pétalas mais rasas cobrem a base quando vista de cima.
            for (let plano = 0; plano < PLANOS_POR_TUFO; plano++) {
                const rotacao = fase + plano * 2.03;
                const cos = Math.cos(rotacao);
                const sin = Math.sin(rotacao);
                const inclinacao = INCLINACOES_BASE[(tufo + plano) % PLANOS_POR_TUFO];
                const subida = Math.sin(inclinacao);
                const avancada = Math.cos(inclinacao);
                const meio = tamanho * (0.54 - plano * 0.04);
                const dx = cos * meio;
                const dz = sin * meio;
                const ux = -sin * avancada * meio;
                const uy = subida * meio;
                const uz = cos * avancada * meio;
                const cx = x + cos * tamanho * 0.12;
                const cz = z + sin * tamanho * 0.12;
                // Evita que o piso recorte a textura em linhas retas.
                const cy = Math.max(uy + 0.04, centro.altura * (0.07 + ((tufo + plano * 2) % 5) * 0.032));
                const vistaX = cameraPos.x - centro.x - cx;
                const vistaY = cameraPos.y - centro.y - cy;
                const vistaZ = cameraPos.z - centro.z - cz;
                const distanciaVista = Math.max(0.001, Math.hypot(vistaX, vistaY, vistaZ));
                const frente = Math.abs(-sin * subida * vistaX - avancada * vistaY + cos * subida * vistaZ) / distanciaVista;
                const alphaPlano = opacidade * Math.max(0, Math.min(1, (frente - 0.10) / 0.25));
                const vertice = (tufo * PLANOS_POR_TUFO + plano) * 4;
                posicoes.set([
                    cx - dx - ux, cy - uy, cz - dz - uz,
                    cx + dx - ux, cy - uy, cz + dz - uz,
                    cx + dx + ux, cy + uy, cz + dz + uz,
                    cx - dx + ux, cy + uy, cz - dz + uz,
                ], vertice * 3);
                for (let canto = 0; canto < 4; canto++) cores[(vertice + canto) * 4 + 3] = alphaPlano;
            }
        }
        mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, posicoes, true);
        mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, cores);
        mesh.setEnabled(centro.densidade > 0.01);
    }

    return { mesh, atualizar };
}

function criarNuvem(scene, BABYLON, manager, materialCapsula, materialBase, onImpacto) {
    const capsule = BABYLON.MeshBuilder.CreateCylinder('hfBombaCapsula', {
        height: 0.22, diameter: 0.14, tessellation: 8,
    }, scene);
    capsule.material = materialCapsula;
    capsule.isPickable = false;
    capsule.setEnabled(false);
    const base = criarBaseFumaca(scene, BABYLON, materialBase);
    const volume = criarVolumeBombaFumaca();
    let inicioLancamento = -Infinity;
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
    const particulas = Array.from({ length: SPRITES_POR_NUVEM }, (_, i) => {
        const sprite = new BABYLON.Sprite('hfBombaNuvem_' + i, manager);
        sprite.isVisible = false;
        return { sprite, fim: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0 };
    });

    function emCurso(agora) {
        return ativo && agora < inicioLancamento + DURACAO_LANCAMENTO_MS;
    }

    function disparar(posOrigem, posImpacto, agora) {
        origem = { ...posOrigem };
        impacto = { ...posImpacto };
        inicioLancamento = agora;
        inicioImpacto = -Infinity;
        ativo = true;
        derivaX = 0;
        derivaZ = 0;
        proximoRastroEm = 0;
        perturbacao.fim = 0;
        atores.clear();
        base.mesh.setEnabled(false);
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
            const rastro = particulas[SPRITES_TOPO + (cursorRastro++ % (SPRITES_POR_NUVEM - SPRITES_TOPO))];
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

    function atualizar(dt, vento, cameraPos, personagens, agora, escalaOpacidade) {
        if (!ativo) return;
        if (!emCurso(agora)) {
            if (inicioImpacto === -Infinity) capsule.setEnabled(false);
            ativo = false;
            base.mesh.setEnabled(false);
            for (const p of particulas) p.sprite.isVisible = false;
            return;
        }
        if (inicioImpacto === -Infinity) {
            const t = Math.min(1, (agora - inicioLancamento) / TEMPO_IMPACTO_MS);
            capsule.position.set(
                origem.x + (impacto.x - origem.x) * t,
                origem.y + (impacto.y - origem.y) * t + 0.22 * Math.sin(t * Math.PI),
                origem.z + (impacto.z - origem.z) * t,
            );
            capsule.rotation.x = t * 5;
            if (t < 1) return;
            capsule.setEnabled(false);
            inicioImpacto = inicioLancamento + TEMPO_IMPACTO_MS;
            volume.iniciar(impacto, inicioImpacto);
            onImpacto?.(impacto);
        }

        volume.atualizar(agora);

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
        atualizarRastros(agora, personagens);
        const idade = (agora - inicioImpacto) / 1000;

        base.atualizar(centro, idade, ventoX, ventoZ, cameraPos, escalaOpacidade);

        for (let i = 0; i < SPRITES_POR_NUVEM; i++) {
            const p = particulas[i];
            const sprite = p.sprite;
            if (i < SPRITES_TOPO) {
                const angulo = (i + TUFOS_BASE) * 2.39996 + idade * (i % 2 === 0 ? 0.11 : -0.08);
                const raio = centro.raio * (0.13 + Math.sqrt(i / SPRITES_TOPO) * 0.64);
                const proporcaoAltura = 0.37 + (i % 4) * 0.105;
                const y = centro.y + centro.altura * proporcaoAltura;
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
                sprite.color.a = escalaOpacidade * centro.densidade * (0.97 - (i % 4) * 0.06);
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
                sprite.color.a = escalaOpacidade * 0.47 * (1 - t) * centro.densidade;
            }
            sprite.isVisible = sprite.color.a > 0.01;
        }
    }

    return {
        disparar,
        atualizar,
        emCurso,
        obterVolume: agora => inicioImpacto !== -Infinity && emCurso(agora) ? volume.estado : null,
        obterInicio: () => inicioImpacto,
        destruir: () => base.mesh.dispose(),
        bloqueiaVisao: (origem, alvo) => inicioImpacto !== -Infinity && volume.bloqueiaVisao(origem, alvo),
    };
}

export function criarBombaFumaca(scene, BABYLON, { onImpacto }) {
    const nuvens = [];
    let manager;
    let materialCapsula;
    let materialBase;
    const silhueta = criarSilhuetaFumaca(BABYLON, MAX_NUVENS);

    function preparar() {
        if (manager) return;
        manager = new BABYLON.SpriteManager('hfBombaFumacaSprites', '', MAX_NUVENS * SPRITES_POR_NUVEM, 128, scene);
        manager.texture = criarTexturaFumaca(scene, BABYLON);
        materialBase = criarMaterialBaseFumaca(scene, BABYLON, manager.texture);

        materialCapsula = new BABYLON.StandardMaterial('hfBombaCapsulaMat', scene);
        materialCapsula.diffuseColor = new BABYLON.Color3(0.32, 0.23, 0.16);
        materialCapsula.emissiveColor = new BABYLON.Color3(0.18, 0.1, 0.04);
    }

    function disparar(posOrigem, posImpacto) {
        preparar();
        const agora = agoraMs();
        let nuvem = nuvens.find(item => !item.emCurso(agora));
        if (!nuvem) {
            if (nuvens.length >= MAX_NUVENS) return false;
            nuvem = criarNuvem(scene, BABYLON, manager, materialCapsula, materialBase, onImpacto);
            nuvens.push(nuvem);
        }
        nuvem.disparar(posOrigem, posImpacto, agora);
        return true;
    }

    function atualizar(dt, vento, cameraPos, obterPersonagens, intensidadeNoite) {
        if (!manager) return;
        const agora = agoraMs();
        const personagens = nuvens.some(item => item.emCurso(agora)) ? obterPersonagens() : [];
        for (const nuvem of nuvens) {
            const volume = nuvem.obterVolume(agora);
            let sobrepostas = 0;
            if (volume) {
                for (const outra of nuvens) {
                    if (outra === nuvem) continue;
                    const vizinha = outra.obterVolume(agora);
                    if (vizinha && Math.hypot(volume.x - vizinha.x, volume.z - vizinha.z) < volume.raio + vizinha.raio) {
                        sobrepostas += vizinha.densidade;
                    }
                }
            }
            const escalaOpacidade = 1 / (1 + sobrepostas * 0.5);
            nuvem.atualizar(dt, vento, cameraPos, personagens, agora, escalaOpacidade);
        }
        silhueta.atualizar(nuvens, agora, intensidadeNoite);
    }

    return {
        disparar,
        atualizar,
        registrarMalhas: silhueta.registrarMalhas,
        bloqueiaVisao: (origem, alvo) => {
            const agora = agoraMs();
            return nuvens.some(nuvem => nuvem.emCurso(agora) && nuvem.bloqueiaVisao(origem, alvo));
        },
        obterNuvemPerceptivel(origem, pista, paredeEntre) {
            const agora = agoraMs();
            let maisProxima = null;
            let menorDistancia = Infinity;
            for (const nuvem of nuvens) {
                const volume = nuvem.obterVolume(agora);
                if (!volume || volume.densidade < 0.32) continue;
                const distancia = Math.hypot(origem.x - volume.x, origem.z - volume.z);
                const interrompePista = pista && nuvem.bloqueiaVisao(origem, pista);
                if (distancia > 10 && !interrompePista) continue;
                if (distancia > volume.raio && paredeEntre(volume)) continue;
                if (distancia >= menorDistancia) continue;
                menorDistancia = distancia;
                maisProxima = { x: volume.x, z: volume.z, raio: volume.raio, inicio: nuvem.obterInicio() };
            }
            return maisProxima;
        },
        efeitoAtivo: () => {
            const agora = agoraMs();
            return nuvens.some(nuvem => nuvem.emCurso(agora));
        },
        destruir() {
            for (const nuvem of nuvens) nuvem.destruir();
            materialBase?.dispose();
            silhueta.atualizar([], agoraMs(), 0);
        },
    };
}
