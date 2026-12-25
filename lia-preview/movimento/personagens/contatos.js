import { criarDesnivel } from './desnivel.js';
import { apoio, passo, tornozelo } from './passos.js';
const { Vector3: V, Quaternion: Q, Scalar, Axis } = BABYLON;
const { sin, cos, abs, hypot, acos, atan2, PI } = Math;
const clamp = Scalar.Clamp;
const turn = (v, q) => v.rotateByQuaternionToRef(q, new V());
const down = new V(0, -.27, 0);

// The imported glTF reflects X in Babylon's left-handed scene.
export function toWorld(root, p) {
    const c = cos(root.rotation.y), s = sin(root.rotation.y);
    return new V(root.position.x - c*p.x + s*p.z, root.position.y + p.y, root.position.z + s*p.x + c*p.z);
}

function fromWorld(root, p) {
    const c = cos(root.rotation.y), s = sin(root.rotation.y);
    const x = p.x - root.position.x, z = p.z - root.position.z;
    return new V(-c*x + s*z, p.y - root.position.y, s*x + c*z);
}

function spring(state, target, dt) {
    // Exact critically damped response with a rate limit at contact.
    const rate = target > state.weight ? 33 : 20;
    const error = state.weight - target;
    const slope = state.velocity + rate * error;
    const decay = Math.exp(-rate * dt);
    state.velocity = clamp((state.velocity - rate * slope * dt) * decay, -8, 10);
    state.weight = clamp(target + (error + slope * dt) * decay, 0, 1);
    return state.weight;
}

function legPose(hip, target, pelvis, side, joints, weight, angle) {
    const delta = target.subtract(hip);
    const bend = acos(clamp(delta.length() / .54, .36, 1));
    const roll = clamp(atan2(delta.x, -delta.y), -.68, .68);
    const pitch = clamp(-atan2(delta.z, hypot(delta.y, delta.x)) - bend, -2.05, .75);
    const thigh = Q.RotationAxis(Axis.Z, roll).multiply(Q.RotationAxis(Axis.X, pitch));
    const knee = Q.RotationAxis(Axis.X, 2 * bend);
    const ankle = thigh.multiply(knee).conjugate().multiply(Q.RotationAxis(Axis.X, angle)).toEulerAngles();
    const foot = Q.RotationYawPitchRoll(ankle.y, clamp(ankle.x, -1.2, .85), clamp(ankle.z, -.45, .45));
    for (const [name, q] of [['Thigh', pelvis.conjugate().multiply(thigh)], ['Shin', knee], ['Foot', foot]]) {
        const bone = joints.get(name + side);
        bone.rotationQuaternion = Q.Slerp(bone.rotationQuaternion, q, weight);
    }
}

function armContact(root, joints, wall, chest, origin, side, state, dt) {
    const sign = side === 'L' ? 1 : -1;
    const upper = joints.get('Arm' + side);
    const lower = joints.get('Forearm' + side);
    const shoulder = origin.add(turn(upper.position, chest));
    const arm = chest.multiply(upper.rotationQuaternion);
    const elbow = shoulder.add(turn(lower.position, arm));
    const wrist = elbow.add(turn(joints.get('Hand' + side).position, arm.multiply(lower.rotationQuaternion)));
    const halfX = wall.w / 2, halfZ = wall.d / 2;
    const dx = root.position.x - wall.x, dz = root.position.z - wall.z;
    const nx = dx - clamp(dx, -halfX, halfX), nz = dz - clamp(dz, -halfZ, halfZ);
    const distance = hypot(nx, nz);
    const normal = fromWorld(root, root.position.add(new V(nx, 0, nz))).normalize();
    const clearance = p => {
        const world = toWorld(root, p);
        return hypot(Math.max(0, abs(world.x-wall.x)-halfX), Math.max(0, abs(world.z-wall.z)-halfZ),
            Math.max(0, world.y-wall.height));
    };
    const contact = Math.min(clearance(shoulder)-.095, clearance(elbow)-.11, clearance(wrist)-.065);
    if (contact < .024) state.touching = true;
    if (distance > .42 || normal.x * sign > .5 || shoulder.y + root.position.y > wall.height + .2) state.touching = false;
    const weight = spring(state, state.touching ? 1 : 0, dt);
    if (weight < .001) return;

    // Fold the elbow while the sleeve trails along the surface. Limit shoulder extension
    // and elbow flexion independently, keeping the imported segment lengths.
    const front = clamp(-normal.z, 0, 1);
    const extension = clamp(.86 - 1.03 * front, -.35, .86);
    const flexion = clamp(.61 + front * .58, .12, 2.2);
    const shoulderGoal = Q.RotationYawPitchRoll(0, extension, -sign * .33);
    const elbowGoal = Q.RotationYawPitchRoll(0, -flexion, sign * .12);
    upper.rotationQuaternion = Q.Slerp(upper.rotationQuaternion, chest.conjugate().multiply(shoulderGoal), weight);
    lower.rotationQuaternion = Q.Slerp(lower.rotationQuaternion, elbowGoal, weight);

    // Enforce the wall plane even during the spring's first frames.
    let parent = chest, start = shoulder;
    for (const [bone, end, padding] of [[upper, lower, .1], [lower, joints.get('Hand'+side), .065]]) {
        const rotation = parent.multiply(bone.rotationQuaternion);
        const segment = turn(end.position, rotation);
        const length = segment.length();
        const minimum = clamp(padding - distance - V.Dot(start, normal), -length, length*.96);
        const component = V.Dot(segment, normal);
        if (component < minimum) {
            const tangent = segment.subtract(normal.scale(component)).normalize();
            const corrected = tangent.scale(Math.sqrt(length*length - minimum*minimum)).add(normal.scale(minimum));
            const adjust = Q.FromUnitVectorsToRef(segment.normalizeToNew(), corrected.normalizeToNew(), Q.Identity());
            bone.rotationQuaternion = parent.conjugate().multiply(adjust).multiply(rotation);
            segment.copyFrom(corrected);
        }
        parent = parent.multiply(bone.rotationQuaternion);
        start = start.add(segment);
    }
}

