// One reusable camera-facing burst at the takeoff point.
export function criarImpulso(scene) {
    const B = BABYLON;
    const texture = new B.DynamicTexture('Riscos de salto', 256, scene, false);
    texture.hasAlpha = true;
    const ctx = texture.getContext();
    ctx.shadowColor = '#74ebff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#f6ffff';
    for (const [x, y, dx] of [[18,107,68],[68,40,39],[115,78,10],[163,22,-21],[234,93,-53]]) {
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x+dx+5,211);
        ctx.lineTo(x+dx,238);
        ctx.lineTo(x+dx-5,211);
        ctx.fill();
    }
    texture.update();
    const mesh = B.MeshBuilder.CreatePlane('Impulso', {size:1}, scene);
    mesh.billboardMode = B.Mesh.BILLBOARDMODE_Y;
    mesh.isPickable = false;
    const material = new B.StandardMaterial('Luz do salto', scene);
    material.disableLighting = true;
    material.emissiveColor = B.Color3.White();
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;
    mesh.material = material;
    mesh.setEnabled(false);
    let age = 1;
    let base = 0;
    return {
        start(position) {
            base = position.y;
            age = 0;
            mesh.position.copyFrom(position);
            mesh.setEnabled(true);
        },
        update(dt) {
            if (age >= 1) return;
            age = Math.min(1, age + dt / .24);
            mesh.position.y = base + .03 + age * .75;
            mesh.scaling.set(.42 + age*.52, Math.sin(Math.PI*age)*.84, 1);
            material.alpha = 1 - age*age;
            if (age === 1) mesh.setEnabled(false);
        },
        reset() {
            age = 1;
            mesh.setEnabled(false);
        }
    };
}
