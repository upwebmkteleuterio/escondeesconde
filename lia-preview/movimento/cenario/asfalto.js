export function criarAsfalto(scene) {
    const {Texture, MeshBuilder, StandardMaterial, Color3, VertexBuffer} = BABYLON;
    function mapa(name) {
        const url = new URL('./'+name+'.webp',import.meta.url).href;
        const tex = new Texture(url,scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);
        tex.anisotropicFilteringLevel = Math.min(8,scene.getEngine().getCaps().maxAnisotropy || 1);
        return tex;
    }
    const normal = mapa('relevo');
    normal.level = .62;
    function material(name) {
        const m = new StandardMaterial(name,scene);
        m.diffuseTexture = mapa(name);
        m.bumpTexture = normal;
        m.specularColor = new Color3(.018,.018,.018);
        m.specularPower = 16;
        return m;
    }
    // Paint belongs to the central surface, so there is no overlapping geometry.
    const side = material('asfalto');
    const superficies = [];
    for (const x of [-16,0,16]) {
        const width = x ? 28 : 4;
        const mesh = MeshBuilder.CreateGround('Asfalto',{width,height:60},scene);
        mesh.position.x = x;
        const uv = mesh.getVerticesData(VertexBuffer.UVKind);
        for(let i=0;i<uv.length;i+=2) {
            uv[i] *= width/4;
            uv[i+1] *= 15;
        }
        mesh.setVerticesData(VertexBuffer.UVKind,uv);
        mesh.material = x ? side : material('faixas');
        superficies.push(mesh);
    }
    return superficies;
}
