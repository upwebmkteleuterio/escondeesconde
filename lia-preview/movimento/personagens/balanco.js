const { sin, cos, exp, sqrt, atan2, abs, min, max, PI } = Math;
const clamp = (value, limit) => max(-limit, min(limit,value));

// Analytical damped spring. Speed and damping do not depend on frame rate.
function mola(frequencia, amortecimento) {
    let value = 0, velocity = 0;
    const omega = 2*PI*frequencia;
    const decay = omega*amortecimento;
    const frequency = omega*sqrt(1-amortecimento**2);
    return (dt, target) => {
        const error = value-target;
        const amplitude = (velocity+decay*error)/frequency;
        const c = cos(frequency*dt), s = sin(frequency*dt), fade = exp(-decay*dt);
        const offset = error*c + amplitude*s;
        value = target + offset*fade;
        velocity = ((-error*s+amplitude*c)*frequency-decay*offset)*fade;
        return value;
    };
}

// Each character can supply a different set of joints and amplitudes.
const lia = {
    cabelo: [{ name:'HairL', side:1 }, { name:'HairR', side:-1 }],
    barra: [{ name:'HemL', thigh:'ThighL', side:1 }, { name:'HemR', thigh:'ThighR', side:-1 }]
};

export function criarBalanco(joints, root, config = lia) {
    const { Quaternion } = BABYLON;
    function partes(entries, frequency, damping) {
        return entries.flatMap(entry => {
            const joint = joints.get(entry.name);
            if (!joint) return [];
            joint.rotationQuaternion ??= Quaternion.Identity();
            return [{
                ...entry, joint, rest:joint.position.clone(),
                pitch:mola(frequency,damping), tilt:mola(frequency,damping),
                move:mola(frequency,damping), lift:mola(frequency,damping)
            }];
        });
    }
    const cabelo = partes(config.cabelo,3,.62);
    const barra = partes(config.barra,3.7,.74);
    const previous = root.position.clone();
    let speedAnterior = 0, yawAnterior = root.rotation.y, tempo = 0;
    let acel = 0, curva = 0;

    return function atualizar(dt, speed, grounded, phase, rolar) {
        tempo += dt;
        const yaw = root.rotation.y;
        const angle = yaw-yawAnterior;
        const saltoDePosicao = BABYLON.Vector3.DistanceSquared(root.position,previous)>1;
        const alpha = 1-exp(-dt*17);
        acel += ((saltoDePosicao ? 0 : clamp((speed-speedAnterior)/dt,14))-acel)*alpha;
        curva += ((saltoDePosicao ? 0 : clamp(atan2(sin(angle),cos(angle))/dt,7))-curva)*alpha;
        speedAnterior = speed;
        yawAnterior = yaw;
        previous.copyFrom(root.position);

        const intensidade = min(speed/4,1);
        const passada = grounded ? intensidade : 0;
        const respirar = sin(tempo*3.3)*(1-intensidade);
        for (const part of cabelo) {
            const oscillation = sin(phase*4*PI + .65*part.side);
            const pitch = part.pitch(dt, .046*intensidade+.0055*acel+.065*oscillation*passada+.009*respirar);
            const tilt = part.tilt(dt, -.018*curva+.047*sin(phase*2*PI)*passada + .013*respirar*part.side);
            Quaternion.RotationYawPitchRollToRef(0,clamp(pitch,.16),clamp(tilt,.14),part.joint.rotationQuaternion);
        }

        for (const part of barra) {
            const thigh = joints.get(part.thigh)?.rotationQuaternion;
            // Direction of the thigh in pelvis space. Follow the advancing thigh
            // and release gradually as it swings back.
            const advance = thigh && !rolar ? clamp(-2*(thigh.y*thigh.z + thigh.w*thigh.x),1) : 0;
            const forward = advance*.091;
            const upward = abs(advance)*.057;
            // Instant clearance leads the damped motion so a raised knee does
            // not have to wait for the spring to catch up.
            const clearance = .62*forward + .38*part.move(dt,forward);
            const lift = .65*upward + .35*part.lift(dt,upward);
            const oscillation = sin(phase*2*PI+part.side*PI/2);
            const pitch = part.pitch(dt, .045*oscillation*passada + .0035*acel);
            const tilt = part.tilt(dt, -.012*curva+.033*oscillation*passada);
            part.joint.position.z = part.rest.z + clamp(clearance,.093);
            part.joint.position.y = part.rest.y + max(0,min(.059,lift));
            Quaternion.RotationYawPitchRollToRef(0,clamp(pitch,.092),clamp(tilt,.085),part.joint.rotationQuaternion);
        }
    };
}
