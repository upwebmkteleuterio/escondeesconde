import { criarBalanco } from './balanco.js';
import { corrida, ajustarCorrida } from './corrida.js';
import { apoiarRolamento } from './rolamento.js';
import { criarClipes } from './clipes.js';
import { criarContatos } from './contatos.js';

export function animacaoHumana(skeleton, root, data, floor, wall) {
    const joints = new Map(skeleton.bones.map(bone => [bone.name, bone.getTransformNode()]));
    const sample = criarClipes(data);
    const balanco = criarBalanco(joints, root);
    const resolve = criarContatos(joints, root, floor, wall);
    const hips = joints.get('Hips');
    const handL = joints.get('HandL') || joints.get('ForearmL');
    const scene = root.getScene?.();
    let folhaMao = null;
    let matFolhaMao = null;
    let corFolhaAtual = '';
    if (scene && handL) {
        folhaMao = BABYLON.MeshBuilder.CreatePolyhedron('folha_mao_contextual', { type: 1, size: 0.048 }, scene);
        folhaMao.parent = handL;
        folhaMao.position.set(0.012, -0.048, 0.028);
        folhaMao.rotation.set(0.45, 0.25, -0.35);
        folhaMao.scaling.set(0, 0, 0);
        folhaMao.isPickable = false;
        folhaMao.isVisible = false;
        matFolhaMao = new BABYLON.StandardMaterial('mat_folha_mao_contextual', scene);
        matFolhaMao.diffuseColor = BABYLON.Color3.FromHexString('#5da246');
        matFolhaMao.specularColor = BABYLON.Color3.Black();
        matFolhaMao.backFaceCulling = false;
        folhaMao.material = matFolhaMao;
    }

    let phase = 0;
    let state = 'idle';
    let elapsed = 0;
    let wasGrounded = true;
    let wasContextual = false;
    let saindoContextual = 0;
    let pulosAnteriores = 0;
    let velQuedaPico = 0;
    let tempoAterrissagem = 10;
    let forcaAterrissagem = 0;
    let strideWarp = 1;
    const Q_IDENTIDADE = BABYLON.Quaternion.Identity();
    const Q_TEMP_OLHAR = new BABYLON.Quaternion();
    const PERNA_WARP = ['ThighL', 'ShinL', 'ThighR', 'ShinR'];
    const TRONCO_OLHAR_TRAS = ['Hips', 'Spine', 'Head', 'ArmL', 'ForearmL', 'ArmR', 'ForearmR'];
    let pesoOlharTrasSuave = 0;
    let clipOlharTrasAtivo = null;
    const previous = root.position.clone();

    function update(dt, speed, grounded, sprint, roll = null, braking = speed < .09, numeroPulos = 0, detalhes = null) {
        if (dt <= 0) return;
        const usarIk = detalhes?.ik !== false;
        const usarBalanco = detalhes?.balanco !== false;
        const distance = Math.hypot(root.position.x-previous.x, root.position.z-previous.z);
        previous.copyFrom(root.position);
        const stairs = usarIk && floor.nearSteps(root.position.x, root.position.z);
        const running = sprint > (state === 'run' ? .22 : .42);
        const marcha = running ? 'run' : 'walk';
        const novoPulo = !grounded && numeroPulos > pulosAnteriores;
        pulosAnteriores = numeroPulos;

        // 1. Landing Squash: registra velocidade de queda no ar e dispara absorcao proporcional ao tocar o chao
        if (!grounded) {
            const vy = detalhes?.velocityY || 0;
            if (vy < 0) velQuedaPico = Math.max(velQuedaPico, -vy);
            tempoAterrissagem = 10;
            forcaAterrissagem = 0;
        } else {
            if (!wasGrounded && roll === null) {
                forcaAterrissagem = Math.min(1, Math.max(0.15, (velQuedaPico - 1.8) / 5.5));
                tempoAterrissagem = 0;
            }
            velQuedaPico = 0;
            if (tempoAterrissagem < 0.45) tempoAterrissagem += dt;
        }
        const pulsoAterrissagem = (grounded && tempoAterrissagem < 0.42 && forcaAterrissagem > 0.01)
            ? forcaAterrissagem * Math.min(1, tempoAterrissagem / 0.055) * Math.exp(-Math.max(0, tempoAterrissagem - 0.055) * 11.5)
            : 0;

        const contextual = detalhes?.contextual;
        const contextualClip = contextual?.clip;
        const loco = detalhes?.locomocao;
        const locoInercia = loco?.inercia;
        const locoOlhar = loco?.olhar;

        let next = marcha;
        if (speed < (state === 'idle' ? .17 : .09)) next = 'idle';
        if (roll !== null) {
            next = 'roll';
        } else if (!grounded) {
            next = novoPulo || wasGrounded || (state === 'takeoff' && elapsed < .17) ? 'takeoff' : 'air';
        } else if (!wasGrounded || (state === 'land' && elapsed < .23)) {
            next = 'land';
        } else if (contextualClip && data.clips[contextualClip]) {
            next = contextualClip;
        }

        const ehContextual = next === contextualClip && Boolean(contextualClip);

        if (wasContextual && !ehContextual && next === 'idle') {
            saindoContextual = 0.65;
        } else if (next !== 'idle') {
            saindoContextual = 0;
        } else if (saindoContextual > 0) {
            saindoContextual = Math.max(0, saindoContextual - dt);
        }
        wasContextual = ehContextual;
        wasGrounded = grounded;
        elapsed = next === state && !novoPulo ? elapsed + dt : 0;
        state = next;
        const clip = data.clips[state];
        let progress = elapsed / clip.seconds % 1;
        if (ehContextual && contextual?.oneShot) {
            progress = Math.min(1, Math.max(0, contextual.progresso ?? (elapsed / clip.seconds)));
        }
        const saindoEmMovimento = state === 'roll' && !braking && speed > .12 && roll > .72;
        let mistura;
        if (saindoEmMovimento || state === 'walk' || state === 'run') {
            const cycleLength = stairs ? 1 : running ? 1.03 + sprint * .93 : 1.21 + sprint * .5;
            const cadence = running && !stairs ? corrida.ritmo / 100 : 1;
            phase = (phase + Math.min(distance, .2) * cadence / cycleLength) % 1;
            if (saindoEmMovimento) {
                const t = (roll - .72) / .28;
                mistura = { nome: marcha, progresso: phase, peso: t*t*(3-2*t) };
            }
            progress = phase;
        }
        if (state === 'roll') {
            progress = roll;
        } else if (state === 'takeoff' || state === 'air' || state === 'land') {
            const duration = { takeoff:.17, air:.47, land:.23 }[state];
            progress = Math.min(1, elapsed/duration);
        }
        const blendRate = ehContextual
            ? (elapsed < .35 ? 9 : 30)
            : (saindoContextual > 0 ? 4.5 : (elapsed < .12 ? 20 : 58));
        const blend = 1 - Math.exp(-dt * blendRate);
        const pose = sample(state, progress, blend, mistura);
        for (const [name, rotation] of pose) {
            joints.get(name).rotationQuaternion = rotation.clone();
        }
        if (state === 'run' && !stairs) ajustarCorrida(joints, Math.min(1,elapsed/.12));

        // 3. Stride Warping: adapta abertura da passada a velocidade real (transicoes walk/run e desaceleracao organicas)
        const emMarcha = (state === 'walk' || state === 'run') && !stairs && grounded;
        const velNominal = state === 'run' ? 4.4 : 1.75;
        const alvoWarp = emMarcha ? Math.max(0.40, Math.min(1.0, speed / velNominal)) : 1.0;
        strideWarp += (alvoWarp - strideWarp) * (1 - Math.exp(-dt * 12));
        if (emMarcha && strideWarp < 0.96) {
            const reducao = (1 - strideWarp) * 0.62;
            for (let i = 0; i < PERNA_WARP.length; i++) {
                const j = joints.get(PERNA_WARP[i]);
                if (j?.rotationQuaternion) {
                    BABYLON.Quaternion.SlerpToRef(j.rotationQuaternion, Q_IDENTIDADE, reducao, j.rotationQuaternion);
                }
            }
        }

        // Lean & Banking procedural estilo Unreal Engine + absorcao de tronco do Landing Squash
        const spineJoint = joints.get('Spine');
        const headJoint = joints.get('Head');
        if (!ehContextual && state !== 'roll' && grounded) {
            const lp = (locoInercia?.leanPitch || 0) + pulsoAterrissagem * 0.16;
            const lr = -(locoInercia?.leanRoll || 0); // Inclina para dentro da curva no espaco glTF
            if (Math.abs(lp) > 0.002 || Math.abs(lr) > 0.002) {
                if (hips) {
                    const qHips = BABYLON.Quaternion.RotationYawPitchRoll(0, lp * 0.45, lr * 0.45);
                    hips.rotationQuaternion = qHips.multiply(hips.rotationQuaternion);
                }
                if (spineJoint) {
                    const qSpine = BABYLON.Quaternion.RotationYawPitchRoll(0, lp * 0.55, lr * 0.55);
                    spineJoint.rotationQuaternion = qSpine.multiply(spineJoint.rotationQuaternion);
                }
            }
            // Estabilizacao sutil da cabeca durante o impacto da aterrissagem
            if (headJoint && pulsoAterrissagem > 0.02) {
                const qEstab = BABYLON.Quaternion.RotationYawPitchRoll(0, -pulsoAterrissagem * 0.08, 0);
                headJoint.rotationQuaternion = qEstab.multiply(headJoint.rotationQuaternion);
            }
        }

        // Giro horizontal natural da cabeca + blend continuo para Looking Behind (zero troca de estado = zero chacoalhada!)
        if (headJoint && locoOlhar && !ehContextual && state === 'idle' && Math.abs(locoOlhar.cabecaYaw) > 0.01) {
            const gltfYaw = -locoOlhar.cabecaYaw;
            const gltfRoll = locoOlhar.cabecaYaw * 0.10;
            const qOlhar = BABYLON.Quaternion.RotationYawPitchRoll(gltfYaw, 0, gltfRoll);
            headJoint.rotationQuaternion = qOlhar.multiply(headJoint.rotationQuaternion);
        }

        const alvoClipTras = (state === 'idle' && !ehContextual && locoOlhar?.olharTrasClip && data.clips[locoOlhar.olharTrasClip])
            ? locoOlhar.olharTrasClip
            : null;
        if (alvoClipTras) clipOlharTrasAtivo = alvoClipTras;
        const alvoPesoTras = alvoClipTras ? Math.min(1, Math.max(0, locoOlhar.olharTrasProgresso)) : 0;
        pesoOlharTrasSuave += (alvoPesoTras - pesoOlharTrasSuave) * (1 - Math.exp(-dt * 8.5));
        if (pesoOlharTrasSuave < 0.004) {
            pesoOlharTrasSuave = 0;
            clipOlharTrasAtivo = null;
        } else if (clipOlharTrasAtivo && state === 'idle' && !ehContextual && data.clips[clipOlharTrasAtivo]) {
            const clipTras = data.clips[clipOlharTrasAtivo];
            const ultimoFrame = clipTras.frames[clipTras.frames.length - 1];
            const s = pesoOlharTrasSuave * pesoOlharTrasSuave * (3 - 2 * pesoOlharTrasSuave);
            for (let i = 0; i < TRONCO_OLHAR_TRAS.length; i++) {
                const nomeOsso = TRONCO_OLHAR_TRAS[i];
                const idxOsso = data.joints.indexOf(nomeOsso);
                const joint = joints.get(nomeOsso);
                if (idxOsso >= 0 && joint?.rotationQuaternion) {
                    BABYLON.Quaternion.FromArrayToRef(ultimoFrame, idxOsso * 4, Q_TEMP_OLHAR);
                    BABYLON.Quaternion.SlerpToRef(joint.rotationQuaternion, Q_TEMP_OLHAR, s, joint.rotationQuaternion);
                }
            }
        }

        const index = progress * (clip.offsets.length - 1);
        const from = Math.floor(index);
        const a = clip.offsets[from], b = clip.offsets[Math.ceil(index)];
        const dropInercia = (locoInercia && !ehContextual && state !== 'roll' && grounded) ? (locoInercia.hipDropY || 0) : 0;
        const dropAterrissagem = (!ehContextual && state !== 'roll' && grounded) ? (-pulsoAterrissagem * 0.068) : 0;
        hips.position.x = BABYLON.Scalar.Lerp(hips.position.x, BABYLON.Scalar.Lerp(a[0],b[0],index-from), blend);
        hips.position.y = BABYLON.Scalar.Lerp(hips.position.y, BABYLON.Scalar.Lerp(a[1],b[1],index-from) + dropInercia + dropAterrissagem, ehContextual ? blend : 1);
        if (state === 'roll') {
            apoiarRolamento(joints, root, floor);
            if (mistura) {
                const offsets = data.clips[mistura.nome].offsets;
                const i = phase * (offsets.length - 1);
                const altura = BABYLON.Scalar.Lerp(offsets[Math.floor(i)][1], offsets[Math.ceil(i)][1], i % 1);
                hips.position.y = BABYLON.Scalar.Lerp(hips.position.y, altura, mistura.peso);
            }
        } else if (usarIk && !ehContextual) {
            resolve(dt, grounded, phase, speed, braking,
                state === 'walk' && !stairs ? Math.min(1,speed/1.2,elapsed*8) : 0);
        }
        if (!ehContextual) {
            const qualidadeBalanco = usarBalanco ? (detalhes?.qualidadeBalanco ?? 'alto') : 'off';
            balanco(dt, speed, grounded, phase, state === 'roll', {
                velocityY: detalhes?.velocityY || 0,
                vento: detalhes?.vento || null,
                qualidade: qualidadeBalanco,
                impulsoCurva: detalhes?.impulsoCurva || 0,
                impulsoFrente: detalhes?.impulsoFrente || 0,
            });
        }

        // Folhinha 3D na mao durante a animacao de pegar folha (some imediatamente se interrompida)
        if (folhaMao) {
            const mostrarFolha = ehContextual && contextual?.folhaVisivel && (contextual?.escalaFolha > 0.01);
            if (mostrarFolha) {
                if (contextual.corFolha && contextual.corFolha !== corFolhaAtual) {
                    corFolhaAtual = contextual.corFolha;
                    matFolhaMao.diffuseColor.copyFrom(BABYLON.Color3.FromHexString(corFolhaAtual));
                }
                const s = contextual.escalaFolha;
                folhaMao.isVisible = true;
                folhaMao.scaling.set(1.15 * s, 0.36 * s, 1.6 * s);
            } else if (folhaMao.isVisible) {
                folhaMao.isVisible = false;
                folhaMao.scaling.set(0, 0, 0);
            }
        }
    }

    update.obterFase = () => phase;
    return update;
}
