import { animacaoHumana } from '../personagens/animacao.js';
import { personalizarLia, coresPadrao } from '../personagens/personalizacao.js';

const patrulhas = [
    { x: -.95, z: 2.6, raioX: .72, raioZ: 2.3, fase: 2.3, cores: { Blusa: '#d56652', Calça: '#272a40' } },
    { x: 0, z: 3.5, raioX: .75, raioZ: 2.6, fase: 1.8, cores: { Blusa: '#588149', Calça: '#eee2cc' } },
    { x: .95, z: 4.1, raioX: .68, raioZ: 2.4, fase: .8, cores: { Blusa: '#edaf50', Calça: '#9a89ba' } },
];

const DISTANCIA_DETALHE = 18;
const DISTANCIA_SOMBRA = 20;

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

export function criarTesteMultiplayer(scene, chao, clipes, coresJogador, sombras, obstaculos = [], escuridao = null) {
    let modelo;
    let carregando;
    const bots = [];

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
                const bot = { instancia, root, rota, materiais: [], angulo: rota.fase, tempo: 0, projetaSombra: true };
                bots.push(bot);

                const malhas = root.getChildMeshes();
                bot.malhas = malhas;
                sombras?.registrar(malhas);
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
            });
        } catch (erro) {
            desativar();
            throw erro;
        }
    }

    function desativar() {
        for (const bot of bots.splice(0)) {
            if (bot.malhas) sombras?.remover(bot.malhas);
            bot.instancia.dispose();
            bot.root.dispose();
            for (const material of bot.materiais) material.dispose();
        }
    }

    function posicionar({ root, rota, angulo }) {
        const x = rota.x + Math.cos(angulo)*rota.raioX;
        const z = rota.z + Math.sin(angulo)*rota.raioZ;
        root.position.set(x, chao.guide(x,z), z);
        root.rotation.y = Math.atan2(-Math.sin(angulo)*rota.raioX, Math.cos(angulo)*rota.raioZ);
    }

    const detalhesBot = { ik: true, balanco: true, qualidadeBalanco: 'alto' };

    function atualizar(dt, referencia = null, ehNoite = false) {
        for (const bot of bots) {
            bot.tempo += dt;
            // Alternate walking and running with no pathfinding or networking.
            const corrida = .5 + .5*Math.tanh(4*Math.sin(bot.tempo*.9+bot.rota.fase));
            const velocidade = 2.15 + 1.9*corrida;
            const tangente = Math.hypot(Math.sin(bot.angulo)*bot.rota.raioX, Math.cos(bot.angulo)*bot.rota.raioZ);
            bot.angulo += dt*velocidade/tangente;
            posicionar(bot);

            let detalhesCompletos = true;
            let deveProjetarSombra = true;
            let qualidadeBalanco = 'alto';
            if (referencia) {
                const dist = Math.hypot(bot.root.position.x - referencia.x, bot.root.position.z - referencia.z);
                const ocluido = estaOcluido(referencia.x, referencia.z, bot.root.position.x, bot.root.position.z, obstaculos);
                detalhesCompletos = dist <= DISTANCIA_DETALHE && !ocluido;
                deveProjetarSombra = dist <= DISTANCIA_SOMBRA;
                qualidadeBalanco = ocluido ? 'off' : (dist <= 12 ? 'alto' : (dist <= 22 ? 'medio' : 'off'));
            }

            if (sombras && bot.malhas && bot.projetaSombra !== deveProjetarSombra) {
                bot.projetaSombra = deveProjetarSombra;
                if (deveProjetarSombra) sombras.registrar(bot.malhas, true);
                else sombras.remover(bot.malhas);
            }

            detalhesBot.ik = detalhesCompletos;
            detalhesBot.balanco = qualidadeBalanco !== 'off';
            detalhesBot.qualidadeBalanco = qualidadeBalanco;
            bot.posar(dt, velocidade, true, corrida, null, false, 0, detalhesBot);
            bot.atualizarEscuridao?.(dt, bot.root.position, ehNoite);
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
