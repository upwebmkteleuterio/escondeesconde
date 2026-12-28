import type { CoresPersonagem } from '@/types';
import { personalizarLia } from '../../../lia-preview/movimento/personagens/personalizacao.js';

export interface ParticipanteLobby3D {
    id: string;
    nome: string;
    pronto: boolean;
    cores: CoresPersonagem;
}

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

function criarAnelChao(B: any, scene: any, nome: string, pronto: boolean) {
    const tex = new B.DynamicTexture(`texAnel_${nome}`, { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);

    // Pinta diretamente na cor do status (dourado quente ou ciano vivo) para não estourar em branco
    const rgb = pronto ? '255, 198, 72' : '72, 218, 255';
    const rgbNucleo = pronto ? '255, 240, 185' : '195, 246, 255';
    const grad = ctx.createRadialGradient(64, 64, 30, 64, 64, 62);
    grad.addColorStop(0.0, `rgba(${rgb}, 0.0)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.24)`);
    grad.addColorStop(0.76, `rgba(${rgbNucleo}, 0.98)`);
    grad.addColorStop(0.86, `rgba(${rgb}, 0.72)`);
    grad.addColorStop(1.0, `rgba(${rgb}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    tex.hasAlpha = true;
    tex.update();

    const mat = new B.StandardMaterial(`matAnel_${nome}`, scene);
    mat.disableLighting = true;
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.opacityTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableDepthWrite = true;

    const plano = B.MeshBuilder.CreateGround(`anel_${nome}`, { width: 1.12, height: 1.12 }, scene);
    plano.material = mat;
    plano.position.y = 0.018;
    plano.isPickable = false;
    return { plano, mat };
}

/**
 * Monta os 4 personagens 3D reais no palco do Lobby (você + 3 bots com cores alternadas)
 * sobre fundo transparente para compor diretamente sobre o mirante ao crepúsculo.
 */
export async function montarCenaLobby(
    canvas: HTMLCanvasElement,
    participantes: ParticipanteLobby3D[],
    signal: AbortSignal
): Promise<void> {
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
    const engine = new B.Engine(canvas, true, { alpha: true, antialias: true });
    let resize: ResizeObserver | undefined;
    const dispose = () => {
        resize?.disconnect();
        engine.dispose();
    };

    try {
        const scene = new B.Scene(engine);
        scene.clearColor = new B.Color4(0, 0, 0, 0);

        const camera = new B.FreeCamera('CameraLobby', new B.Vector3(0, 1.38, -5.9), scene);
        camera.setTarget(new B.Vector3(0, 1.02, 0));
        camera.fov = 0.54;

        const ambiente = new B.HemisphericLight('AmbienteLobby', new B.Vector3(0, 1, 0.2), scene);
        ambiente.intensity = 0.95;
        ambiente.diffuse = new B.Color3(0.88, 0.92, 1.0);
        ambiente.groundColor = new B.Color3(0.28, 0.22, 0.26);

        const luzCrepusculo = new B.DirectionalLight('CrepusculoLobby', new B.Vector3(-0.4, -0.5, 0.8), scene);
        luzCrepusculo.intensity = 1.35;
        luzCrepusculo.diffuse = new B.Color3(1.0, 0.86, 0.68);

        const luzFrente = new B.DirectionalLight('FrenteLobby', new B.Vector3(0.3, -0.4, 1.0), scene);
        luzFrente.intensity = 0.65;
        luzFrente.diffuse = new B.Color3(0.78, 0.9, 1.0);

        const dadosAnimacao = await fetch(movimento + 'personagens/lia-ual.json', { signal }).then(r => {
            if (!r.ok) throw new Error('Animação do Lobby indisponível.');
            return r.json();
        });
        if (signal.aborted) {
            dispose();
            return;
        }

        const posicoes = [
            { x: -1.62, z: -0.1, rotY: 0.14 },
            { x: -0.54, z: 0.24, rotY: 0.05 },
            { x: 0.54, z: 0.24, rotY: -0.05 },
            { x: 1.62, z: -0.1, rotY: -0.14 },
        ];

        const chao = Object.assign(() => 0, { nearSteps: () => false });
        const animadores: Array<(dt: number) => void> = [];
        const aneis: Array<{ plano: any; fase: number }> = [];

        const resultados = await Promise.all(
            participantes.slice(0, 4).map(() =>
                B.SceneLoader.ImportMeshAsync('', movimento + 'personagens/', 'Lia.glb', scene)
            )
        );
        if (signal.aborted) {
            dispose();
            return;
        }

        resultados.forEach((modelo, idx) => {
            const p = participantes[idx];
            const slot = posicoes[idx] ?? posicoes[0];
            const root = new B.TransformNode(`lobby_${p.id}`, scene);
            root.position.set(slot.x, 0, slot.z);
            root.rotation.y = Math.PI + slot.rotY;

            // Garante materiais independentes por personagem antes de aplicar cores
            const clonados = new Map<any, any>();
            for (const mesh of modelo.meshes) {
                if (!mesh.material) continue;
                const orig = mesh.material;
                if (!clonados.has(orig)) {
                    const copia = orig.clone(`${orig.name}_${p.id}`);
                    // Mantém o nome original esperado por personalizarLia ('Blusa', 'Calça')
                    copia.name = orig.name;
                    clonados.set(orig, copia);
                }
                mesh.material = clonados.get(orig);
            }

            modelo.meshes[0].parent = root;
            const aplicarCores = personalizarLia(modelo.meshes);
            aplicarCores(p.cores);

            const pose = animacaoHumana(modelo.skeletons[0], root, dadosAnimacao, chao);
            pose(0.45 * idx, 0, true, 0, null, true, 0, { qualidade: 'medio' });
            animadores.push(dt => pose(dt, 0, true, 0, null, true, 0, { qualidade: 'medio' }));

            const anel = criarAnelChao(B, scene, p.id, p.pronto);
            anel.plano.position.x = slot.x;
            anel.plano.position.z = slot.z;
            aneis.push({ plano: anel.plano, fase: idx * 1.1 });
        });

        resize = new ResizeObserver(() => engine.resize());
        resize.observe(canvas);

        let t = 0;
        engine.runRenderLoop(() => {
            const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
            t += dt;
            for (const animar of animadores) animar(dt);
            for (const item of aneis) {
                const s = 0.96 + 0.05 * Math.sin(t * 2.6 + item.fase);
                item.plano.scaling.set(s, 1, s);
            }
            scene.render();
        });

        signal.addEventListener('abort', dispose, { once: true });
    } catch (error) {
        dispose();
        throw error;
    }
}
