const {sin,cos,PI,hypot}=Math
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const mix=(a,b,t)=>a+(b-a)*t

export function movimento(scene,root){
  const joints={}
  for(const bone of scene.skeletons[0].bones){
    joints[bone.name]=bone.getTransformNode()
  }
  function rotate(name,x,y=0,z=0){
    joints[name].rotationQuaternion=BABYLON.Quaternion.RotationYawPitchRoll(y,x,z)
  }
  let forward=0,left=0,turn=0,yaw=0,phase=0,time=0
  let height=0,vertical=0,load=0,air=0,steps=0
  let pitch=0,pitchRate=0,roll=0,rollRate=0
  return function update(dt,input){
    time+=dt
    const response=1-Math.exp(-(height>0?3:10)*dt)
    const oldForward=forward,oldLeft=left
    const scale=1.28/Math.max(1,hypot(input.forward,input.left))
    forward=mix(forward,input.forward*scale,response)
    left=mix(left,input.left*scale,response)
    turn=mix(turn,input.turn*2.65,1-Math.exp(-12*dt))
    yaw+=turn*dt
    root.rotation.y=yaw
    let dx=left*cos(yaw)+forward*sin(yaw)
    let dz=forward*cos(yaw)-left*sin(yaw)
    const distance=hypot(root.position.x,root.position.z)
    if(distance>=7.49){
      const outward=Math.max(0,(dx*root.position.x+dz*root.position.z)/distance)
      dx-=outward*root.position.x/distance
      dz-=outward*root.position.z/distance
      left=dx*cos(yaw)-dz*sin(yaw)
      forward=dx*sin(yaw)+dz*cos(yaw)
    }
    root.position.x+=dx*dt
    root.position.z+=dz*dt
    const radius=hypot(root.position.x,root.position.z)
    if(radius>7.5) root.position.scaleInPlace(7.5/radius)
    // A damped spring transfers acceleration and braking to the torso.
    const pitchGoal=.051*forward-.019*(forward-oldForward)/dt
    const rollGoal=-.065*left+.018*(left-oldLeft)/dt-.035*turn*forward
    pitchRate+=(145*(pitchGoal-pitch)-17*pitchRate)*dt
    rollRate+=(145*(rollGoal-roll)-17*rollRate)*dt
    pitch+=pitchRate*dt
    roll+=rollRate*dt
    if(input.jump && height===0 && load<.4) vertical=3.65
    vertical-=11*dt
    height+=vertical*dt
    if(height<=0){
      if(vertical < -1) load=1
      height=vertical=0
    }
    load*=Math.exp(-10*dt)
    air=mix(air,clamp(height*6,0,1),1-Math.exp(-19*dt))
    const speed=hypot(forward,left)
    steps=mix(steps,Math.min(1,(speed+.19*Math.abs(turn))*1.9),1-Math.exp(-16*dt))
    phase+=dt*(.88+.78*speed)*(1-air*.84)
    const gait=steps*(1-air)
    const bounce=sin(phase*PI*2)**2
    const drop=.007+.032*gait*(1-bounce)+.092*load+.003*sin(time*3)
    joints.Hips.position.y=.68+height-drop
    rotate('Spine',pitch+.20*load+.07*air,.11*cos(phase*2*PI)*gait+turn*.06,roll)
    rotate('Head',-.65*pitch-.13*load+.02*sin(time*2),.09*turn,-.65*roll)
    for(const sign of [1,-1]){
      const side=sign===1?'L':'R'
      const cycle=(phase+(sign===1?0:.5))%1
      const swing=Math.max(0,-sin(2*PI*cycle))
      const stride=cycle<.5?1-4*cycle:-cos((cycle-.5)*2*PI)
      const reach=stride*.25/(.88+.78*speed)*(1-air)
      const lateral=left*reach
      const advance=(forward-turn*.077*sign)*reach+air*sign*.105
      const lift=.10*gait*swing*swing+air*(sign===1?.17:.08)
      // Two equal 27 cm leg segments. Keep the sole level during stance.
      const down=.54-drop-lift
      const bend=Math.acos(clamp(hypot(down,advance,lateral)/.54,0,1))
      const tilt=Math.atan2(lateral,down)
      const thigh=-Math.atan2(advance,hypot(down,lateral))-bend
      joints['Thigh'+side].rotationQuaternion=BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z,tilt)
        .multiply(BABYLON.Quaternion.RotationAxis(BABYLON.Axis.X,thigh))
      rotate('Shin'+side,2*bend)
      joints['Foot'+side].rotationQuaternion=BABYLON.Quaternion.RotationAxis(BABYLON.Axis.X,-thigh-2*bend)
        .multiply(BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z,-tilt))
      const arm=cos(2*PI*cycle)*(.34*forward+.10*Math.abs(left))*(1-air)
      rotate('Arm'+side,arm+.08-.34*air,0,sign*(.055+.12*gait+.72*air+.02*sin(time*3)))
      rotate('Forearm'+side,-.13-.17*gait-.31*air)
    }
    return {yaw,height,speed}
  }
}
