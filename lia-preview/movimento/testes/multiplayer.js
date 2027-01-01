import { animacaoHumana } from '../personagens/animacao.js';
import { personalizarLia, coresPadrao } from '../personagens/personalizacao.js';
import { criarCerebroBot } from '../ia/cerebroBot.js';
import {
    ALTURA_MINIMA_OBSTACULO_BOT,
    criarNavGridCidade,
    RAIO_NAVEGACAO_BOT,
    LIMITES_NAVEGACAO_CIDADE,
} from '../ia/navGridCidade.js';

// 3 Bots com personalidades únicas e pontos de nascimento em ruas reais da Cidade (cruzamentos livres!)
const perfisBots = [
    {
        id: 'bot-1',
        nome: 'BRUNO',
        personalidade: 'ousado',
        spawnX: -25.5,
        spawnZ: 22,
        x: -.95,
        z: 2.6,
        raioX: .72,
        raioZ: 2.3,
        fase: 2.3,
        cores: { Blusa: '#edaf50', Calça: '#29596b' },
    },
    {
        id: 'bot-2',
        nome: 'MAYA',
        personalidade: 'estrategista',
        spawnX: 25.5,
        spawnZ: 0,
        x: 0,
        z: 3.5,
        raioX: .75,
        raioZ: 2.6,
        fase: 1.8,
        cores: { Blusa: '#e18baa', Calça: '#272a40' },
    },
    {
        id: 'bot-3',
        nome: 'LEO',
        personalidade: 'cauteloso',
        spawnX: 0,
        spawnZ: -22,
        x: .95,
        z: 4.1,
        raioX: .68,
        raioZ: 2.4,
        fase: .8,
        cores: { Blusa: '#eee2cc', Calça: '#588149' },
    },
];

// Distâncias calibradas para celular (~1,5 quadra = ~24-27m)
const DISTANCIA_SOMBRA_INICIO_FADE = 18;
const DISTANCIA_SOMBRA_FIM_FADE = 27;
const DISTANCIA_MAXIMA_VISIVEL = 78;
const RAIO_BOT_COLISAO = RAIO_NAVEGACAO_BOT;
const RAIO_SEPARACAO_PERSONAGEM = 0.78;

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
        // APENAS prédios reais ocultam personagens (árvores, postes, bancos e cercas NUNCA fazem o bot sumir!)
        if (!b || b.height < 3.0 || b.w < 4.0 || b.d < 4.0) continue;
        if (segmentoInterceptaCaixa(ax, az, bx, bz, b)) return true;
    }
    return false;
}

function pontoBloqueado(x, z, obstaculos, margem = RAIO_BOT_COLISAO + 0.14) {
    if (!obstaculos || !obstaculos.length) return false;
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || b.height < ALTURA_MINIMA_OBSTACULO_BOT) continue;
        if (Math.abs(x - b.x) < b.w * 0.5 + margem && Math.abs(z - b.z) < b.d * 0.5 + margem) {
            return true;
        }
    }
    return false;
}

/**
 * Sensor frontal (2 antenas + sonda central) para contornar árvores, bancos, postes e quinas
 * ANTES de bater neles — evita que bots fiquem presos em árvores!
 */
function desviarObstaculosFrente(x, z, vx, vz, obstaculos, ladoPreferido = 1) {
    const vel = Math.hypot(vx, vz);
    if (vel < 0.08 || !obstaculos || !obstaculos.length) return { vx, vz, desviou: false };
    const dirX = vx / vel;
    const dirZ = vz / vel;

    const frenteCurta = pontoBloqueado(x + dirX * 1.15, z + dirZ * 1.15, obstaculos);
    const frenteMedia = pontoBloqueado(x + dirX * 2.15, z + dirZ * 2.15, obstaculos);
    if (!frenteCurta && !frenteMedia) return { vx, vz, desviou: false };

    const angulos = [0.65 * ladoPreferido, -0.65 * ladoPreferido, 1.18 * ladoPreferido, -1.18 * ladoPreferido, 1.57 * ladoPreferido, -1.57 * ladoPreferido];
    for (let i = 0; i < angulos.length; i++) {
        const c = Math.cos(angulos[i]);
        const s = Math.sin(angulos[i]);
        const nx = dirX * c - dirZ * s;
        const nz = dirX * s + dirZ * c;
        if (!pontoBloqueado(x + nx * 1.25, z + nz * 1.25, obstaculos) && !pontoBloqueado(x + nx * 2.1, z + nz * 2.1, obstaculos)) {
            return { vx: nx * vel, vz: nz * vel, desviou: true };
        }
    }
    // Fallback lateral
    return { vx: -dirZ * ladoPreferido * vel, vz: dirX * ladoPreferido * vel, desviou: true };
}

