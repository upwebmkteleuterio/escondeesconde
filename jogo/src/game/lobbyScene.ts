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

function criarBaseChao(B: any, scene: any, nome: string, pronto: boolean) {
    // 1. Sombra suave de contato no piso de concreto para integrar o personagem 3D ao cenário
    const texSombra = new B.DynamicTexture(`texSombra_${nome}`, { width: 128, height: 128 }, scene, false);
    const ctxS = texSombra.getContext();
    ctxS.clearRect(0, 0, 128, 128);
    const gradS = ctxS.createRadialGradient(64, 64, 6, 64, 64, 58);
    gradS.addColorStop(0.0, 'rgba(6, 8, 18, 0.58)');
    gradS.addColorStop(0.55, 'rgba(6, 8, 18, 0.28)');
    gradS.addColorStop(1.0, 'rgba(6, 8, 18, 0.0)');
    ctxS.fillStyle = gradS;
    ctxS.fillRect(0, 0, 128, 128);
    texSombra.hasAlpha = true;
    texSombra.update();

    const matSombra = new B.StandardMaterial(`matSombra_${nome}`, scene);
    matSombra.disableLighting = true;
    matSombra.diffuseTexture = texSombra;
    matSombra.useAlphaFromDiffuseTexture = true;
    matSombra.disableDepthWrite = true;

    const sombra = B.MeshBuilder.CreateGround(`sombra_${nome}`, { width: 0.44, height: 0.36 }, scene);
    sombra.material = matSombra;
    sombra.position.y = 0.008;
    sombra.isPickable = false;

    // 2. Anel luminoso de status (dourado = pronto, ciano = aguardando)
    const tex = new B.DynamicTexture(`texAnel_${nome}`, { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);

    const rgb = pronto ? '255, 198, 72' : '72, 218, 255';
    const rgbNucleo = pronto ? '255, 240, 185' : '195, 246, 255';
    const grad = ctx.createRadialGradient(64, 64, 30, 64, 64, 62);
    grad.addColorStop(0.0, `rgba(${rgb}, 0.0)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.24)`);
    grad.addColorStop(0.76, `rgba(${rgbNucleo}, 0.96)`);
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
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableDepthWrite = true;

    const plano = B.MeshBuilder.CreateGround(`anel_${nome}`, { width: 0.52, height: 0.52 }, scene);
    plano.material = mat;
    plano.position.y = 0.016;
    plano.isPickable = false;
    return { plano, sombra };
}

/**
 * Monta os 4 personagens 3D reais no palco do Lobby (você + 3 bots com cores alternadas)
 * alinhados sobre o piso de pedra do mirante em escala proporcional ao cenário.
 */
export async function montarCenaLobby(
    canvas: HTMLCanvasElement,
    participantes: ParticipanteLobby3D[],
    signal: AbortSignal,
    onContextLost?: () => void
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
    let contextoPerdido = false;
    let timerRecuperacao: number | undefined;

    const agendarRecuperacao = () => {
        if (timerRecuperacao) window.clearTimeout(timerRecuperacao);
        if (!contextoPerdido || document.hidden || signal.aborted) return;
        timerRecuperacao = window.setTimeout(() => {
            if (contextoPerdido && !signal.aborted) {
                onContextLost?.();
            }
        }, 1200);
    };

    const aoPerderContexto = (e: Event) => {
        e.preventDefault();
        contextoPerdido = true;
        agendarRecuperacao();
    };
    const aoRestaurarContexto = () => {
        contextoPerdido = false;
        if (timerRecuperacao) window.clearTimeout(timerRecuperacao);
        engine.resize();
    };
    const aoMudarVisibilidade = () => {
        if (!document.hidden && !signal.aborted) {
            if (contextoPerdido) agendarRecuperacao();
            else engine.resize();
        }
    };

    canvas.addEventListener('webglcontextlost', aoPerderContexto, false);
    canvas.addEventListener('webglcontextrestored', aoRestaurarContexto, false);
    document.addEventListener('visibilitychange', aoMudarVisibilidade);

    const dispose = () => {
        if (timerRecuperacao) window.clearTimeout(timerRecuperacao);
        canvas.removeEventListener('webglcontextlost', aoPerderContexto);
        canvas.removeEventListener('webglcontextrestored', aoRestaurarContexto);
        document.removeEventListener('visibilitychange', aoMudarVisibilidade);
        resize?.disconnect();
        engine.dispose();
    };

    try {
        const scene = new B.Scene(engine);
        scene.clearColor = new B.Color4(0, 0, 0, 0);

        // Câmera mais afastada e ligeiramente elevada: encaixa os 4 bonecos em escala natural
        // bem dentro do piso de concreto do mirante (abaixo do murinho e entre os dois pilares).
        const camera = new B.FreeCamera('CameraLobby', new B.Vector3(0, 1.85, -7.85), scene);
        camera.setTarget(new B.Vector3(0, 1.48, 0));
        camera.fov = 0.50;

        // Iluminação de crepúsculo mais integrada ao horizonte quente + céu noturno
        const ambiente = new B.HemisphericLight('AmbienteLobby', new B.Vector3(0, 1, 0.2), scene);
        ambiente.intensity = 0.78;
        ambiente.diffuse = new B.Color3(0.76, 0.82, 0.96);
        ambiente.groundColor = new B.Color3(0.24, 0.2, 0.24);

        const luzCrepusculo = new B.DirectionalLight('CrepusculoLobby', new B.Vector3(-0.35, -0.45, 0.85), scene);
        luzCrepusculo.intensity = 1.2;
        luzCrepusculo.diffuse = new B.Color3(1.0, 0.8, 0.58);

        const luzFrente = new B.DirectionalLight('FrenteLobby', new B.Vector3(0.25, -0.35, 1.0), scene);
        luzFrente.intensity = 0.52;
        luzFrente.diffuse = new B.Color3(0.72, 0.86, 1.0);

        const dadosAnimacao = await fetch(movimento + 'personagens/lia-ual.json', { signal }).then(r => {
            if (!r.ok) throw new Error('Animação do Lobby indisponível.');
            return r.json();
        });
        if (signal.aborted) {
            dispose();
            return;
        }

        // Formação escalável (1 a 10 jogadores) sobre o piso de concreto do mirante:
        // até 5 jogadores em arco único; 6 a 10 jogadores em duas fileiras intercaladas (frente + trás).
        const totalVisivel = Math.min(participantes.length, 10);
        const calcularPosicoesLobby = (total: number) => {
            const lista: Array<{ x: number; z: number; rotY: number }> = [];
            if (total <= 5) {
                const espacamento = total <= 4 ? 0.78 : 0.66;
                const inicioX = -((total - 1) * espacamento) / 2;
                for (let i = 0; i < total; i++) {
                    const x = inicioX + i * espacamento;
                    const norm = total > 1 ? (i / (total - 1)) * 2 - 1 : 0;
                    const z = -0.18 + (1 - norm * norm) * 0.24;
                    lista.push({ x, z, rotY: -norm * 0.14 });
                }
                return lista;
            }
            const frente = Math.ceil(total / 2);
            const tras = total - frente;
            const espFrente = 0.68;
            const espTras = 0.72;
            const iniF = -((frente - 1) * espFrente) / 2;
            const iniT = -((tras - 1) * espTras) / 2;
            for (let i = 0; i < frente; i++) {
                const x = iniF + i * espFrente;
                const norm = frente > 1 ? (i / (frente - 1)) * 2 - 1 : 0;
                lista.push({ x, z: -0.34 + (1 - norm * norm) * 0.16, rotY: -norm * 0.14 });
            }
            for (let i = 0; i < tras; i++) {
                const x = iniT + i * espTras;
                const norm = tras > 1 ? (i / (tras - 1)) * 2 - 1 : 0;
                lista.push({ x, z: 0.34 + (1 - norm * norm) * 0.14, rotY: -norm * 0.12 });
            }
            return lista;
        };

        const posicoes = calcularPosicoesLobby(totalVisivel);

        const chao = Object.assign(() => 0, { nearSteps: () => false });
        const animadores: Array<(dt: number) => void> = [];
        const aneis: Array<{ plano: any; fase: number }> = [];

        const resultados = await Promise.all(
            participantes.slice(0, totalVisivel).map(() =>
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
            root.scaling.setAll(0.5);

            const clonados = new Map<any, any>();
            for (const mesh of modelo.meshes) {
                if (!mesh.material) continue;
                const orig = mesh.material;
                if (!clonados.has(orig)) {
                    const copia = orig.clone(`${orig.name}_${p.id}`);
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

            const base = criarBaseChao(B, scene, p.id, p.pronto);
            base.plano.position.x = slot.x;
            base.plano.position.z = slot.z;
            base.sombra.position.x = slot.x;
            base.sombra.position.z = slot.z;
            aneis.push({ plano: base.plano, fase: idx * 1.1 });
        });

        resize = new ResizeObserver(() => engine.resize());
        resize.observe(canvas);

        let t = 0;
        engine.runRenderLoop(() => {
            if (document.hidden || contextoPerdido) return;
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
