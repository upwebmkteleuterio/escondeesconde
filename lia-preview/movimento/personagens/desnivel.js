import { up, down } from './escada-cmu.js';
const { Scalar, Quaternion: Q, Axis } = BABYLON;

// Distance-driven phase keeps the captured timing in sync with the joystick.
export function criarDesnivel(root, floor, joints) {
    let mix = 0;
    return (dt,phase,active,speed) => {
        const x = root.position.x, z = root.position.z;
        const dx = .38*Math.sin(root.rotation.y), dz = .38*Math.cos(root.rotation.y);
        const rise = active ? floor.guide(x+dx,z+dz)-floor.guide(x-dx,z-dz) : 0;
        const target = Scalar.Clamp(rise/.075,-1,1)*Math.min(1,speed/.28);
        mix = active ? Scalar.Lerp(mix,target,1-Math.exp(-dt*20)) : 0;
        if(Math.abs(mix)<.001) return null;
        const weight = Math.abs(mix);
        const tracks = mix>0 ? up : down;
        const side = phase<.5 ? 1 : -1;
        const i = (phase*2%1)*(tracks.lean.length-1);
        const sample = key => Scalar.Lerp(tracks[key][Math.floor(i)],tracks[key][Math.ceil(i)],i%1);
        const blend = (key,base) => Scalar.Lerp(base,sample(key),weight);
        const set = (name,q) => {
            const joint = joints.get(name);
            joint.rotationQuaternion = Q.Slerp(joint.rotationQuaternion,q,weight);
        };
        const yaw = side*sample('hips'), lean = sample('lean'), chest = side*sample('chest');
        set('Hips',Q.RotationAxis(Axis.Y,yaw));
        set('Spine',Q.RotationYawPitchRoll(chest-yaw,lean,0));
        set('Head',Q.RotationYawPitchRoll(-chest,-lean*.83,0));
        for(const sign of [1,-1]) {
            const arm = joints.get(sign>0?'ArmL':'ArmR');
            const pitch = arm.rotationQuaternion.toEulerAngles().x;
            const delta = side*sign*sample('arms')-lean-pitch;
            arm.rotationQuaternion = Q.RotationAxis(Axis.X,delta*weight).multiply(arm.rotationQuaternion);
        }
        return blend;
    };
}
