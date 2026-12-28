import type { CoresPersonagem, PersonagemInfo } from '@/types';
import {
    personalizarLia,
    obterPersonagem,
    aplicarEstiloAnime,
} from '../../../lia-preview/movimento/personagens/personalizacao.js';

export type AplicarCoresFn = (cores: CoresPersonagem) => void;

const movimento = '/movimento/';
let bibliotecas: Promise<void> | null = null;

function carregarScript(nome: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = movimento + 'vendor/' + nome;
        script.onload = () => resolve();
        script.onerror = () => {
            script.remove();
            reject(new Error('Falha ao carregar o Babylon.js.'));
        };
        document.head.append(script);
    });
}

export async function montarPrevia(
    canvas: HTMLCanvasElement,
    signal: AbortSignal,
    personagemId = 'lia'
): Promise<AplicarCoresFn | undefined> {
    const info = obterPersonagem(personagemId) as PersonagemInfo;
    bibliotecas ??= (async () => {
        if (!window.BABYLON) await carregarScript('babylon.js');
        await carregarScript('babylonjs.loaders.min.js');
    })().catch(error => {
        bibliotecas = null;
        throw error;
    });
    await bibliotecas;
    const modulo = movimento + 'personagens/animacao.js';
    const { animacaoHumana } = await import(/* @vite-ignore */ modulo);
    if (signal.aborted) return;
    const B = window.BABYLON;
    const engine = new B.Engine(canvas, true, { alpha: true });
    let resize: ResizeObserver | undefined;
    const dispose = () => {
        resize?.disconnect();
        engine.dispose();
    };
    try {
        const scene = new B.Scene(engine);
        scene.clearColor = new B.Color4(0, 0, 0, 0);
        const camera = new B.ArcRotateCamera(
            'Órbita',
            Math.PI / 2,
            1.48,
            3.45,
            new B.Vector3(0, 0.82, 0),
            scene
        );
        camera.lowerRadiusLimit = 1.65;
        camera.upperRadiusLimit = 5;
        camera.wheelDeltaPercentage = 0.025;
        camera.panningSensibility = 0;
        camera.fov = 0.58;
        camera.attachControl(canvas, true);
        const ambiente = new B.HemisphericLight('Ambiente', new B.Vector3(0, 1, 0.2), scene);
        ambiente.intensity = info.estilo === 'anime' ? 1.15 : 1;
        const luz = new B.DirectionalLight('Luz', new B.Vector3(-0.6, -0.7, -1), scene);
        luz.intensity = info.estilo === 'anime' ? 1.55 : 1.38;
        const root = new B.TransformNode(info.nome, scene);
        const [lia, dados] = await Promise.all([
            B.SceneLoader.ImportMeshAsync('', movimento + 'personagens/', info.arquivo, scene),
            fetch(movimento + 'personagens/lia-ual.json', { signal }).then(response => {
                if (!response.ok) throw new Error('Animação de repouso indisponível.');
                return response.json();
            }),
        ]);
        if (signal.aborted) {
            dispose();
            return;
        }
        lia.meshes[0].parent = root;
        if (info.estilo === 'anime') aplicarEstiloAnime(lia.meshes);
        const chao = Object.assign(() => 0, { nearSteps: () => false });
        const repouso = animacaoHumana(lia.skeletons[0], root, dados, chao);
        resize = new ResizeObserver(() => engine.resize());
        resize.observe(canvas);
        let alphaAnterior = camera.alpha;
        let betaAnterior = camera.beta;
        const detalhesPrevia = { impulsoCurva: 0, impulsoFrente: 0 };
        engine.runRenderLoop(() => {
            const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
            if (dt > 0.0001) {
                const dAlpha = camera.alpha - alphaAnterior;
                const dBeta = camera.beta - betaAnterior;
                alphaAnterior = camera.alpha;
                betaAnterior = camera.beta;
                // Ao girar ou inclinar a personagem no visualizador, o cabelo e a franja respondem suavemente
                detalhesPrevia.impulsoCurva = Math.max(-7, Math.min(7, (dAlpha / dt) * 1.45));
                detalhesPrevia.impulsoFrente = Math.max(-10, Math.min(10, (dBeta / dt) * 2.4));
            }
            repouso(dt, 0, true, 0, null, true, 0, detalhesPrevia);
            scene.render();
        });
        signal.addEventListener('abort', dispose, { once: true });
        return personalizarLia(lia.meshes) as AplicarCoresFn;
    } catch (error) {
        dispose();
        throw error;
    }
}