function paredeMaisProxima(root, paredes) {
    if (!paredes) return null;
    if (!Array.isArray(paredes)) return paredes;
    let melhor = null;
    let menorDist = 0.85;
    for (let i = 0; i < paredes.length; i++) {
        const w = paredes[i];
        if (!w || w.height < 1.45) continue;
        const dx = Math.max(0, Math.abs(root.position.x - w.x) - w.w * 0.5);
        const dz = Math.max(0, Math.abs(root.position.z - w.z) - w.d * 0.5);
        const d = hypot(dx, dz);
        if (d < menorDist) {
            menorDist = d;
            melhor = w;
        }
    }
    return melhor;
}

export function criarContatos(joints, root, floor, wall) {
    const legs = ['L', 'R'].map(side => ({side, weight:0, velocity:0, arm:{weight:0, velocity:0}}));
    const hips = joints.get('Hips');
    const captura = criarDesnivel(root,floor,joints);
    let supportY;
    let previousGuide;
    const rotation = name => joints.get(name).rotationQuaternion;
    return function resolve(dt, grounded, phase, speed, braking, walk) {
        const stairZone = floor.nearSteps(root.position.x,root.position.z);
        const blend = captura(dt,phase,stairZone && grounded,speed);
        const pelvis = rotation('Hips');
        let lowest = Infinity;
        for (const leg of legs) {
            const {side} = leg;
            leg.offset = turn(joints.get('Thigh'+side).position, pelvis);
            let thigh = pelvis.multiply(rotation('Thigh'+side));
            if (walk) {
                const shin = thigh.multiply(rotation('Shin'+side));
                const z = turn(down,thigh).z + turn(down,shin).z;
                const stretch = Q.RotationAxis(Axis.X, -.34*z*walk);
                thigh = stretch.multiply(thigh);
                joints.get('Thigh'+side).rotationQuaternion = pelvis.conjugate().multiply(thigh);
                joints.get('Foot'+side).rotationQuaternion = shin.conjugate().multiply(stretch.conjugate()).multiply(shin).multiply(rotation('Foot'+side));
            }
            const shin = thigh.multiply(rotation('Shin'+side));
            const foot = shin.multiply(rotation('Foot'+side));
            const ankle = leg.offset.add(turn(down, thigh)).add(turn(down, shin));
            // Toe and heel support points of Lia's rigid shoe.
            const sole = Math.min(turn(new V(0,-.138,.143),foot).y, turn(new V(0,-.138,-.06),foot).y);
            lowest = Math.min(lowest, ankle.y + sole);
        }
        // During flight in a sprint keep the vertical excursion in the source clip.
        // In stance only raise the hip enough to keep the lowest shoe above the floor.
        if (grounded) hips.position.y = Math.max(-lowest, hips.position.y - .035);
        const stopping = stairZone && grounded && braking;
        let supportLeg, freeLeg;
        for (const leg of legs) {
            const { side } = leg;
            spring(leg, grounded && stairZone ? 1 : 0, dt);
            if (!stairZone || !grounded || (leg.lock && V.DistanceSquared(root.position,leg.lock)>.155)) {
                leg.lock = null;
                leg.settle = 0;
            }
            if (leg.weight < .001 || !grounded) continue;
            const t = (phase + (side === 'L' ? 0 : .5)) % 1;
            const offset = joints.get('Thigh'+side).position.x;
            const point = (z,x=0) => toWorld(root,new V(offset+x,0,z));
            let {goal,pitch} = passo(leg,t,point,floor,blend);
            if (stopping && (!leg.lock || !leg.braking)) {
                const front = t < .25 || t >= .75;
                const center = Math.min(.065,speed*.037);
                const ahead = apoio(point,floor,center+.145);
                const behind = apoio(point,floor,center-.145);
                const chosen = ahead.y !== behind.y ? (front ? ahead : behind) : apoio(point,floor,center+(front ? .045 : -.045));
                leg.lock = chosen;
            }
            leg.braking = stopping;
            leg.settle = Scalar.Lerp(leg.settle || 0,stopping ? 1 : 0,1-Math.exp(-dt*22));
            if (!stopping && leg.settle < .001) leg.lock = null;
            if (leg.lock) {
                goal = V.Lerp(goal,leg.lock,leg.settle);
                pitch *= 1-leg.settle;
            }
            leg.angle = pitch;
            leg.target = fromWorld(root,tornozelo(goal,pitch,root));
            if (t < .5) supportLeg = leg;
            else freeLeg = leg;
        }
        if (supportLeg && freeLeg) {
            const stride = 1-legs[0].settle;
            const weight = supportLeg.weight;
            const guide = floor.guide(root.position.x, root.position.z);
            const surface = floor(root.position.x, root.position.z);
            const descending = previousGuide !== undefined && guide < previousGuide - .00001;
            previousGuide = guide;
            // Transfer the load after contact on ascent. Lower on the supporting
            // leg before the other sole lands on the next tread on descent.
            const t = clamp((supportLeg.phase * 2 - .05) / .82, 0, 1);
            const transfer = blend ? blend("weight",t*t*(3-2*t)) : t*t*(3-2*t);
            const from = Math.min(freeLeg.start, supportLeg.start);
            const to = Math.min(freeLeg.end, supportLeg.start);
            const support = Scalar.Lerp(from, to, transfer);
            let rest = surface + .674;
            if (stopping) {
                for (const leg of legs) {
                    const p = fromWorld(root,leg.lock);
                    const d = hypot(p.x-hips.position.x-leg.offset.x,p.z-leg.offset.z);
                    rest = Math.min(rest, leg.lock.y + .14 - leg.offset.y + Math.sqrt(Math.max(0,.538**2-d*d)));
                }
            }
            const target = Scalar.Lerp(rest, support + .668, stride);
            if (supportY === undefined) supportY = root.position.y + hips.position.y;
            // Keep vertical tracking responsive as the time per tread shrinks.
            const follow = Math.max(1,speed/1.65);
            const next = Scalar.Lerp(supportY, target, 1 - Math.exp(-dt * 25 * follow));
            const change = clamp(next-supportY, -.65*dt*follow, descending && stride>.95 ? 0 : .72*dt*follow);
            supportY += change;
            hips.position.y = Scalar.Lerp(hips.position.y, supportY-root.position.y, weight);
            hips.position.x += (supportLeg.side === 'L' ? 1 : -1) * .018 * sin(2*PI*supportLeg.phase) * weight * stride;
            let lift = 0;
            for (const leg of legs) {
                const hip = hips.position.add(leg.offset);
                // Recheck after reach limiting: a shortened stride can pull a
                // descending heel back over the previous tread.
                const intended = leg.target.clone();
                const s = sin(leg.angle), c = cos(leg.angle);
                for (let pass=0; pass<3; pass++) {
                    const delta = intended.subtract(hip);
                    const reach = Math.sqrt(Math.max(0, .54**2 - (leg.target.y-hip.y)**2));
                    const scale = Math.min(1,reach/Math.max(.0001,hypot(delta.x,delta.z)));
                    leg.target.x = hip.x + delta.x * scale;
                    leg.target.z = hip.z + delta.z * scale;
                    let y = leg.target.y;
                    for (const z of [-.071,.153]) for (const x of [-.057,.057]) {
                        const p = toWorld(root,new V(leg.target.x+x,0,leg.target.z-.14*s+z*c));
                        y = Math.max(y,floor(p.x,p.z)-root.position.y+.14*c+z*s);
                    }
                    if (y <= leg.target.y+.0001) break;
                    leg.target.y = y;
                }
                legPose(hip,leg.target,pelvis,leg.side,joints,leg.weight,leg.angle);
                // Blending joint rotations can lower the shoe between two valid poses.
                if (weight > 0) {
                    const thigh = pelvis.multiply(rotation('Thigh'+leg.side));
                    const shin = thigh.multiply(rotation('Shin'+leg.side));
                    const foot = shin.multiply(rotation('Foot'+leg.side));
                    const ankle = hip.add(turn(down,thigh)).add(turn(down,shin));
                    for (const z of [-.06,.04,.145]) {
                        const sole = toWorld(root,ankle.add(turn(new V(0,-.138,z),foot)));
                        lift = Math.max(lift,floor(sole.x,sole.z)-sole.y);
                    }
                }
            }
            hips.position.y += lift;
        }
        if (!grounded || !stairZone) {
            supportY = undefined;
            previousGuide = undefined;
        }
        const chest = pelvis.multiply(rotation('Spine'));
        const origin = hips.position.add(turn(joints.get('Spine').position,pelvis));
        const paredeAtiva = paredeMaisProxima(root, wall);
        if (paredeAtiva) {
            for (const leg of legs) armContact(root, joints, paredeAtiva, chest, origin, leg.side, leg.arm, dt);
        } else {
            for (const leg of legs) {
                leg.arm.touching = false;
                spring(leg.arm, 0, dt);
            }
        }
    };
}
