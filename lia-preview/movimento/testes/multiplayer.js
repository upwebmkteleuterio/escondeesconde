import { animacaoHumana } from '../personagens/animacao.js';
import { personalizarLia, coresPadrao } from '../personagens/personalizacao.js';

const patrulhas = [
    { x: -.95, z: 2.6, raioX: .72, raioZ: 2.3, fase: 2.3, cores: { Blusa: '#d56652', Calça: '#272a40' } },
    { x: 0, z: 3.5, raioX: .75, raioZ: 2.6, fase: 1.8, cores: { Blusa: '#588149', Calça: '#eee2cc' } },
    { x: .95, z: 4.1, raioX: .68, raioZ: 2.4, fase: .8, cores: { Blusa: '#edaf50', Calça: '#9a89ba' } },
];

export function criarTesteMultiplayer(scene, chao, clipes, coresJogador, sombras) {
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
                const bot = { instancia, root, rota, materiais: [], angulo: rota.fase, tempo: 0 };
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

    function atualizar(dt) {
        for (const bot of bots) {
            bot.tempo += dt;
            // Alternate walking and running with no pathfinding or networking.
            const corrida = .5 + .5*Math.tanh(4*Math.sin(bot.tempo*.9+bot.rota.fase));
            const velocidade = 2.15 + 1.9*corrida;
            const tangente = Math.hypot(Math.sin(bot.angulo)*bot.rota.raioX, Math.cos(bot.angulo)*bot.rota.raioZ);
            bot.angulo += dt*velocidade/tangente;
            posicionar(bot);
            bot.posar(dt, velocidade, true, corrida);
        }
    }

    return { ativar, desativar, atualizar };
}
