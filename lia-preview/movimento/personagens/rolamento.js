import { toWorld } from './contatos.js';

// Prevent the large head, back and shoes from clipping the ground as the body turns.
export function apoiarRolamento(joints, root, floor) {
    const {Vector3} = BABYLON;
    const hips = joints.get('Hips');
    const origin = new Vector3();
    // Sample the continuous stair profile at each contact so the roll crosses
    // tread edges without snapping the whole skeleton down a riser.
    function clearance(point, radius) {
        const world = toWorld(root, point.add(hips.position));
        return floor.guide(world.x, world.z) - root.position.y + radius - point.y;
    }
    let height = clearance(origin, .18);
    function segment(parent, rotation, name, radius) {
        const bone = joints.get(name);
        const p = bone.position.rotateByQuaternionToRef(rotation,new Vector3()).addInPlace(parent);
        height = Math.max(height, clearance(p, radius));
        return [p, rotation.multiply(bone.rotationQuaternion)];
    }
    const pelvis = hips.rotationQuaternion;
    const chest = segment(origin, pelvis, 'Spine', .16);
    const [neck, head] = segment(...chest, 'Head', .13);
    const center = new Vector3(0,.17,0).rotateByQuaternionToRef(head,new Vector3()).addInPlace(neck);
    height = Math.max(height, clearance(center, .201));
    for (const side of ['L','R']) {
        const arm = segment(...chest,'Arm'+side,.10);
        const elbow = segment(...arm,'Forearm'+side,.085);
        segment(...elbow,'Hand'+side,.055);
        const hip = segment(origin,pelvis,'Thigh'+side,.075);
        const knee = segment(...hip,'Shin'+side,.06);
        const [ankle,foot] = segment(...knee,'Foot'+side,.055);
        for (const z of [-.06,.145]) {
            const sole = new Vector3(0,-.14,z).rotateByQuaternionToRef(foot,new Vector3());
            height = Math.max(height, clearance(ankle.add(sole), 0));
        }
    }
    hips.position.y = height;
}
