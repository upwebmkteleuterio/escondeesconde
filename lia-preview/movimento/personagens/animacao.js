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
    let phase = 0;
    let state = 'idle';
    let elapsed = 0;
    let wasGrounded = true;
    const previous = root.position.clone();

    return function update(dt, speed, grounded, sprint, roll = null, braking = speed < .09) {
        if (dt <= 0) return;
        const distance = Math.hypot(root.position.x-previous.x, root.position.z-previous.z);
        previous.copyFrom(root.position);
        const stairs = floor.nearSteps(root.position.x, root.position.z);
        const running = sprint > (state === 'run' ? .22 : .42);
        let next = running ? 'run' : 'walk';
        if (speed < (state === 'idle' ? .17 : .09)) next = 'idle';
        if (roll !== null) {
            next = 'roll';
        } else if (!grounded) {
            next = wasGrounded || (state === 'takeoff' && elapsed < .17) ? 'takeoff' : 'air';
        } else if (!wasGrounded || (state === 'land' && elapsed < .23)) {
            next = 'land';
        }
        wasGrounded = grounded;
        elapsed = next === state ? elapsed + dt : 0;
        state = next;
        const clip = data.clips[state];
        let progress = elapsed / clip.seconds % 1;
        if (state === 'roll') {
            progress = roll;
        } else if (state === 'walk' || state === 'run') {
            const cycleLength = stairs ? 1 : running ? 1.03 + sprint * .93 : 1.21 + sprint * .5;
            const cadence = state === 'run' && !stairs ? corrida.ritmo / 100 : 1;
            phase = (phase + Math.min(distance, .2) * cadence / cycleLength) % 1;
            progress = phase;
        } else if (state !== 'idle') {
            const duration = { takeoff:.17, air:.47, land:.23 }[state];
            progress = Math.min(1, elapsed/duration);
        }
        const blend = 1 - Math.exp(-dt * (elapsed < .12 ? 20 : 58));
        const pose = sample(state, progress, blend);
        for (const [name, rotation] of pose) {
            joints.get(name).rotationQuaternion = rotation.clone();
        }
        if (state === 'run' && !stairs) ajustarCorrida(joints, Math.min(1,elapsed/.12));
        const index = progress * (clip.offsets.length - 1);
        const from = Math.floor(index);
        const a = clip.offsets[from], b = clip.offsets[Math.ceil(index)];
        hips.position.x = BABYLON.Scalar.Lerp(hips.position.x, BABYLON.Scalar.Lerp(a[0],b[0],index-from), blend);
        hips.position.y = BABYLON.Scalar.Lerp(a[1],b[1],index-from);
        if (state === 'roll') apoiarRolamento(joints, root, floor);
        else resolve(dt, grounded, phase, speed, braking,
            state === 'walk' && !stairs ? Math.min(1,speed/1.2,elapsed*8) : 0);
        balanco(dt,speed,grounded,phase,state === 'roll');
    };
}
