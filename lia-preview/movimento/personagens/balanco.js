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

const clampRange = (value, lo, hi) => max(lo, min(hi, value));

// Each character can supply a different set of joints and amplitudes.
// Multi-bone layered hair chains (base -> tip) with slight frequency & phase
// variation so overlapping locks visibly glide over each other without extra draw calls.
const lia = {
    cabelo: [
        { name:'HairL',     tip:'HairL_Tip',     side: 1,  zona:'lado',   freq:3.05, damp:.54, tipFreq:2.35, tipDamp:.46, fase: 0.55, amp:1.00 },
        { name:'HairR',     tip:'HairR_Tip',     side:-1,  zona:'lado',   freq:3.22, damp:.56, tipFreq:2.48, tipDamp:.48, fase:-0.65, amp:1.00 },
        { name:'HairBackL', tip:'HairBackL_Tip', side: 0.7, zona:'costas', freq:3.12, damp:.52, tipFreq:2.30, tipDamp:.44, fase: 1.15, amp:1.18 },
        { name:'HairBackC', tip:'HairBackC_Tip', side: 0,  zona:'costas', freq:2.82, damp:.49, tipFreq:2.12, tipDamp:.42, fase: 0.00, amp:1.28 },
        { name:'HairBackR', tip:'HairBackR_Tip', side:-0.7, zona:'costas', freq:3.28, damp:.53, tipFreq:2.42, tipDamp:.45, fase:-1.25, amp:1.18 },
    ],
    barra: [{ name:'HemL', thigh:'ThighL', side:1 }, { name:'HemR', thigh:'ThighR', side:-1 }]
};

export function criarBalanco(joints, root, config = lia) {
    const { Quaternion } = BABYLON;
    function partesCabelo(entries) {
        return entries.flatMap(entry => {
            const joint = joints.get(entry.name);
            if (!joint) return [];
            joint.rotationQuaternion ??= Quaternion.Identity();
            const tipJoint = entry.tip ? joints.get(entry.tip) : null;
            if (tipJoint) tipJoint.rotationQuaternion ??= Quaternion.Identity();
            const f = entry.freq ?? 3.0;
            const d = entry.damp ?? 0.56;
            const tf = entry.tipFreq ?? (f * 0.76);
            const td = entry.tipDamp ?? Math.max(0.38, d - 0.08);
            return [{
                ...entry,
                joint,
                tipJoint,
                pitch: mola(f, d),
                tilt: mola(f, d),
                tipPitch: tipJoint ? mola(tf, td) : null,
                tipTilt: tipJoint ? mola(tf, td) : null,
            }];
        });
    }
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
    const cabelo = partesCabelo(config.cabelo);
    const barra = partes(config.barra,3.7,.74);
    const previous = root.position.clone();
    let speedAnterior = 0, yawAnterior = root.rotation.y, tempo = 0;
    let acel = 0, curva = 0;

    return function atualizar(dt, speed, grounded, phase, rolar, extras = null) {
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
        const vy = extras?.velocityY || 0;
        // Queda levanta as mechas suavemente para tras/fora; subida puxa levemente para baixo
        const arLift = !grounded ? clampRange(-vy * 0.032, -0.05, 0.22) : 0;

        // Projeta o vento do mundo no espaco local da personagem (frente=+Z local, esquerda=+X local)
        let ventoFrente = 0, ventoLado = 0, ventoForca = 0;
        const vento = extras?.vento;
        if (vento && vento.habilitado && vento.intensidadeEfetiva > 0.01) {
            ventoForca = vento.intensidadeEfetiva;
            const wx = (vento.dirX || 0) * ventoForca;
            const wz = (vento.dirZ || 0) * ventoForca;
            const cy = cos(yaw), sy = sin(yaw);
            // Forward do personagem no mundo = (sin(yaw), cos(yaw)), Left = (cos(yaw), -sin(yaw))
            ventoFrente = wx * sy + wz * cy;
            ventoLado = wx * cy - wz * sy;
        }

        for (const part of cabelo) {
            const amp = part.amp ?? 1;
            const fase = part.fase ?? (0.65 * part.side);
            const ehCostas = part.zona === 'costas';

            const oscillation = sin(phase * 4 * PI + fase);
            const flutterVento = ventoForca > 0.02
                ? sin(tempo * (5.2 + part.freq * 0.9) + fase * 1.7) * ventoForca * 0.055
                : 0;

            // Vento vindo de frente (-ventoFrente) empurra cabelo para tras (+pitch);
            // rajadas sempre abrem levemente as mechas de costas para dar volume vivo
            const ventoPitch = (-ventoFrente * 0.14 + ventoForca * (ehCostas ? 0.07 : 0.03) + flutterVento) * amp;
            const ventoTilt = (ventoLado * 0.13 + flutterVento * 0.65 * (part.side || 1)) * amp;

            const targetPitch = (
                (ehCostas ? 0.115 : 0.068) * intensidade
                + 0.0095 * acel
                + (ehCostas ? 0.095 : 0.072) * oscillation * passada
                + 0.012 * respirar
                + arLift * (ehCostas ? 1.15 : 0.85)
                + ventoPitch
            ) * amp;

            const fanOut = (ehCostas ? (0.045 * intensidade + 0.05 * arLift) * part.side : 0);
            const targetTilt = (
                -0.026 * curva
                + 0.058 * sin(phase * 2 * PI + fase * 0.5) * passada
                + 0.015 * respirar * (part.side || 1)
                + fanOut
                + ventoTilt
            ) * amp;

            const rawPitch = part.pitch(dt, targetPitch);
            const rawTilt = part.tilt(dt, targetTilt);

            // Clearance contra o corpo: costas nunca entram no pescoco/blusa; laterais nunca entram nas bochechas
            const pBase = ehCostas
                ? clampRange(rawPitch, -0.035, 0.34)
                : clampRange(rawPitch, -0.10, 0.24);
            const tBase = ehCostas
                ? clampRange(rawTilt, -0.22, 0.22)
                : (part.side > 0 ? clampRange(rawTilt, -0.065, 0.26) : clampRange(rawTilt, -0.26, 0.065));

            Quaternion.RotationYawPitchRollToRef(0, pBase, tBase, part.joint.rotationQuaternion);

            // Segundo osso (Tip): Follow-Through atrasado que cria a curva em S e separa as camadas!
            if (part.tipJoint && part.tipPitch && part.tipTilt) {
                const tipOsc = sin(phase * 4 * PI + fase - 0.85);
                const tipPitchTarget = pBase * 0.62 + (0.065 * tipOsc * passada + arLift * 0.45 + ventoPitch * 0.65);
                const tipTiltTarget = tBase * 0.55 + (0.042 * sin(phase * 2 * PI + fase - 0.7) * passada + ventoTilt * 0.65);
                const rawTipP = part.tipPitch(dt, tipPitchTarget);
                const rawTipT = part.tipTilt(dt, tipTiltTarget);
                const pTip = ehCostas
                    ? clampRange(rawTipP, -0.06, 0.32)
                    : clampRange(rawTipP, -0.10, 0.24);
                const tTip = ehCostas
                    ? clampRange(rawTipT, -0.22, 0.22)
                    : (part.side > 0 ? clampRange(rawTipT, -0.08, 0.24) : clampRange(rawTipT, -0.24, 0.08));
                Quaternion.RotationYawPitchRollToRef(0, pTip, tTip, part.tipJoint.rotationQuaternion);
            }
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
