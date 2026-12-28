import { animacaoHumana } from '../personagens/animacao.js';
import { personalizarLia, coresPadrao } from '../personagens/personalizacao.js';

const patrulhas = [
    { x: -.95, z: 2.6, raioX: .72, raioZ: 2.3, fase: 2.3, cores: { Blusa: '#d56652', Calça: '#272a40' } },
    { x: 0, z: 3.5, raioX: .75, raioZ: 2.6, fase: 1.8, cores: { Blusa: '#588149', Calça: '#eee2cc' } },
    { x: .95, z: 4.1, raioX: .68, raioZ: 2.4, fase: .8, cores: { Blusa: '#edaf50', Calça: '#9a89ba' } },
];

// Distâncias calibradas para celular (~1,5 quadra = ~24-27m)
const DISTANCIA_SOMBRA_INICIO_FADE = 18;
const DISTANCIA_SOMBRA_FIM_FADE = 27;
const DISTANCIA_ANIM_MEDIA = 16;
const DISTANCIA_CABELO_MEDIO = 10;
const DISTANCIA_MAXIMA_VISIVEL = 62;

// Teste 2D rápido (segmento vs AABB) para detectar se um prédio bloqueia a linha de visão.
function segmentoInterceptaCaixa(ax, az, bx, bz, b) {
    const dx = bx - ax;
    const dz = bz - az;
    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;
    let tMin = 0;
    let tMax = 1;

    if (Math.abs(dx) < 1e-6) {
        if (ax < minX || ax > maxX) return false;
    } else {
        let t1 = (minX - ax) / dx;
        let t2 = (maxX - ax) / dx;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return false;
    }

    if (Math.abs(dz) < 1e-6) {
        if (az < minZ || az > maxZ) return false;
    } else {
        let t1 = (minZ - az) / dz;
        let t2 = (maxZ - az) / dz;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return false;
    }
    return tMax >= 0 && tMin <= 1;
}

function estaOcluido(ax, az, bx, bz, obstaculos) {
    if (!obstaculos || !obstaculos.length) return false;
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (b.height < 1.6) continue;
        if (segmentoInterceptaCaixa(ax, az, bx, bz, b)) return true;
    }
    return false;
}

