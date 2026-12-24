const { Vector3: V, Scalar } = BABYLON;
const smooth = x => (x = Scalar.Clamp(x,0,1), x*x*(3-2*x));

// Find a tread that supports the shoe footprint, including its outer corners.
export function apoio(point, floor, z, limit = .22) {
    function test(d) {
        const p = point(d,0);
        const h = floor(p.x,p.z);
        for (const edge of [-.072,.158]) {
            for (const side of [-.06,.06]) {
                const corner = point(d+edge,side);
                if (floor(corner.x,corner.z)!==h) return;
            }
        }
        p.y = h;
        return p;
    }
    let p = test(z);
    for(let i=1; !p && i<=limit*100; i++) p = test(z+i*.01) || test(z-i*.01);
    if (!p) {
        p = point(z,0);
        p.y = floor(p.x,p.z);
        for (const edge of [-.072,.158]) for (const side of [-.06,.06]) {
            const q = point(z+edge,side);
            p.y = Math.max(p.y,floor(q.x,q.z));
        }
    }
    return p;
}

// Heel rises before toe-off. Unwind the ankle before the next contact.
export function passo(leg, t, point, floor, blend) {
    const swing = Scalar.Clamp(2*t-1,0,1);
    const start = apoio(point,floor,.25-t);
    const end = t<.5 ? start : apoio(point,floor,1.25-t);
    leg.start = start.y;
    leg.end = end.y;
    leg.phase = t;
    let pitch = ( .58*smooth((t-.31)/.19) + .49*smooth(swing/.26) )
        * (1-smooth((swing-.29)/.60));
    if (blend) pitch = Scalar.Clamp(blend(t<.5?'support':'swing',pitch),0,1.13);
    let travel = smooth((swing-.08)/.87);
    if (blend && t>=.5) travel = blend('advance',travel);
    const goal = V.Lerp(start,end,travel);
    const lift = Math.sin(Math.PI*swing);
    const height = Math.abs(end.y-start.y);
    const arc = (.105 + height*.53)*lift;
    goal.y = Scalar.Lerp(start.y,end.y,smooth(swing)) + arc;
    if (blend && t>=.5) {
        // Retarget the toe trajectory to the actual rise. Keep clearance at the lip.
        const captured = blend('lift',arc);
        goal.y = Scalar.Lerp(start.y,end.y,travel) + Math.max(captured, .035*lift);
    }
    return { goal, pitch };
}

export function tornozelo(goal, pitch, root) {
    const s = Math.sin(pitch), c = Math.cos(pitch);
    // Rotate about the ball of the foot instead of the ankle.
    const shift = .14*s + .145*(1-c);
    const p = goal.clone();
    p.x += Math.sin(root.rotation.y)*shift;
    p.z += Math.cos(root.rotation.y)*shift;
    p.y += .14*c + .145*s;
    return p;
}
