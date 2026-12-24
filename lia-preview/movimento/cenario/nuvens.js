export function criarCeuComNuvens(scene) {
    const { Color3, Mesh, MeshBuilder, StandardMaterial } = BABYLON;
    const material = new StandardMaterial('Nuvens diurnas',scene);
    material.diffuseColor = new Color3(.85,.89,.94);
    material.emissiveColor = new Color3(.16,.18,.22);
    material.specularColor = Color3.Black();
    let nuvens;

    return function renovarNuvens() {
        nuvens?.dispose();
        const pecas = [];
        const sortear = (min,max) => min+(max-min)*Math.random();
        const fase = sortear(0,Math.PI*2);
        for (let i=0; i<11; i++) {
            const angulo = fase + i*Math.PI*2/11 + sortear(-.19,.19);
            const raio = sortear(56,84);
            const centroX = raio*Math.cos(angulo);
            const centroZ = raio*Math.sin(angulo);
            const altura = sortear(7.5,12.5);
            const largura = sortear(3.1,5.3);
            const partes = Math.floor(sortear(4,7));

            for (let j=0; j<partes; j++) {
                const lado = j/(partes-1)*2-1;
                const volume = .65+.35*(1-Math.abs(lado));
                const peca = MeshBuilder.CreateIcoSphere('Volume de nuvem',{radius:1,subdivisions:1},scene);
                peca.scaling.set(largura*volume*sortear(.6,.95),sortear(.85,1.75)*volume,sortear(1.5,2.7));
                peca.position.set(
                    centroX - Math.sin(angulo)*lado*largura*1.12,
                    altura + sortear(-.45,.65) + volume*.65,
                    centroZ + Math.cos(angulo)*lado*largura*1.12 + sortear(-.65,.65)
                );
                peca.rotation.y = angulo - Math.PI/2;
                pecas.push(peca);
            }
        }

        nuvens = Mesh.MergeMeshes(pecas,true);
        nuvens.name = 'Nuvens procedurais';
        nuvens.material = material;
        nuvens.isPickable = false;
        nuvens.freezeWorldMatrix();
    };
}