// Cria 1 textura radial suave compartilhada para a sombra circular no chão (Blob Shadow)
function criarTexturaSombraCircular(scene) {
    const tex = new BABYLON.DynamicTexture('botBlobShadowTex', { width: 64, height: 64 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0.0, 'rgba(8, 12, 22, 0.56)');
    grad.addColorStop(0.55, 'rgba(8, 12, 22, 0.28)');
    grad.addColorStop(1.0, 'rgba(8, 12, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    tex.hasAlpha = true;
    tex.update();
    return tex;
}

export function criarTesteMultiplayer(scene, chao, clipes, coresJogador, sombras, obstaculos = [], escuridao = null) {
    let modelo;
    let carregando;
    let texSombraCircular = null;
    const bots = [];

    const camForwardTemp = new BABYLON.Vector3();

    function criarDiscoSombra(indice) {
        if (!texSombraCircular) texSombraCircular = criarTexturaSombraCircular(scene);
        const mat = new BABYLON.StandardMaterial('botBlobMat_' + indice, scene);
        mat.disableLighting = true;
        mat.diffuseTexture = texSombraCircular;
        mat.useAlphaFromDiffuseTexture = true;
        mat.disableDepthWrite = true;
        mat.alpha = 1;

        const disco = BABYLON.MeshBuilder.CreateGround('botBlob_' + indice, { width: 0.92, height: 0.92 }, scene);
        disco.material = mat;
        disco.isPickable = false;
        disco.receiveShadows = false;
        return { disco, mat };
    }

    async function ativar() {
        if (!modelo) {
            carregando ??= BABYLON.SceneLoader.LoadAssetContainerAsync('personagens/', 'Lia.glb', scene)
                .finally(() => { carregando = null; });
            modelo = await carregando;
        }
        if (scene.isDisposed || bots.length) return;
        try {
            patrulhas.forEach((rota, indice) => {
                const instancia = modelo.instantiateModelsToScene(undefined, false, { doNotInstantiate: true });
                const root = new BABYLON.TransformNode('botTeste' + (indice + 1), scene);
                for (const node of instancia.rootNodes) node.parent = root;

                const sombraCircular = criarDiscoSombra(indice + 1);
                const bot = {
                    instancia,
                    root,
                    rota,
                    materiais: [],
                    angulo: rota.fase,
                    tempo: 0,
                    acumAnim: 0,
                    acumEscuridao: 0,
                    visivel: true,
                    sombraDisco: sombraCircular.disco,
                    sombraMat: sombraCircular.mat,
                    sombraAlphaAtual: 1,
                };
                bots.push(bot);

                const malhas = root.getChildMeshes();
                bot.malhas = malhas;
                // Bots NÃO entram no ShadowGenerator 3D (corta 100% da passagem de sombra skinned na GPU!)
                // Em vez disso, usam sombra circular leve no chão com fade suave por distância.
                for (const malha of malhas) {
                    if (malha) malha.receiveShadows = false;
                }

                const materiais = new Map();
                for (const malha of malhas) {
                    const original = malha.material;
                    if (!original || !Object.hasOwn(coresPadrao, original.name)) continue;
                    if (!materiais.has(original)) {
                        const copia = original.clone(original.name);
                        materiais.set(original, copia);
                        bot.materiais.push(copia);
                    }
                    malha.material = materiais.get(original);
                }
                const cores = { ...rota.cores };
                if (cores.Blusa === coresJogador.Blusa && cores.Calça === coresJogador.Calça) cores.Calça = '#855840';
                personalizarLia(malhas)(cores);
                posicionar(bot);
                bot.posar = animacaoHumana(instancia.skeletons[0], root, clipes, chao);
                bot.atualizarEscuridao = escuridao?.criarControladorPersonagem(malhas, false) || null;
                // Aplica 1 pose inicial imediata para não ficar em T-pose se iniciar oculto
                bot.posar(0.016, 2.2, true, 0, null, false, 0, { ik: false, balanco: false, qualidadeBalanco: 'off' });
            });
        } catch (erro) {
            desativar();
            throw erro;
        }
    }

    function desativar() {
        for (const bot of bots.splice(0)) {
            bot.sombraDisco?.dispose();
            bot.sombraMat?.dispose();
            bot.instancia.dispose();
            bot.root.dispose();
            for (const material of bot.materiais) material.dispose();
        }
    }

    function posicionar(bot) {
        const { root, rota, angulo, sombraDisco } = bot;
        const x = rota.x + Math.cos(angulo) * rota.raioX;
        const z = rota.z + Math.sin(angulo) * rota.raioZ;
        const y = chao.guide(x, z);
        root.position.set(x, y, z);
        root.rotation.y = Math.atan2(-Math.sin(angulo) * rota.raioX, Math.cos(angulo) * rota.raioZ);
        if (sombraDisco) {
            sombraDisco.position.set(x, y + 0.025, z);
        }
    }

    const detalhesBot = { ik: false, balanco: false, qualidadeBalanco: 'off' };

    function atualizar(dt, referencia = null, ehNoite = false, camera = null, bolhaSecundaria = null) {
        const raioBolha = Math.max(6, bolhaSecundaria?.raio ?? DISTANCIA_SOMBRA_INICIO_FADE);
        const fadeBolha = Math.max(2, bolhaSecundaria?.fade ?? (DISTANCIA_SOMBRA_FIM_FADE - DISTANCIA_SOMBRA_INICIO_FADE));
        const raioFimFade = raioBolha + fadeBolha;

        let camPos = null;
        let camFwdX = 0;
        let camFwdZ = 0;
        if (camera) {
            camPos = camera.globalPosition || camera.position;
            camera.getDirectionToRef(BABYLON.Axis.Z, camForwardTemp);
            const len = Math.hypot(camForwardTemp.x, camForwardTemp.z) || 1;
            camFwdX = camForwardTemp.x / len;
            camFwdZ = camForwardTemp.z / len;
        }

        for (const bot of bots) {
            bot.tempo += dt;
            // Deslocamento na rua sempre suave em todos os frames (evita "pulinhos")
            const corrida = .5 + .5 * Math.tanh(4 * Math.sin(bot.tempo * .9 + bot.rota.fase));
            const velocidade = 2.15 + 1.9 * corrida;
            const tangente = Math.hypot(Math.sin(bot.angulo) * bot.rota.raioX, Math.cos(bot.angulo) * bot.rota.raioZ);
            bot.angulo += dt * velocidade / tangente;
            posicionar(bot);

            const bx = bot.root.position.x;
            const bz = bot.root.position.z;
            const dist = referencia ? Math.hypot(bx - referencia.x, bz - referencia.z) : 0;

            // 1. Frustum + Occlusion Culling REAL:
            // Se o bot estiver atrás da câmera, atrás de um prédio ou muito distante,
            // desliga renderização E pausa o esqueleto (custo ~0 GPU e ~0 CPU!).
            let atrasDaCamera = false;
            if (camPos && dist > 2.4) {
                const toX = bx - camPos.x;
                const toZ = bz - camPos.z;
                const toLen = Math.hypot(toX, toZ) || 1;
                const dot = (toX * camFwdX + toZ * camFwdZ) / toLen;
                atrasDaCamera = dot < -0.18;
            }
            const ignorarOclusao = Boolean(bolhaSecundaria?.raioXAtivo);
            const ocluido = referencia
                ? (dist > DISTANCIA_MAXIMA_VISIVEL || (!ignorarOclusao && estaOcluido(referencia.x, referencia.z, bx, bz, obstaculos)))
                : false;
            const deveMostrar = !atrasDaCamera && !ocluido;

            if (bot.visivel !== deveMostrar) {
                bot.visivel = deveMostrar;
                bot.root.setEnabled(deveMostrar);
                if (!deveMostrar && bot.sombraDisco) {
                    bot.sombraDisco.setEnabled(false);
                }
            }

            if (!deveMostrar) continue;

            // 2. Sombra circular suave com FADE gradual na borda da Bolha Secundária
            if (bot.sombraDisco && bot.sombraMat) {
                const fatorDistancia = dist <= raioBolha
                    ? 1
                    : dist >= raioFimFade
                      ? 0
                      : 1 - (dist - raioBolha) / fadeBolha;
                const alvoAlpha = fatorDistancia * (ehNoite ? 0.45 : 0.92);
                bot.sombraAlphaAtual += (alvoAlpha - bot.sombraAlphaAtual) * Math.min(1, dt * 6.5);
                const mostrarSombra = bot.sombraAlphaAtual > 0.02;
                if (bot.sombraDisco.isEnabled() !== mostrarSombra) {
                    bot.sombraDisco.setEnabled(mostrarSombra);
                }
                if (mostrarSombra) {
                    bot.sombraMat.alpha = bot.sombraAlphaAtual;
                }
            }

            // 3. Tudo unificado no mesmo raio da Bolha Secundária:
            // dentro -> 30 FPS + balanço de cabelo; fora -> 15 FPS + sem balanço de cabelo
            const dentroDaBolha = dist <= raioBolha;
            const intervaloAnim = dentroDaBolha ? (1 / 30) : (1 / 15);
            bot.acumAnim += dt;
            if (bot.acumAnim >= intervaloAnim) {
                const dtAnim = bot.acumAnim;
                bot.acumAnim = 0;
                const qualidadeBalanco = dentroDaBolha ? 'medio' : 'off';
                detalhesBot.ik = false;
                detalhesBot.balanco = dentroDaBolha;
                detalhesBot.qualidadeBalanco = qualidadeBalanco;
                bot.posar(dtAnim, velocidade, true, corrida, null, false, 0, detalhesBot);
            }

            // 4. Escurecimento em becos atualizado a ~10 Hz (suficiente para transição suave)
            bot.acumEscuridao += dt;
            if (bot.acumEscuridao >= 0.1) {
                bot.atualizarEscuridao?.(bot.acumEscuridao, bot.root.position, ehNoite);
                bot.acumEscuridao = 0;
            }
        }
    }

    function obterPosicoes() {
        return bots.map(b => ({
            x: b.root.position.x,
            y: b.root.position.y,
            z: b.root.position.z,
        }));
    }

    return { ativar, desativar, atualizar, obterPosicoes };
}
