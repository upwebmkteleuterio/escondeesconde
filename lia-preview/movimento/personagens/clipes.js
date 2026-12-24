export function criarClipes({ joints, clips }) {
    const { Quaternion } = BABYLON;
    const pose = new Map(joints.map(name => [name, Quaternion.Identity()]));
    const first = Quaternion.Identity();
    const second = Quaternion.Identity();
    const mixFirst = Quaternion.Identity();
    const mixSecond = Quaternion.Identity();
    let initialized = false;

    return function sample(name, progress, blend, mistura) {
        const frames = clips[name].frames;
        const index = progress * (frames.length - 1);
        const from = Math.floor(index);
        const to = Math.min(from + 1, frames.length - 1);
        const extra = mistura && clips[mistura.nome].frames;
        const extraIndex = extra ? mistura.progresso * (extra.length - 1) : 0;
        for (const [i, joint] of joints.entries()) {
            Quaternion.FromArrayToRef(frames[from], i * 4, first);
            Quaternion.FromArrayToRef(frames[to], i * 4, second);
            Quaternion.SlerpToRef(first, second, index - from, first);
            if (extra) {
                Quaternion.FromArrayToRef(extra[Math.floor(extraIndex)], i * 4, mixFirst);
                Quaternion.FromArrayToRef(extra[Math.ceil(extraIndex)], i * 4, mixSecond);
                Quaternion.SlerpToRef(mixFirst, mixSecond, extraIndex % 1, mixFirst);
                Quaternion.SlerpToRef(first, mixFirst, mistura.peso, first);
            }
            const rotation = pose.get(joint);
            Quaternion.SlerpToRef(rotation, first, initialized ? blend : 1, rotation);
        }
        initialized = true;
        return pose;
    };
}