function resolverColisaoBot(x, z, obstaculos) {
    const { minX, maxX, minZ, maxZ } = LIMITES_NAVEGACAO_CIDADE;
    let rx = Math.max(minX, Math.min(maxX, x));
    let rz = Math.max(minZ, Math.min(maxZ, z));
    if (!obstaculos || !obstaculos.length) return { x: rx, z: rz };

    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || b.height < ALTURA_MINIMA_OBSTACULO_BOT) continue;
        const hw = b.w * 0.5 + RAIO_BOT_COLISAO;
        const hd = b.d * 0.5 + RAIO_BOT_COLISAO;
        const dx = rx - b.x;
        const dz = rz - b.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
            const penX = hw - Math.abs(dx);
            const penZ = hd - Math.abs(dz);
            if (penX < penZ) {
                rx = b.x + (dx >= 0 ? hw : -hw);
            } else {
                rz = b.z + (dz >= 0 ? hd : -hd);
            }
        }
    }
    return { x: rx, z: rz };
}

function anguloMaisCurto(atual, alvo) {
    let diff = ((alvo - atual + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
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

/**
 * Réplica fiel 1:1 do marcador luminoso acima da cabeça do Caçador (aprovado em hidefall_marcador_cabeca_v1):
 * - Aura ambiente vermelho-âmbar suave
 * - Losango superior facetado com borda luminosa dourado-pêssego e núcleo vermelho-coral
 * - Chevron inferior em "V" afiado apontando para baixo abraçando o losango
 */
function criarTexturaMarcadorCacador(scene) {
    const S = 256;
    const tex = new BABYLON.DynamicTexture('hunterOverheadMarkerTex', { width: S, height: S }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, S, S);

    // 1. Brilho ambiente vermelho-âmbar suave por trás
    const aura = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
    aura.addColorStop(0.0, 'rgba(255, 76, 38, 0.44)');
    aura.addColorStop(0.45, 'rgba(244, 52, 34, 0.20)');
    aura.addColorStop(1.0, 'rgba(244, 52, 34, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, S, S);

    ctx.save();
    ctx.shadowColor = 'rgba(255, 82, 38, 0.92)';
    ctx.shadowBlur = 16;

    // 2. Losango superior alongado (camada externa luminosa)
    const gradDiam = ctx.createLinearGradient(128, 22, 128, 142);
    gradDiam.addColorStop(0.0, '#FFE4A8');
    gradDiam.addColorStop(0.42, '#FF8442');
    gradDiam.addColorStop(1.0, '#F03824');

    ctx.beginPath();
    ctx.moveTo(128, 24);
    ctx.lineTo(166, 92);
    ctx.lineTo(128, 136);
    ctx.lineTo(90, 92);
    ctx.closePath();
    ctx.fillStyle = gradDiam;
    ctx.fill();
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = '#FFE2A8';
    ctx.lineJoin = 'miter';
    ctx.stroke();

    // Faceta interna vermelha-coral saturada do losango
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(128, 52);
    ctx.lineTo(148, 92);
    ctx.lineTo(128, 120);
    ctx.lineTo(108, 92);
    ctx.closePath();
    ctx.fillStyle = '#E63322';
    ctx.fill();

    // 3. Chevron inferior em "V" afiado abraçando o losango
    ctx.shadowColor = 'rgba(255, 82, 38, 0.92)';
    ctx.shadowBlur = 16;
    const gradV = ctx.createLinearGradient(128, 102, 128, 228);
    gradV.addColorStop(0.0, '#FFC684');
    gradV.addColorStop(0.45, '#FF6836');
    gradV.addColorStop(1.0, '#E82E20');

    ctx.beginPath();
    ctx.moveTo(46, 104);
    ctx.quadraticCurveTo(92, 128, 128, 166);
    ctx.quadraticCurveTo(164, 128, 210, 104);
    ctx.lineTo(128, 226);
    ctx.closePath();
    ctx.fillStyle = gradV;
    ctx.fill();
    ctx.lineWidth = 4.0;
    ctx.strokeStyle = '#FFE0A2';
    ctx.lineJoin = 'miter';
    ctx.stroke();

    // Detalhe interno mais quente dentro do chevron "V"
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(74, 126);
    ctx.quadraticCurveTo(104, 148, 128, 178);
    ctx.quadraticCurveTo(152, 148, 182, 126);
    ctx.lineTo(128, 206);
    ctx.closePath();
    ctx.fillStyle = '#EE3B24';
    ctx.fill();

    ctx.restore();
    tex.hasAlpha = true;
    tex.update();
    return tex;
}

export function criarTesteMultiplayer(
    scene,
    chao,
    clipes,
    coresJogador,
    sombras,
    obstaculos = [],
    escuridao = null,
    opcoes = {}
) {
    let modelo;
    let carregando;
    let texSombraCircular = null;
    let texMarcadorCacador = null;
    const bots = [];
    const modoCidade = Boolean(opcoes.modoCidade ?? (obstaculos && obstaculos.length > 6));
    const navGrid = modoCidade ? criarNavGridCidade(obstaculos) : null;
    let papelJogadorAtual = opcoes.papelJogador || 'fugitivo';
    let motorPartidaRef = opcoes.motorPartida || null;
    const sistemaPoderesRef = opcoes.sistemaPoderes || null;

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

    function criarMarcadorCabecaCacador(indice, parentRoot) {
        if (!texMarcadorCacador) texMarcadorCacador = criarTexturaMarcadorCacador(scene);
        const mat = new BABYLON.StandardMaterial('hunterMarkerMat_' + indice, scene);
        mat.disableLighting = true;
        mat.diffuseTexture = texMarcadorCacador;
        mat.emissiveTexture = texMarcadorCacador;
        mat.useAlphaFromDiffuseTexture = true;
        mat.disableDepthWrite = true;
        mat.backFaceCulling = false;

        const placa = BABYLON.MeshBuilder.CreatePlane('hunterMarker_' + indice, { width: 0.56, height: 0.56 }, scene);
        placa.parent = parentRoot;
        placa.position.set(0, 2.28, 0);
        placa.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
        placa.material = mat;
        placa.isPickable = false;
        placa.receiveShadows = false;
        placa.alwaysSelectAsActiveMesh = true;
        return { placa, mat };
    }

    function vincularMotorPartida(motor) {
        motorPartidaRef = motor;
        if (!motorPartidaRef) return;
        for (const bot of bots) {
            motorPartidaRef.registrarParticipante({
                id: bot.id,
                nome: bot.nome,
                papel: bot.papel,
                ehLocal: false,
            });
            motorPartidaRef.atualizarEstadoParticipante(bot.id, {
                x: bot.root.position.x,
                z: bot.root.position.z,
                heading: bot.heading,
                invisivel: false,
                raioXAtivo: false,
            });
        }
    }

    async function ativar() {
        if (!modelo) {
            carregando ??= BABYLON.SceneLoader.LoadAssetContainerAsync('/movimento/personagens/', 'Lia.glb', scene)
                .finally(() => { carregando = null; });
            modelo = await carregando;
        }
        if (scene.isDisposed || bots.length) return;
        try {
            perfisBots.forEach((rota, indice) => {
                const instancia = modelo.instantiateModelsToScene(undefined, false, { doNotInstantiate: true });
                const root = new BABYLON.TransformNode('botTeste' + (indice + 1), scene);
                for (const node of instancia.rootNodes) node.parent = root;

                // Se o jogador é Fugitivo, o bot 0 (BRUNO) assume o papel de Caçador; se o jogador é Caçador, os 3 bots são Fugitivos
                const papelBot = papelJogadorAtual === 'fugitivo' && indice === 0 ? 'cacador' : 'fugitivo';
                const spawnPersonalizado = Array.isArray(opcoes.spawnsBots) ? opcoes.spawnsBots[indice] : null;
                const startX = modoCidade ? (spawnPersonalizado?.x ?? rota.spawnX) : rota.x;
                const startZ = modoCidade ? (spawnPersonalizado?.z ?? rota.spawnZ) : rota.z;
                const pontoInicial = modoCidade ? opcoes.encontrarPontoNaRua?.(startX, startZ) : null;
                const xInicial = pontoInicial?.x ?? startX;
                const zInicial = pontoInicial?.z ?? startZ;

                const sombraCircular = criarDiscoSombra(indice + 1);
                const marcadorCacador = papelBot === 'cacador' ? criarMarcadorCabecaCacador(indice + 1, root) : null;
                const cerebro = modoCidade
                    ? criarCerebroBot({
                          id: rota.id,
                          nome: rota.nome,
                          papel: papelBot,
                          personalidade: rota.personalidade,
                          confiancaInicial: indice === 0 ? 0.65 : indice === 1 ? 0.55 : 0.42,
                          spawnX: xInicial,
                          spawnZ: zInicial,
                      })
                    : null;

                const bot = {
                    id: rota.id,
                    nome: rota.nome,
                    papel: papelBot,
                    personalidade: rota.personalidade,
                    cerebro,
                    instancia,
                    root,
                    rota,
                    materiais: [],
                    angulo: rota.fase,
                    heading: 0,
                    tempo: 0,
                    acumAnim: 0,
                    acumEscuridao: 0,
                    visivel: true,
                    invisivelProgresso: 0, // 0 = visível -> 1 = 100% invisível em 1.5s
                    sombraDisco: sombraCircular.disco,
                    sombraMat: sombraCircular.mat,
                    sombraAlphaAtual: 1,
                    marcadorCacadorPlaca: marcadorCacador?.placa || null,
                    marcadorCacadorMat: marcadorCacador?.mat || null,
                };
                bots.push(bot);

                const malhas = root.getChildMeshes();
                bot.malhas = malhas;
                for (const malha of malhas) {
                    if (malha) {
                        malha.receiveShadows = false;
                        // Evita que o frustum culling do Babylon apague malhas com esqueleto ao girar a câmera
                        malha.alwaysSelectAsActiveMesh = true;
                    }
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
                bot.cores = cores;
                personalizarLia(malhas)(cores);

                if (modoCidade) {
                    const y = chao.guide(xInicial, zInicial);
                    root.position.set(xInicial, y, zInicial);
                    if (sombraCircular.disco) sombraCircular.disco.position.set(xInicial, y + 0.025, zInicial);
                } else {
                    posicionarElipse(bot);
                }

                bot.posar = animacaoHumana(instancia.skeletons[0], root, clipes, chao);
                bot.atualizarEscuridao = escuridao?.criarControladorPersonagem(malhas, false) || null;
                bot.posar(0.016, 2.2, true, 0, null, false, 0, { ik: false, balanco: false, qualidadeBalanco: 'off' });

                if (motorPartidaRef) {
                    motorPartidaRef.registrarParticipante({
                        id: bot.id,
                        nome: bot.nome,
                        papel: bot.papel,
                        ehLocal: false,
                    });
                    motorPartidaRef.atualizarEstadoParticipante(bot.id, {
                        x: root.position.x,
                        z: root.position.z,
                        heading: bot.heading,
                        invisivel: false,
                        raioXAtivo: false,
                    });
                }
            });
        } catch (erro) {
            desativar();
            throw erro;
        }
    }

    function desativar() {
        for (const bot of bots.splice(0)) {
            bot.marcadorCacadorPlaca?.dispose();
            bot.marcadorCacadorMat?.dispose();
            bot.sombraDisco?.dispose();
            bot.sombraMat?.dispose();
            bot.instancia.dispose();
            bot.root.dispose();
            for (const material of bot.materiais) material.dispose();
        }
    }

    function posicionarElipse(bot) {
        const { root, rota, angulo, sombraDisco } = bot;
        const x = rota.x + Math.cos(angulo) * rota.raioX;
        const z = rota.z + Math.sin(angulo) * rota.raioZ;
        const y = chao.guide(x, z);
        root.position.set(x, y, z);
        bot.heading = Math.atan2(-Math.sin(angulo) * rota.raioX, Math.cos(angulo) * rota.raioZ);
        root.rotation.y = bot.heading;
        if (sombraDisco) {
            sombraDisco.position.set(x, y + 0.025, z);
        }
    }

    const detalhesBot = { ik: false, balanco: false, qualidadeBalanco: 'off' };

    function atualizar(dt, referencia = null, ehNoite = false, camera = null, bolhaSecundaria = null, torreSalvePos = null, extras = {}) {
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

        const listaParticipantes = motorPartidaRef ? motorPartidaRef.obterTodos() : [];
        const coletaveisAtivos = sistemaPoderesRef?.listarColetaveisAtivos?.() || [];

        for (const bot of bots) {
            bot.tempo += dt;
            const estadoMotor = motorPartidaRef?.obterParticipante?.(bot.id) || null;
            const capturado = Boolean(estadoMotor?.capturado);

            // Se o bot fugitivo foi capturado, fica oculto/espectador durante o Limbo de 10s
            if (capturado) {
                bot.amostraTravamento = null;
                if (bot.visivel) {
                    bot.visivel = false;
                    bot.root.setEnabled(false);
                    if (bot.sombraDisco) bot.sombraDisco.setEnabled(false);
                }
                continue;
            }

            let velocidade = 2.2;
            let corrida = 0;
            let invisivelAtivo = false;
            let raioXAtivo = false;

            if (bot.cerebro) {
                const eu = estadoMotor || {
                    id: bot.id,
                    x: bot.root.position.x,
                    z: bot.root.position.z,
                    heading: bot.heading,
                    vida: 100,
                    sendoVisto: false,
                    capturado: false,
                };
                const dtBot = bot.cerebro.estado?.poderAtivo === 'supervelocidade'
                    ? (extras?.dtReal || dt)
                    : dt;
                const acao = bot.cerebro.atualizar(dtBot, {
                    eu,
                    participantes: listaParticipantes,
                    clonesAtivos: extras?.clonesAtivos || [],
                    supervelocidadeAtiva: Boolean(extras?.supervelocidadeAtiva),
                    fumaca: extras.fumaca,
                    ouvirPasso: extras.ouvirPasso,
                    velocidadesPadrao: extras?.velocidadesPadrao || null,
                    obstaculos,
                    torreSalvePos,
                    portalVermelhoPos: extras?.portalVermelhoPos || null,
                    navGrid,
                    coletaveis: coletaveisAtivos,
                });

                if (acao.ativouClonesNesteTick && typeof extras?.onBotAtivarClones === 'function') {
                    extras.onBotAtivarClones(bot, 15);
                }

                const xAntes = bot.root.position.x;
                const zAntes = bot.root.position.z;
                let prox = resolverColisaoBot(
                    xAntes + acao.vx * dtBot,
                    zAntes + acao.vz * dtBot,
                    obstaculos
                );

                // Separação suave entre personagens (bots não entram dentro de outros bots nem dentro de você!)
                for (let j = 0; j < bots.length; j++) {
                    const outro = bots[j];
                    if (outro === bot || !outro.root || !outro.root.isEnabled()) continue;
                    const sdx = prox.x - outro.root.position.x;
                    const sdz = prox.z - outro.root.position.z;
                    const sdist = Math.hypot(sdx, sdz);
                    if (sdist > 0.001 && sdist < RAIO_SEPARACAO_PERSONAGEM) {
                        const empurrao = (RAIO_SEPARACAO_PERSONAGEM - sdist) * 0.55;
                        prox.x += (sdx / sdist) * empurrao;
                        prox.z += (sdz / sdist) * empurrao;
                    }
                }
                if (referencia) {
                    const pdx = prox.x - referencia.x;
                    const pdz = prox.z - referencia.z;
                    const pdist = Math.hypot(pdx, pdz);
                    if (pdist > 0.001 && pdist < RAIO_SEPARACAO_PERSONAGEM) {
                        const empurrao = (RAIO_SEPARACAO_PERSONAGEM - pdist) * 0.7;
                        prox.x += (pdx / pdist) * empurrao;
                        prox.z += (pdz / pdist) * empurrao;
                    }
                }
                prox = resolverColisaoBot(prox.x, prox.z, obstaculos);
                if (navGrid && !navGrid.linhaLivreNoGrid(xAntes, zAntes, prox.x, prox.z)) {
                    const xMov = xAntes + acao.vx * dtBot;
                    const zMov = zAntes + acao.vz * dtBot;
                    if (navGrid.linhaLivreNoGrid(xAntes, zAntes, xMov, zMov)) {
                        prox = { x: xMov, z: zMov };
                    } else {
                        prox = { x: xAntes, z: zAntes };
                    }
                }

                // Uma janela de movimento distingue o avanço real da oscilação contra uma quina.
                const deslocamentoDesejado = Math.hypot(acao.vx, acao.vz) * dtBot;
                if (deslocamentoDesejado > 0.4 * dtBot) {
                    const amostra = bot.amostraTravamento ??= { x: xAntes, z: zAntes, tempo: 0, distancia: 0 };
                    amostra.tempo += dt;
                    amostra.distancia += deslocamentoDesejado;
                    if (amostra.tempo >= 0.75) {
                        const avancou = Math.hypot(prox.x - amostra.x, prox.z - amostra.z);
                        if (avancou < amostra.distancia * 0.27) {
                            bot.cerebro.registrarTravamento(prox.x, prox.z, { ...eu, x: prox.x, z: prox.z }, navGrid);
                        }
                        bot.amostraTravamento = null;
                    }
                } else {
                    bot.amostraTravamento = null;
                }

                // Se o bot Caçador entrar no Portal Vermelho do Juiz, teleporta para a parede oposta e ativa missão de varredura!
                if (
                    bot.papel === 'cacador' &&
                    extras?.portalVermelhoPos &&
                    typeof extras?.onBotEntrarPortalVermelho === 'function'
                ) {
                    const dxPv = prox.x - extras.portalVermelhoPos.x;
                    const dzPv = prox.z - extras.portalVermelhoPos.z;
                    if (dxPv * dxPv + dzPv * dzPv <= 1.75 * 1.75) {
                        const destPortal = extras.onBotEntrarPortalVermelho(bot);
                        if (destPortal) {
                            prox.x = destPortal.x;
                            prox.z = destPortal.z;
                            bot.cerebro.notificarChegadaPortalVermelho?.(destPortal.x, destPortal.z, navGrid);
                        }
                    }
                }

                const y = chao.guide(prox.x, prox.z);
                bot.root.position.set(prox.x, y, prox.z);
                if (bot.sombraDisco) bot.sombraDisco.position.set(prox.x, y + 0.025, prox.z);

                // Coleta REAL de Garrafinha de Água ou Card de Poder no chão!
                if (sistemaPoderesRef && coletaveisAtivos.length > 0) {
                    for (let c = 0; c < coletaveisAtivos.length; c++) {
                        const it = coletaveisAtivos[c];
                        if (!it || it._consumido) continue;
                        if (!bot.cerebro.precisaDeItem(it.tipo)) continue;
                        const dcx = prox.x - it.x;
                        const dcz = prox.z - it.z;
                        if (dcx * dcx + dcz * dcz < 1.55 * 1.55) {
                            const res = sistemaPoderesRef.coletarItemPorBot(it.id);
                            if (res) {
                                it._consumido = true;
                                bot.cerebro.receberColeta(res);
                            }
                        }
                    }
                }

                // Se um bot Fugitivo encostar na Torre do Salve, teletransporta igual ao jogador!
                if (bot.papel === 'fugitivo' && torreSalvePos && opcoes.onBotTocarTorre) {
                    const dxT = prox.x - torreSalvePos.x;
                    const dzT = prox.z - torreSalvePos.z;
                    if (dxT * dxT + dzT * dzT < 2.25) {
                        const dest = opcoes.onBotTocarTorre(bot);
                        if (dest) {
                            bot.root.position.set(dest.x, dest.y, dest.z);
                            if (bot.sombraDisco) bot.sombraDisco.position.set(dest.x, dest.y + 0.025, dest.z);
                        }
                    }
                }

                const diffAng = anguloMaisCurto(bot.heading, acao.headingAlvo);
                bot.heading += diffAng * Math.min(1, dt * 8.5);
                bot.root.rotation.y = bot.heading;

                velocidade = acao.velocidade;
                corrida = acao.correndo ? 1 : 0;
                invisivelAtivo = acao.invisivel;
                raioXAtivo = acao.raioXAtivo;

                // Passos por cadência sincronizada à velocidade real do bot (áudio 3D só dispara se < 4.8m!)
                if (velocidade > 0.65 && typeof extras?.onPassoBot === 'function') {
                    const intervaloPasso = Math.max(0.2, Math.min(0.54, 1.32 / Math.max(1.5, velocidade)));
                    bot.passoAcum = (bot.passoAcum || 0) + dtBot;
                    if (bot.passoAcum >= intervaloPasso) {
                        bot.passoAcum -= intervaloPasso;
                        extras.onPassoBot(bot.root.position, corrida > 0.5, bot.id, bot.papel);
                    }
                } else {
                    bot.passoAcum = 0.14;
                }
            } else {
                // Fallback no modo Playground (sem ruas da Cidade)
                corrida = .5 + .5 * Math.tanh(4 * Math.sin(bot.tempo * .9 + bot.rota.fase));
                velocidade = 2.15 + 1.9 * corrida;
                const tangente = Math.hypot(Math.sin(bot.angulo) * bot.rota.raioX, Math.cos(bot.angulo) * bot.rota.raioZ);
                bot.angulo += dt * velocidade / tangente;
                posicionarElipse(bot);
            }

            // Transição de invisibilidade remota (para o jogador, bot some 100% em 1.5s!)
            const alvoInvis = invisivelAtivo ? 1 : 0;
            if (Math.abs(bot.invisivelProgresso - alvoInvis) > 0.005) {
                const dir = alvoInvis > bot.invisivelProgresso ? 1 : -1;
                bot.invisivelProgresso = Math.max(0, Math.min(1, bot.invisivelProgresso + dir * (dt / 1.5)));
                const alphaVis = Math.max(0, 1 - bot.invisivelProgresso);
                for (let m = 0; m < bot.materiais.length; m++) {
                    bot.materiais[m].alpha = alphaVis;
                }
            }

            if (motorPartidaRef) {
                motorPartidaRef.atualizarEstadoParticipante(bot.id, {
                    x: bot.root.position.x,
                    z: bot.root.position.z,
                    heading: bot.heading,
                    invisivel: bot.invisivelProgresso > 0.72,
                    raioXAtivo,
                });
            }

            const bx = bot.root.position.x;
            const bz = bot.root.position.z;
            const dist = referencia ? Math.hypot(bx - referencia.x, bz - referencia.z) : 0;

            // 1. Frustum + Occlusion Culling REAL + Invisibilidade 100% remota
            //    (Testa a partir do OLHO DA CÂMERA e do corpo da Lia: só oculta se AMBOS estiverem atrás de parede!)
            let atrasDaCamera = false;
            if (camPos && dist > 4.0) {
                const toX = bx - camPos.x;
                const toZ = bz - camPos.z;
                const toLen = Math.hypot(toX, toZ) || 1;
                const dot = (toX * camFwdX + toZ * camFwdZ) / toLen;
                atrasDaCamera = dot < -0.35;
            }
            const ignorarOclusao = Boolean(bolhaSecundaria?.raioXAtivo);
            let ocluido = false;
            if (referencia) {
                if (dist > DISTANCIA_MAXIMA_VISIVEL) {
                    ocluido = true;
                } else if (!ignorarOclusao) {
                    const bloqCorpo = estaOcluido(referencia.x, referencia.z, bx, bz, obstaculos);
                    const bloqCamera = camPos ? estaOcluido(camPos.x, camPos.z, bx, bz, obstaculos) : bloqCorpo;
                    ocluido = bloqCorpo && bloqCamera;
                }
            }
            const completamenteInvisivel = bot.invisivelProgresso >= 0.98;
            const deveMostrar = !atrasDaCamera && !ocluido && !completamenteInvisivel;

            if (bot.visivel !== deveMostrar) {
                bot.visivel = deveMostrar;
                bot.root.setEnabled(deveMostrar);
                if (!deveMostrar && bot.sombraDisco) {
                    bot.sombraDisco.setEnabled(false);
                }
            }

            if (!deveMostrar) continue;

            // Flutuação suave do marcador luminoso acima da cabeça do Caçador
            if (bot.marcadorCacadorPlaca) {
                const onda = Math.sin(bot.tempo * 3.2);
                bot.marcadorCacadorPlaca.position.y = 2.28 + onda * 0.055;
                const esc = 1 + onda * 0.045;
                bot.marcadorCacadorPlaca.scaling.set(esc, esc, 1);
            }

            // 2. Sombra circular suave com FADE gradual na borda da Bolha Secundária (some na invisibilidade ou se desligada nas configurações!)
            if (bot.sombraDisco && bot.sombraMat) {
                const sombraPersonagensAtiva = bolhaSecundaria?.sombrasPersonagens !== false;
                const fatorDistancia = !sombraPersonagensAtiva
                    ? 0
                    : dist <= raioBolha
                      ? 1
                      : dist >= raioFimFade
                        ? 0
                        : 1 - (dist - raioBolha) / fadeBolha;
                const fatorVisibilidade = Math.max(0, 1 - bot.invisivelProgresso * 1.6);
                const alvoAlpha = fatorDistancia * fatorVisibilidade * (ehNoite ? 0.45 : 0.92);
                bot.sombraAlphaAtual += (alvoAlpha - bot.sombraAlphaAtual) * Math.min(1, dt * 6.5);
                const mostrarSombra = bot.sombraAlphaAtual > 0.02;
                if (bot.sombraDisco.isEnabled() !== mostrarSombra) {
                    bot.sombraDisco.setEnabled(mostrarSombra);
                }
                if (mostrarSombra) {
                    bot.sombraMat.alpha = bot.sombraAlphaAtual;
                }
            }

            // 3. Tudo unificado no mesmo raio da Bolha Secundária (30 FPS dentro / 15 FPS fora)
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

            // 4. Escurecimento em becos atualizado a ~10 Hz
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

    function obterResumoIA() {
        return bots.map(b => ({
            id: b.id,
            nome: b.nome,
            papel: b.papel,
            personalidade: b.personalidade,
            modo: b.cerebro?.estado.modo ?? 'elipse',
            estamina: Math.round(b.cerebro?.estado.estamina ?? 100),
            agua: Number((b.cerebro?.estado.aguaGotas ?? 3).toFixed(1)),
            poderAtivo: b.cerebro?.estado.poderAtivo ?? null,
            emocao: b.cerebro?.estado.emocao ?? null,
        }));
    }

    function reposicionarBot(botId, pos) {
        const bot = bots.find(b => b.id === botId);
        if (!bot || !pos) return;
        const y = chao.guide(pos.x, pos.z);
        bot.root.position.set(pos.x, y, pos.z);
        if (bot.sombraDisco) bot.sombraDisco.position.set(pos.x, y + 0.025, pos.z);
        bot.visivel = true;
        bot.root.setEnabled(true);
        bot.cerebro?.resetarInventario?.();
        if (motorPartidaRef) {
            motorPartidaRef.atualizarEstadoParticipante(bot.id, {
                x: pos.x,
                z: pos.z,
                heading: bot.heading,
                invisivel: false,
                raioXAtivo: false,
            });
        }
    }

    return { ativar, desativar, atualizar, obterPosicoes, obterResumoIA, vincularMotorPartida, reposicionarBot };
}
