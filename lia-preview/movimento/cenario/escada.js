const { abs, min, max } = Math;
const clamp = BABYLON.Scalar.Clamp;

// Horizontal walkable surfaces. The visual mesh and contact queries share one description.
export function criarEscada(scene, material, obstacles) {
    const levels = [];
    function add(x,z,width,depth,height,color) {
        const mesh = BABYLON.MeshBuilder.CreateBox('Degrau', {width, height, depth}, scene);
        mesh.position.set(x,height/2,z);
        mesh.material = material(color);
        obstacles.push(mesh);
        levels.push({x,z,rx:width/2,rz:depth/2,height});
    }
    for(let i=0;i<4;i++) add(3.4,.5,4.4-i,5-i,.115*(i+1),i%2?'#dab993':'#cca57c');
    add(-3.4,-.6,3,1.45,.075,'#d7ba94');

    const inset = (l,x,z) => min(l.rx-abs(x-l.x),l.rz-abs(z-l.z));
    const floor = (x,z) => {
        let y = 0;
        for(const l of levels) if(inset(l,x,z)>=0) y=max(y,l.height);
        return y;
    };
    floor.nearSteps = (x,z) => levels.some(l=>inset(l,x,z)>-.5);
    // Smooth the camera path over a riser, retaining the actual treads for IK.
    floor.guide = (x,z) => {
        let y = 0;
        for(const l of levels) {
            const f = clamp(.5+inset(l,x,z)/.5,0,1);
            if(f>0) y += (l.height-y)*f;
        }
        return y;
    };
    return floor;
}
