import * as THREE from 'three'
import { addKingdomKeepDetails, batchKeep } from './kingdom-keep-details'
import { buildVillageWell, buildVillageMarket, buildVillageLantern, buildVillageStorage, buildVillageSails, buildVillageHorse } from './VillageProps'
import {
  buildCivCottage,
  buildCivOutpost,
  fillCivCastle,
  buildCivGardenRing,
  getSurfaceMat,
} from './civ-buildings'

const makeMaterial = (color: number, roughness = .78) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: false })

export function villagePaths(addPath: (x: number, z: number, endX: number, endZ: number, width?: number) => void) {
    addPath(0, -4.6, 0, -13); addPath(4.8, 0, 12, 0); addPath(-4.8, 0, -12, 1); addPath(0, 4.6, -1, 11)
    addPath(-12, 1, -15, 6, .8); addPath(12, 0, 15, -5, .8); addPath(-1, 11, 7, 13, .8)
    addPath(12,0,8,-10,.8); addPath(-12,1,-10,-8,.8); addPath(0,-13,7,-11,.85)
    addPath(0,4.9,0,31,2.25)
    // Narrow lanes carry the main tracks through the market and outer neighborhoods.
    addPath(-10,-8,-14,-9,.65)
    addPath(0,-13,-4,-12.5,.68)
    addPath(-1,11,-5,14,.82)
    addPath(-5,14,-9,16,.68)
    addPath(7,13,11,14,.78)
    addPath(11,14,14,13,.66)
    addPath(12,0,12,9,.86)
    addPath(15,-5,17,-6.5,.64)

}

// The lobby needs temporary buildings during arrival. The atlas already has both GLBs loaded.
export function buildVillage(island: THREE.Group, addGroundTuft: (x:number,z:number,scale:number) => void, placeholders: boolean) {
    const villageProps: THREE.Group[] = []
    // Civ-6 style grand player citadel / royal keep
    const castleGroup = new THREE.Group()
    castleGroup.position.set(0, 0, 0)
    island.add(castleGroup)
    fillCivCastle(castleGroup, 'player', { flag: 0x376d9d })
    addKingdomKeepDetails(castleGroup, 'player', false)
    batchKeep(castleGroup)


    const homes: THREE.Group[] = []
    const addHouse = (x:number, z:number, tone:number, roofColor:number, scale=.9) => {
      // Civ-6 style timber-framed cottages
      const home = new THREE.Group(); home.position.set(x, 0.08, z); home.userData.villagePop = true; island.add(home)
      homes.push(home)
      if (placeholders) buildCivCottage(home, 'player', {
        roofColor,
        scale,
        variation: Math.floor(Math.abs(x * 2 + z * 3)),
      })
    }
    // Three small residential neighborhoods connected by the village paths.
    // Neighborhoods are deliberately spaced into west, east, rear, and entrance districts.
    const homeSites=[[-15,5,.88],[-13,7,.76],[-16,8,.78],[-14,-7,.82],[-16,-10,.76],
      [14,-5,.9],[16,-3,.75],[18,-8,.78],[-5,-14,.8],[-1,-16,.9],[-10,17,.72],[15,12,.8],[10,16,.76]]
    homeSites.forEach(([x,z,s], index) => addHouse(x,z,index%2?0xe0bd78:0xd8a76a,index%3?0xc85b43:0x627492,s))

    // Open-front stable beside the castle's main exit, with two visible horses in their stalls.
    const addHorseShed = (x:number,z:number,rotation=0) => {
      const shed=new THREE.Group();shed.position.set(x,.38,z);shed.rotation.y=rotation;island.add(shed)
      const floor=new THREE.Mesh(new THREE.BoxGeometry(3.35,.18,2.65),getSurfaceMat(0x9b7b58,"stone",3,2));floor.position.y=.09;floor.receiveShadow=true;shed.add(floor)
      const back=new THREE.Mesh(new THREE.BoxGeometry(3.2,2.2,.18),getSurfaceMat(0xb18d63,"plank",3,2));back.position.set(0,1.2,-1.2);back.castShadow=true;shed.add(back)
      ;[[-1.42,-1.08], [1.42,-1.08], [-1.42,1.08], [1.42,1.08]].forEach(([px,pz])=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(.11,.14,2.65,6),makeMaterial(0x72513a));post.position.set(px,1.33,pz);post.castShadow=true;shed.add(post)})
      const roof=new THREE.Mesh(new THREE.ConeGeometry(2.5,1.5,4),getSurfaceMat(0x526a78,"shingle",8,3));roof.position.y=3.12;roof.rotation.y=Math.PI/4;roof.castShadow=true;shed.add(roof)
      const timber = getSurfaceMat(0x62442c, 'plank', 2, 1)
      const rail = (width:number, height:number, depth:number, x:number, y:number, z:number) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth), timber)
        beam.position.set(x,y,z)
        beam.castShadow = beam.receiveShadow = true
        shed.add(beam)
        return beam
      }
      for (const side of [-1,1]) {
        rail(3.65,.16,.16,0,2.35,side*1.7)
        rail(.16,.16,3.4,side*1.7,2.35,0)
        rail(3.1,.2,.22,0,2.28,side*1.08)
        for (const y of [.55,1.01]) rail(.1,.16,2.32,side*1.42,y,0)
        rail(.12,.92,.13,side*1.15,1.95,1.08).rotation.z = -side*Math.PI/4
      }
      rail(.15,1.28,.15,0,.76,1.08)
      rail(.12,.16,2.25,0,1.31,0)
      batchKeep(shed)
      const makeHorse = (hx:number) => {villageProps.push(buildVillageHorse(shed,hx))}
      makeHorse(-.65);makeHorse(.65);addGroundTuft(x-1.8,z-1.3,.9);addGroundTuft(x+1.8,z+1.25,.8)
    }
    addHorseShed(-5.8,7.5,Math.PI/2)

    const addStorage = (x:number, z:number, liquid:number) => {
      villageProps.push(buildVillageStorage(island,x,z,liquid))
    }
    addStorage(7, -4.3, 0xb69860); addStorage(14, 2.2, 0x668986)

    // Workshops now share the village's masonry and timber craftsmanship.
    const addHut = (x:number, z:number, kind:'farm'|'forge'|'depot', scale=1) => {
      const group = new THREE.Group(); group.position.set(x,.08,z); group.scale.setScalar(scale); island.add(group)
      homes.push(group)
      if (!placeholders) return
      buildCivCottage(group,'player',{roofColor:kind==='forge'?0x576775:kind==='farm'?0x9a6d43:0x476c83,scale:.95,variation:kind==='forge'?1:kind==='farm'?2:0})
      if(kind==='forge') {
        const chimney=new THREE.Mesh(new THREE.BoxGeometry(.42,1.4,.42),makeMaterial(0x8b7966));chimney.position.set(.58,3.3,.18);chimney.castShadow=true;group.add(chimney)
      }
      if (kind === 'farm') {
        for (let row=0;row<3;row++) for(let col=0;col<3;col++){const crop=new THREE.Mesh(new THREE.ConeGeometry(.09,.52,5),makeMaterial(0xd9b83c));crop.position.set(-2.2+col*.43,.27,-.55+row*.42);group.add(crop)}
        ;[[-1.85,-1.35],[-1.45,-1.2]].forEach(([bx,bz])=>{const bale=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.46,8),makeMaterial(0xe5c55d));bale.rotation.z=Math.PI/2;bale.position.set(bx,.48,bz);group.add(bale)})
      }
      if (kind === 'forge') {
        const anvil = new THREE.Mesh(new THREE.CylinderGeometry(.36,.22,.68,6),makeMaterial(0x48525a));anvil.position.set(-1.55,.66,-.5);group.add(anvil)
        const fire = new THREE.Mesh(new THREE.ConeGeometry(.28,.65,6),makeMaterial(0xf29b35,.45));fire.position.set(-1.55,.74,-.5);group.add(fire)
        ;[0,1,2].forEach((i)=>{const smoke=new THREE.Mesh(new THREE.DodecahedronGeometry(.15+i*.05),makeMaterial(0xd8e5e5));smoke.position.set(.58,4.05+i*.3,.18);group.add(smoke)})
      }
      if (kind === 'depot') {
        ;[[-1.35,-.8],[-1.0,-.82],[-1.15,-.45]].forEach(([cx,cz])=>{const crate=new THREE.Mesh(new THREE.BoxGeometry(.38,.38,.38),makeMaterial(0x94613a));crate.position.set(cx,.38,cz);crate.rotation.y=.3;group.add(crate)})
        const depotFlag=new THREE.Mesh(new THREE.PlaneGeometry(.74,.48),new THREE.MeshBasicMaterial({color:0x386ba3,side:THREE.DoubleSide}));depotFlag.position.set(-.94,2.95,.05);depotFlag.rotation.y=Math.PI/2;group.add(depotFlag)
      }
    }
    const windmillRotors: THREE.Group[] = []
    const addWindmill = (x:number,z:number) => {
      const group=new THREE.Group();group.position.set(x,0,z);island.add(group)
      const base=new THREE.Mesh(new THREE.CylinderGeometry(1.65,2.05,.34,10),makeMaterial(0x8d7658));base.position.y=.17;group.add(base)
      const body=new THREE.Mesh(new THREE.CylinderGeometry(.88,1.38,4.3,12),getSurfaceMat(0xd7c6a2,'stone',5,3));body.position.y=2.32;body.castShadow=true;group.add(body)
      const roof=new THREE.Mesh(new THREE.ConeGeometry(1.38,1.75,8),getSurfaceMat(0x386ba3,'shingle',5,2));roof.position.y=5.35;roof.castShadow=true;group.add(roof)
      const door=new THREE.Mesh(new THREE.PlaneGeometry(.48,.95),makeMaterial(0x65452e));door.position.set(0,.88,-1.4);group.add(door)
      const rotor=new THREE.Group();rotor.position.set(0,3.72,.98);group.add(rotor);windmillRotors.push(rotor)
      buildVillageSails(rotor);villageProps.push(rotor)
      for(const y of [.55,2.2,4.1]) {
        const radius=1.38-(y-.17)/4.3*.5
        const band=new THREE.Mesh(new THREE.TorusGeometry(radius,.055,6,24),makeMaterial(0x86654c));band.rotation.x=Math.PI/2;band.position.y=y;group.add(band)
      }
    }
    const addFarmstead = (x:number,z:number) => {
      const soil = new THREE.Mesh(new THREE.PlaneGeometry(5.1,3.6),makeMaterial(0x887052));soil.rotation.x=-Math.PI/2;soil.position.set(x+1.2,.08,z-4.0);island.add(soil)
      // Simple hand-built fence enclosing the crop plot.
      const railMat=makeMaterial(0x86634a)
      ;[[0,-1.8,5.2,.13],[0,1.8,5.2,.13],[-2.6,0,.13,3.7],[2.6,0,.13,3.7]].forEach(([dx,dz,w,d])=>{const rail=new THREE.Mesh(new THREE.BoxGeometry(w,.14,d),railMat);rail.position.set(x+1.2+dx,.48,z-4+dz);rail.castShadow=true;island.add(rail)})
      for(let row=0;row<4;row++)for(let col=0;col<6;col++){const crop=new THREE.Mesh(new THREE.ConeGeometry(.11,.62,5),makeMaterial((row+col)%4?0x7ea459:0xd2ba4d));crop.position.set(x-.63+col*.72,.36,z-5.1+row*.72);island.add(crop)}
    }
    addHut(-10,4.7,'farm',1.05); addHut(9,4.4,'forge',.98); addHut(-8.8,-7,'depot',.95); addFarmstead(5,-11); addHut(-20,-2,'farm',1.18); addWindmill(10,-13)

    // Civic landmarks make the settlement read as a lived-in, defended civilization.
    const posts: THREE.Group[] = []
    const addWatchPost = (x:number,z:number) => {
      const post = placeholders ? buildCivOutpost(island, 'player', { variant: 1, scale: 0.95 }) : new THREE.Group()
      post.position.set(x, 0.08, z)
      posts.push(post)
      addGroundTuft(x-1,z-1,.85);addGroundTuft(x+1,z+.9,.78)
    }
    const addMarket = (x:number,z:number) => { villageProps.push(buildVillageMarket(island,x,z)) }
    const campfireSmoke: { puff: THREE.Mesh; material: THREE.MeshStandardMaterial; phase: number; x: number; z: number }[] = []
    const campfireFlames: THREE.Mesh[] = []
    const addCampfire = (x:number,z:number) => {
      const fire=new THREE.Group();fire.position.set(x,.39,z);island.add(fire);addGroundTuft(x-1.15,z-.62,.7);addGroundTuft(x+1.1,z+.55,.6)
      const ash=new THREE.Mesh(new THREE.CylinderGeometry(.72,.88,.12,10),makeMaterial(0x5b554c));ash.position.y=.08;fire.add(ash)
      for(let i=0;i<8;i++){const a=i*Math.PI*2/8;const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.22,0),makeMaterial(i%2?0x8d887d:0xa6a091));stone.position.set(Math.cos(a)*.82,.18,Math.sin(a)*.82);stone.scale.set(1,.58,.8);fire.add(stone)}
      ;[-.42,.42].forEach((offset,index)=>{const log=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1.45,6),makeMaterial(0x71442f));log.rotation.z=Math.PI/2;log.rotation.y=index?Math.PI/2:0;log.position.set(0,.25,offset);fire.add(log)})
      const ember=new THREE.Mesh(new THREE.SphereGeometry(.36,7,5),makeMaterial(0xff983d,.35));ember.scale.y=.32;ember.position.y=.34;fire.add(ember)
      const outer=new THREE.Mesh(new THREE.ConeGeometry(.4,.76,6),makeMaterial(0xe85c2e,.45));outer.position.y=.69;fire.add(outer);campfireFlames.push(outer)
      const inner=new THREE.Mesh(new THREE.ConeGeometry(.19,.48,6),makeMaterial(0xffdc63,.4));inner.position.set(.04,.72,.02);fire.add(inner);campfireFlames.push(inner)
      for(let i=0;i<4;i++){const smokeMat=new THREE.MeshStandardMaterial({color:0xd9dde0,roughness:1,flatShading:true,transparent:true,opacity:.34,depthWrite:false});const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(.28+i*.035,1),smokeMat);fire.add(puff);campfireSmoke.push({puff,material:smokeMat,phase:i*.23,x,z})}
    }
    const addSignpost = (x:number,z:number) => {const sign=new THREE.Group();sign.position.set(x,.38,z);island.add(sign);addGroundTuft(x-.2,z+.18,.72);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,1.25,6),makeMaterial(0x755038));pole.position.y=.63;sign.add(pole);const arm=new THREE.Mesh(new THREE.BoxGeometry(.9,.25,.1),makeMaterial(0xceb16c));arm.position.set(.28,1.12,0);arm.rotation.y=.2;sign.add(arm)}
    const addLantern = (x:number,z:number) => { villageProps.push(buildVillageLantern(island,x,z));addGroundTuft(x+.12,z-.12,.65) }
    addWatchPost(-2.9,18);addWatchPost(2.9,18);addWatchPost(16,-12)
    addMarket(12,11)
    addCampfire(-12.3,-10.6)
    addSignpost(7.5,-3);addSignpost(-7,2);addSignpost(5,-10);addSignpost(-14,-7)
    addLantern(-2.1,6.5);addLantern(2.1,6.5);addLantern(-13,5);addLantern(-12,-8);addLantern(12,-5);addLantern(7,12)

    // Formal Civ 6 reference-inspired hedge garden font in the village meadow
    buildCivGardenRing(island, -8.5, 12, 2.9)

    villageProps.push(buildVillageWell(island,2.25,-12.15))
    villageProps.forEach(batchKeep)

    return { castleGroup, homes, homeSites, posts, villageProps, campfireFlames, campfireSmoke, windmillRotors }
}

export function villagePlacements(sites: THREE.Group[], homeSites?: number[][], source?: THREE.Group) {
  return sites.map((site, index) => {
    const model = source ? source.clone() : new THREE.Object3D()
    model.scale.setScalar(homeSites ? homeSites[index]?.[2] ?? .93 : .85)
    model.rotation.y = Math.atan2(-site.position.x, -site.position.z)
    if (source) {
      site.children.forEach(child => { child.visible = false })
      site.add(model)
    }
    site.updateMatrix()
    model.updateMatrix()
    return new THREE.Matrix4().multiplyMatrices(site.matrix, model.matrix)
  })
}
