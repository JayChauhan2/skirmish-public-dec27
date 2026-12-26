import { villageRoad } from './kingdom-roads'
import { buildVillage, villagePaths, villagePlacements } from './builder-village'
import { disposeVillageProp } from './VillageProps'
import { waveStandard } from './civ-buildings'
import { batchKeep } from './kingdom-keep-details'
import { useEffect, useRef } from 'react'
import { batchMapModel, loadMapModel } from './map-model'
import { mountKingdomLife } from './kingdom-life'
import { cameraBlend, mapResolution } from './map-resolution'
import { createKingdomScenery } from './kingdom-scenery'
import * as THREE from 'three'
import { getBuilderMap, saveBuilderMapForSession } from '../builderMapSession'
import { decorBuilderItems } from './BuilderMonumentPreview'
import { buildBuilderMonumentGroup } from './builderMonumentMesh'
import { createLobbyHexGround } from './LobbyHexGround'
import { createLobbyArrival, LOBBY_ARRIVAL_KEY } from './LobbyArrival'
import { createVillageAnimal } from './VillageAnimals'
import { createAmbientBird } from './AmbientBird'
import {
  makeRockMap,
  installCivSky,
  installCivLights,
  fbm,
} from './civ-battlefield'
/**
 * Mounts the canonical home kingdom scene into a supplied host.
 * Civ-6 inspired strategy-map village: textured rolling hills, soft daylight,
 * timber-framed cottages, fortified citadel, and lush forests.
 */
export const mountClashVillageScene = (host: HTMLDivElement, isRevealed: () => boolean = () => true, onFirstFrame?: () => void) => {

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-24, 24, 13.5, -13.5, .1, 120)
    camera.position.set(22, 28, 26)
    camera.lookAt(0, 0, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    const resolution = mapResolution(renderer)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)

    // Soft daylight atmosphere + directional lighting
    installCivSky(scene, renderer)
    const sun = installCivLights(scene)
    sun.position.set(36, 46, -14)
    sun.intensity = 2.45
    sun.shadow.normalBias = .035

    // A continuous rolling countryside mesh makes this a real kingdom, not a floating island.
    const island = new THREE.Group(); scene.add(island)
    const base = import.meta.env.BASE_URL + 'models/kingdom/'
    const loader = new THREE.TextureLoader()
    const turf = loader.load(base + 'turf.webp')
    turf.colorSpace = THREE.SRGBColorSpace
    turf.wrapS = turf.wrapT = THREE.RepeatWrapping
    turf.repeat.set(16, 13)
    turf.anisotropy = 4
    const normal = loader.load(base + 'turf-normal.webp')
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping
    normal.repeat.copy(turf.repeat)
    const cWidth = 145, cDepth = 115, cSegW = 90, cSegD = 70
    const countryGeo = new THREE.PlaneGeometry(cWidth, cDepth, cSegW, cSegD)
    const cPos = countryGeo.attributes.position
    const cColors = new Float32Array(cPos.count * 3)
    const grassCol = new THREE.Color(0xb5db93)
    const grassHillCol = new THREE.Color(0xe5ecad)
    const earthCol = new THREE.Color(0x96724b)
    const plazaDirt = new THREE.Color(0xb28f5e)

    const terrainHeight = (x:number,z:number) => {
      // Keep the builder and the full approach road level.
      const weight=THREE.MathUtils.smoothstep(Math.hypot(x,z),33,55)
      return (Math.max(0,fbm(x,-z,2.7))*2.5+Math.max(0,fbm(x*.4,-z*.4,6.2))*1.8)*weight
    }
    for (let i = 0; i < cPos.count; i++) {
      const px = cPos.getX(i)
      const py = cPos.getY(i) // local Y = world Z
      const dist = Math.hypot(px, py)
      // Center village is flat so raycasting/placement is exact; hills roll gently outside
      const hill = terrainHeight(px,-py)
      cPos.setZ(i, hill)

      const c = grassCol.clone().lerp(grassHillCol, THREE.MathUtils.clamp(hill * 0.35, 0, 1))
      if (dist < 14) {
        c.lerp(plazaDirt, (1 - THREE.MathUtils.smoothstep(dist, 3, 14)) * 0.55)
      } else {
        c.lerp(earthCol, THREE.MathUtils.clamp(1 - Math.abs(fbm(px, py, 4.1)) * 2, 0, 0.4) * 0.3)
      }
      cColors[i * 3] = c.r
      cColors[i * 3 + 1] = c.g
      cColors[i * 3 + 2] = c.b
    }
    countryGeo.setAttribute('color', new THREE.BufferAttribute(cColors, 3))
    countryGeo.computeVertexNormals()

    const countryside = new THREE.Mesh(
      countryGeo,
      new THREE.MeshStandardMaterial({
        map: turf,
        normalMap: normal,
        roughness: 0.88,
        metalness: 0.02,
        vertexColors: true,
        flatShading: false,
      })
    )
    countryside.rotation.x = -Math.PI / 2; countryside.position.y = -.04; countryside.receiveShadow = true; island.add(countryside)
    const hexGround = createLobbyHexGround(island,turf,terrainHeight,cWidth,cDepth)
    const track = loader.load(base + 'track.webp')
    track.colorSpace = THREE.SRGBColorSpace
    track.wrapS = track.wrapT = THREE.RepeatWrapping
    track.repeat.set(.25,.25)
    track.anisotropy = 4
    const pathMat = new THREE.MeshStandardMaterial({
      map: track,
      color: 0xfce4bf,
      roughness: 0.94,
      flatShading: false,
    })
    const grassBlade = new THREE.MeshStandardMaterial({ color: 0x91b989, roughness: .78 })
    const scenery = new THREE.Group()
    const staticPaths: THREE.Object3D[] = []
    const growingPaths: { path: THREE.Mesh; tufts: THREE.Group[]; started: number }[] = []
    // A flagstone round plaza hides path joins and makes every route flow cleanly into the castle.
    const ring = new THREE.Mesh(
      new THREE.CircleGeometry(5.7, 40),
      new THREE.MeshStandardMaterial({
        map: makeRockMap(),
        color: 0xb4a896,
        roughness: 0.85,
        flatShading: false,
      })
    ); ring.rotation.x = -Math.PI / 2; ring.position.y = .07; ring.receiveShadow = true; island.add(ring)
    const addPath = (x1:number, z1:number, x2:number, z2:number, width = 1.1, drawIn=false, variation=0) => {
      const dx=x2-x1, dz=z2-z1, distance=Math.hypot(dx,dz), seed=Math.sin(x1*7.7+z1*3.1+x2*5.3+z2*2.7+variation*4.61)
      const bend=(seed<0?-1:1)*(.45+Math.abs(seed)*.6)*Math.min(2.4,distance*.14)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1,.06,z1),
        new THREE.Vector3(x1+dx*.3-dz/distance*bend,.06,z1+dz*.3+dx/distance*bend),
        new THREE.Vector3(x1+dx*.7+dz/distance*bend*.62,.06,z1+dz*.7-dx/distance*bend*.62),
        new THREE.Vector3(x2,.06,z2)
      ])
      // A flat, uneven ribbon gives the route naturally worn edges instead of a geometric tube.
      const path = new THREE.Mesh(villageRoad(curve,width,seed),pathMat)
      path.rotation.x = -Math.PI/2
      path.position.y = .075
      path.receiveShadow = true
      island.add(path)
      if (!drawIn) staticPaths.push(path)
      const tufts: THREE.Group[] = []
      if (drawIn) {
        path.geometry.setDrawRange(0,0)
        growingPaths.push({path,tufts,started:performance.now()*.001})
      }
      // Sparse, subdued tufts are only placed around the path edges to blend path and meadow.
      for(let i=2;i<12;i+=3){
        const t=i/12, point=curve.getPoint(t), tangent=curve.getTangent(t).normalize()
        const side=(i%2?1:-1), nx=-tangent.z*side, nz=tangent.x*side
        const tuft=new THREE.Group();tuft.userData.keepGrass=true;tuft.position.set(point.x+nx*(width*.62),.12,point.z+nz*(width*.62));tuft.rotation.y=i*1.71;island.add(tuft)
        if (!drawIn) staticPaths.push(tuft)
        tufts.push(tuft)
        const bladeCount=2+(i%4)
        for(let blade=0;blade<bladeCount;blade++){
          const height=.18+((i+blade*3)%5)*.055, spread=(blade-(bladeCount-1)/2)*.09
          const grass=new THREE.Mesh(new THREE.ConeGeometry(.025+(blade%2)*.015,height,3),grassBlade)
          grass.position.set(spread,height/2,(blade%3-.8)*.045);grass.rotation.z=spread*1.8;tuft.add(grass)
        }
        batchKeep(tuft)
      }
    }
    villagePaths(addPath)
    const addGroundTuft = (x:number,z:number,scale=1) => {
      const tuft=new THREE.Group();tuft.userData.keepGrass=true;tuft.position.set(x,.12,z);tuft.rotation.y=(x*3.7+z*1.9)%Math.PI;island.add(tuft)
      staticPaths.push(tuft)
      for(let i=0;i<4;i++){const blade=new THREE.Mesh(new THREE.ConeGeometry(.025+(i%2)*.012,(.2+i*.045)*scale,3),grassBlade);blade.position.set((i-1.5)*.045,(.1+i*.022)*scale,(i%2-.5)*.06);blade.rotation.z=(i-1.5)*.12;tuft.add(blade)}
      batchKeep(tuft)
    }

    const { castleGroup, homes, homeSites, posts, villageProps, campfireFlames, campfireSmoke, windmillRotors } = buildVillage(island, addGroundTuft, true)
    const flag = castleGroup.getObjectByName('royal-standard') as THREE.Mesh<THREE.PlaneGeometry>

    // Exact lobby layout from the reference kingdom shot — with lush Civ trees
    // Civ-6 style layered woodland perimeter
    const forest = createKingdomScenery(island, {
      heightAt: (x,z) => Math.hypot(x,z)<19 || Math.abs(x)<3 && z>0 || Math.abs(x)>66 || Math.abs(z)>53
        ? NaN : terrainHeight(x,z),
      roads: [], occupied: [], seed: 170,
    })
    let disposed = false
    const sources: THREE.Group[] = []
    const disposeSource = (source: THREE.Group) => source.traverse(node=>{
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      node.material.map?.dispose()
      node.material.normalMap?.dispose()
      node.material.dispose()
    })
    const settledModels: THREE.Group[] = []
    const afterArrival: (() => void)[] = []
    const dress = (asset: string, sites: THREE.Group[]) => {
      loadMapModel('models/kingdom/' + asset).then(({scene: source})=>{
        if (disposed) return disposeSource(source)
        sources.push(source)
        source.traverse(node=>{
          if (node instanceof THREE.Mesh) node.castShadow = node.receiveShadow = true
        })
        // Keep individual buildings attached to their drop animation until landing.
        const placements = villagePlacements(sites, sites === homes ? homeSites : undefined, arrival.complete ? undefined : source)
        const settle = () => {
          sites.forEach(site => site.removeFromParent())
          settledModels.push(batchMapModel(island, source, placements, sites===homes ? 0 : undefined))
          sun.shadow.needsUpdate = true
        }
        if (arrival.complete) settle()
        else afterArrival.push(settle)
      }).catch(error => console.warn('Village model unavailable', asset, error))
    }
    dress('cottage.glb',homes)
    dress('watchtower.glb',posts)

    const animals: {actor:ReturnType<typeof createVillageAnimal>;cx:number;cz:number;radius:number}[]=[]
    const addAnimal=(cx:number,cz:number,type:'sheep'|'deer',phase:number,scale=1)=>{
      const actor=createVillageAnimal(type,phase);actor.root.scale.setScalar(scale);island.add(actor.root)
      const radius=type==='sheep'?.72:1.1
      actor.update(0,0,cx,cz,radius)
      animals.push({actor,cx,cz,radius})
    }
    // A visible little flock in the front meadow, including a smaller lamb.
    addAnimal(-3.3,11.2,'sheep',0,1.15);addAnimal(-4.8,13.8,'sheep',2.1,1.05);addAnimal(-5.3,12,'sheep',4.4,.7)
    addAnimal(12,8.7,'deer',.9);addAnimal(14,9.2,'deer',3.4)

    const birds: { actor: ReturnType<typeof createAmbientBird>; group: THREE.Group; phase: number; speed: number; startX: number; startZ: number; altitude: number }[] = []
    const addBird = (startX:number, startZ:number, phase:number) => {
      const altitude = 10 + (phase % 3) * 1.25
      const actor=createAmbientBird(phase),group=actor.group;group.position.set(startX,altitude,startZ);scene.add(group)
      birds.push({ actor, group, phase, speed: .018 + (phase%3)*.004, startX: -65, startZ, altitude })
    }
    addBird(-23,-10,0); addBird(-18,-13,1.4); addBird(-25,-6,2.8); addBird(-20,-3,4.1)

    const builderTypes=['house','station1','station2','station3','station4','station5','station6','station7','station8','station9','station10','watchtower','guildhall','fountain','forge','garden','bannerpost','castle','cottage','stable','storage','farm','windmill','well','market','trainingyard','campfire','signpost','lantern'] as const
    type BuilderType=typeof builderTypes[number]
    const canPlaceBuilderType=(type:string):type is BuilderType=>{
      if(!builderTypes.includes(type as BuilderType)) return false
      // Homes and outposts come with the village. The player only drags flair.
      return decorBuilderItems.some(item=>item.type===type && !item.ward)
    }
    let corePathCount=0
    const coreBuildingCounts: Record<'house'|'station',number>={house:0,station:0}
    /** Battle homes/outposts — stored for matches, not drawn on the lobby. */
    const battleCore: { type: BuilderType; x: number; z: number }[]=[]
    /** Decorative flair the player can place/remove on the lobby. */
    const placedMonuments: { type: BuilderType; x: number; z: number }[]=[]
    const placedGroups: THREE.Group[]=[]
    let editStartIndex = 0
    let originalPositions: THREE.Vector3[] = []
    let editStartPathCount = 0
    let editStartCorePathCount = 0
    // These are DOM controls deliberately, rather than Three.js sprites. The
    // canvas is excellent for the map but it should not be responsible for a
    // two-step destructive UI action: browser buttons give each press a real,
    // deterministic hit target.
    type MonumentControl={monument:THREE.Group;x:number;z:number;height:number;rotate:HTMLButtonElement;remove:HTMLButtonElement;confirming:boolean}
    const monumentControls:MonumentControl[]=[]
    host.style.position='relative'
    const controlLayer=document.createElement('div')
    controlLayer.setAttribute('aria-label','Placed monument controls')
    Object.assign(controlLayer.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'4'})
    host.appendChild(controlLayer)
    const makeControlButton=(label:string,color:string)=>{const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',label);button.textContent=label;Object.assign(button.style,{position:'absolute',display:'none',width:'48px',height:'48px',padding:'0',border:'0',background:'transparent',color,fontFamily:'Arial, sans-serif',fontSize:label==='↻'?'48px':'52px',fontWeight:'700',lineHeight:'48px',textAlign:'center',cursor:'pointer',pointerEvents:'auto',textShadow:'0 2px 3px rgba(24,37,49,.28)',transform:'translate(-50%,-50%)'});return button}
    const addRotationButton=(monument:THREE.Group,x:number,z:number,height:number)=>{
      const rotate=makeControlButton('↻','#ffffff')
      const remove=makeControlButton('×','#e64b48')
      const control:MonumentControl={monument,x,z,height,rotate,remove,confirming:false}
      const stop=(event:PointerEvent)=>event.stopPropagation()
      rotate.addEventListener('pointerdown',stop)
      remove.addEventListener('pointerdown',stop)
      rotate.addEventListener('click',event=>{event.stopPropagation();monument.rotation.y+=Math.PI/2;sun.shadow.needsUpdate=true})
      remove.addEventListener('click',event=>{event.stopPropagation();if(!control.confirming){control.confirming=true;remove.textContent='✓';remove.style.color='#4dc95b';remove.style.fontSize='48px';remove.setAttribute('aria-label','Confirm remove monument');return}island.remove(monument);sun.shadow.needsUpdate=true;rotate.remove();remove.remove();const index=monumentControls.indexOf(control);if(index>=0)monumentControls.splice(index,1)})
      controlLayer.append(rotate,remove)
      monumentControls.push(control)
    }
    const placeBuilderMonument=(type:BuilderType,point:THREE.Vector3,isPreview=false,notify=true)=>{
      const {x,z} = point
      const existing = isPreview ? -1 : placedMonuments.findIndex(item => item.type === type)
      if (existing >= 0) {
        placedMonuments[existing] = {type,x,z}
        placedGroups[existing].position.copy(point)
        sun.shadow.needsUpdate = true
        if (notify) window.dispatchEvent(new CustomEvent('skirmish-builder-monument-placed',{detail:type}))
        return placedGroups[existing]
      }
      const group = buildBuilderMonumentGroup(type, x, z); group.position.copy(point); island.add(group)
      if (!isPreview && type==='windmill') group.userData.mill=group.getObjectByName('mill-sails')
      if (!isPreview) sun.shadow.needsUpdate = true
      // Core buildings grow out from the castle through a worn, slightly
      // curved route rather than looking dropped into an isolated clearing.
      if(!isPreview&&(type==='house'||type.startsWith('station'))){
        const distance=Math.hypot(x,z)
        if(distance>5){
          const directionX=x/distance,directionZ=z/distance
          addPath(directionX*4.25,directionZ*4.25,x-directionX*1.55,z-directionZ*1.55,.82,true,corePathCount++)
        }
      }
      if(isPreview){
        const previewWhite=new THREE.Color(0xffffff)
        group.traverse(node=>{if(node instanceof THREE.Mesh){node.castShadow=false;node.material=Array.isArray(node.material)?node.material.map(m=>m.clone()):node.material.clone();const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>{material.transparent=true;material.opacity=.48;material.depthWrite=false;if(material instanceof THREE.MeshStandardMaterial){material.color.lerp(previewWhite,.3);material.emissive.set(0xffffff);material.emissiveIntensity=.1}else if(material instanceof THREE.MeshBasicMaterial){material.color.lerp(previewWhite,.3)}material.needsUpdate=true})}})
      }
      if(!isPreview && notify) window.dispatchEvent(new CustomEvent('skirmish-builder-monument-placed',{detail:type}))
      if(!isPreview&&type==='house') coreBuildingCounts.house++
      if(!isPreview&&type.startsWith('station')) coreBuildingCounts.station++
      if(!isPreview){group.userData.villagePop=true;placedMonuments.push({type,x,z});placedGroups.push(group)}
      return group
    }

    // Battle homes/outposts stay in session data only — never drawn on this lobby.
    // Restore only landmarks the player added to the painted village.
    getBuilderMap().forEach(item=>{
      if(!builderTypes.includes(item.type as BuilderType)) return
      const type = item.type as BuilderType
      if(type==='house'||type.startsWith('station')){
        battleCore.push({type,x:item.x,z:item.z})
        if(type==='house') coreBuildingCounts.house++
        else coreBuildingCounts.station++
      } else if (canPlaceBuilderType(type) && Math.abs(item.x)<=73 && Math.abs(item.z)<=58) {
        placeBuilderMonument(type,new THREE.Vector3(item.x,terrainHeight(item.x,item.z)-.04,item.z),false,false)
      }
    })

    // Use the same free patch for the drag ghost and the saved landmark.
    const fixedSites = [castleGroup, ...homes, ...villageProps.filter(prop => prop.parent === island)]
      .map(group => ({x:group.position.x, z:group.position.z, radius:group === castleGroup ? 5 : 1.8}))
    const freeGround = (type:BuilderType, point:THREE.Vector3) => {
      const radius = (name:string) => ['bannerpost','lantern','campfire'].includes(name) ? .7 : 1.8
      const size = radius(type)
      const free = (x:number,z:number) =>
        !fixedSites.some(site => (site.x-x)**2 + (site.z-z)**2 < (site.radius+size)**2) &&
        !placedMonuments.some(site => site.type !== type && (site.x-x)**2 + (site.z-z)**2 < (radius(site.type)+size)**2)
      if (free(point.x,point.z)) return point
      for (let r=.5;r<=18;r+=.5) for (let i=0;i<24;i++) {
        const x=point.x+r*Math.cos(i*Math.PI/12), z=point.z+r*Math.sin(i*Math.PI/12)
        if (free(x,z)) return point.set(x,terrainHeight(x,z)-.04,z)
      }
      return point
    }
    const raycaster=new THREE.Raycaster()
    let activeBuilderType:BuilderType|null=null
    let dragPreview:THREE.Group|null=null
    let dragPreviewType:BuilderType|null=null
    const clearDragPreview=()=>{if(!dragPreview)return;island.remove(dragPreview);dragPreview.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>material.dispose())}});dragPreview=null;dragPreviewType=null}
    const showDragPreview=(type:BuilderType,point:THREE.Vector3)=>{if(dragPreviewType!==type){clearDragPreview();dragPreview=placeBuilderMonument(type,point,true);dragPreviewType=type}else if(dragPreview)dragPreview.position.copy(point)}
    const trackBuilderDragStart=(event:DragEvent)=>{const type=event.dataTransfer?.getData('application/x-skirmish-monument');activeBuilderType=type && canPlaceBuilderType(type)?type:null}
    const trackExplicitBuilderDragStart=(event:Event)=>{const type=(event as CustomEvent<string>).detail;activeBuilderType=type && canPlaceBuilderType(type)?type:null}
    const endBuilderDrag=()=>{activeBuilderType=null;clearDragPreview()}
    window.addEventListener('dragstart',trackBuilderDragStart)
    window.addEventListener('skirmish-builder-drag-start',trackExplicitBuilderDragStart)
    window.addEventListener('dragend',endBuilderDrag)
    const saveBuilderMap=(event:Event)=>{
      const active = (event as CustomEvent<string>).detail
      saveBuilderMapForSession([...battleCore,...placedMonuments.map(item =>
        item.type === active ? {...item,active:true as const} : item)], decorBuilderItems.find(item => item.ward && item.type === active)?.type)
    }
    const chooseLandmark=(event:Event)=>{
      const type = (event as CustomEvent<string>).detail
      if(!canPlaceBuilderType(type)) return
      if(placedMonuments.some(item=>item.type===type)){
        window.dispatchEvent(new CustomEvent('skirmish-builder-monument-placed',{detail:type}))
        return
      }
      const angle = placedMonuments.length * 2.4
      const x = 9*Math.cos(angle), z = 9*Math.sin(angle)
      placeBuilderMonument(type,freeGround(type,new THREE.Vector3(x,terrainHeight(x,z)-.04,z)))
    }
    window.addEventListener('skirmish-builder-choose',chooseLandmark)
    const startBuilderEdit=()=>{
      // All placement targets must be on the ground before the first drag.
      arrival.finish()
      originalPositions=placedGroups.map(group=>group.position.clone());editStartIndex=placedMonuments.length;editStartPathCount=growingPaths.length;editStartCorePathCount=corePathCount
    }
    const cancelBuilderEdit=()=>{
      for(let index=placedGroups.length-1;index>=editStartIndex;index--){island.remove(placedGroups[index])}
      originalPositions.forEach((point,index)=>{
        placedGroups[index].position.copy(point)
        Object.assign(placedMonuments[index],{x:point.x,z:point.z})
      })
      placedGroups.splice(editStartIndex)
      placedMonuments.splice(editStartIndex)
      for (const {path,tufts} of growingPaths.splice(editStartPathCount)) {
        island.remove(path,...tufts)
        path.geometry.dispose()
        for (const tuft of tufts) tuft.traverse(node => {
          if (node instanceof THREE.Mesh) node.geometry.dispose()
        })
      }
      sun.shadow.needsUpdate = true
      corePathCount=editStartCorePathCount
    }
    window.addEventListener('skirmish-builder-edit-start',startBuilderEdit)
    window.addEventListener('skirmish-builder-edit-cancel',cancelBuilderEdit)
    window.addEventListener('skirmish-builder-map-save',saveBuilderMap)
    const resize = () => {
      const { width, height } = host.getBoundingClientRect()
      // The map mounts beneath the startup loading layer. On the first paint,
      // the parent can briefly report an incomplete size while the viewport is
      // settling (especially across external displays). Do not calculate an
      // orthographic frustum from that transient measurement.
      if (width < 2 || height < 2) return
      const aspect = width / height
      // Browser CSS width changes across Retina and external-monitor setups,
      // so do not use it as a proxy for device type. One roomy desktop framing
      // keeps the kingdom at the same readable scale on both displays.
      // Match the reference kingdom framing (pre-builder empty-field zoom-out).
      const halfHeight = 13.5
      // Matching the horizontal and vertical world-unit scale prevents a tall/stretchy look.
      camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect
      camera.top = halfHeight; camera.bottom = -halfHeight
      resolution.resize(width, height)
      camera.updateProjectionMatrix()
    }
    resize(); window.addEventListener('resize', resize)
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)
    // Recheck after the first layout and after the loading layer has had a
    // chance to settle, without relying on the user to resize the window.
    const firstLayoutFrame = requestAnimationFrame(resize)
    const settledLayoutFrame = window.setTimeout(resize, 250)
    let pointerX = 0, pointerY = 0, yaw = Math.atan2(26,22), height = 28, frame = 0
    let focusX = 0, focusZ = 0, focusHeight = 28, focusZoom = 1
    let aimX = 0, aimZ = 0, aimZoom = 1
    const lookTarget = new THREE.Vector3()
    const lookMarker = new THREE.Group()
    lookMarker.visible = false
    const lookRing = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.2, 28), new THREE.MeshBasicMaterial({ color: 0xffe59b, side: THREE.DoubleSide }))
    lookRing.rotation.x = -Math.PI / 2
    lookRing.position.y = 0.4
    lookRing.renderOrder = 10
    lookMarker.add(lookRing)
    const lookArrow = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xffe59b }))
    lookArrow.rotation.x = Math.PI
    lookArrow.position.y = 6.2
    lookArrow.renderOrder = 10
    lookMarker.add(lookArrow)
    island.add(lookMarker)
    const onKingdomLook = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; z: number } | null>).detail
      if (!detail || typeof detail.x !== 'number' || typeof detail.z !== 'number') {
        focusX = 0
        focusZ = 0
        focusHeight = 28
        focusZoom = 1
        lookMarker.visible = false
        return
      }
      focusX = detail.x
      focusZ = detail.z
      focusHeight = 20
      focusZoom = 1.7
      lookMarker.visible = true
      lookMarker.position.set(detail.x, 0, detail.z)
    }
    window.addEventListener('skirmish-kingdom-look', onKingdomLook)
    const controlWorldPosition=new THREE.Vector3()
    const setControlVisibility=(control:MonumentControl,visible:boolean)=>{
      control.rotate.style.display=visible?'block':'none'
      control.remove.style.display=visible?'block':'none'
      if(!visible&&control.confirming){control.confirming=false;control.remove.textContent='×';control.remove.style.color='#e64b48';control.remove.style.fontSize='52px';control.remove.setAttribute('aria-label','×')}
    }
    const updateControlPositions=()=>{
      const rect=host.getBoundingClientRect()
      monumentControls.forEach(control=>{
        // Convert from the monument's local top point so the HTML controls
        // inherit the island's tiny animated rotation exactly like the model.
        control.monument.localToWorld(controlWorldPosition.set(0,control.height-.38,0)).project(camera)
        const left=(controlWorldPosition.x+1)*.5*rect.width
        const top=(-controlWorldPosition.y+1)*.5*rect.height
        control.rotate.style.left=`${left-28}px`;control.rotate.style.top=`${top}px`
        control.remove.style.left=`${left+28}px`;control.remove.style.top=`${top}px`
      })
    }

    const move = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      const nextPointerX = (event.clientX - rect.left) / rect.width - .5
      const nextPointerY = (event.clientY - rect.top) / rect.height - .5
      raycaster.setFromCamera(new THREE.Vector2(nextPointerX * 2, -nextPointerY * 2), camera)
      const hit = raycaster.intersectObject(countryside, false)[0]
      const point = hit ? island.worldToLocal(hit.point.clone()) : null
      let nearMonumentControl=false
      monumentControls.forEach(control=>{
        const groundDist=point?Math.hypot(point.x-control.x,point.z-control.z):Infinity
        control.monument.localToWorld(controlWorldPosition.set(0,control.height-.38,0)).project(camera)
        const controlScreenX=(controlWorldPosition.x+1)*.5*rect.width
        const controlScreenY=(-controlWorldPosition.y+1)*.5*rect.height
        // The controls sit above the model, so ground-distance alone creates a
        // dead gap while the cursor travels upward. Keep their whole on-screen
        // approach area alive as well.
        const controlDist=Math.hypot(event.clientX-rect.left-controlScreenX,event.clientY-rect.top-controlScreenY)
        const buttonHovered=control.rotate.matches(':hover')||control.remove.matches(':hover')
        nearMonumentControl ||= groundDist<5.5||controlDist<175||buttonHovered
        setControlVisibility(control,groundDist<5.5||controlDist<175||buttonHovered)
      })
      // Do not let the decorative cursor-parallax camera chase the cursor
      // while it is moving from a model up to its controls.
      if(!nearMonumentControl){pointerX=nextPointerX;pointerY=nextPointerY}
    }
    host.addEventListener('pointermove', move)

    const hideRotationButtons = () => {
      monumentControls.forEach(control=>setControlVisibility(control,false))
    }
    host.addEventListener('pointerleave', hideRotationButtons)

    const allowBuilderDrop=(event:DragEvent)=>{event.preventDefault();if(!event.dataTransfer)return;event.dataTransfer.dropEffect='copy';const type=(activeBuilderType||event.dataTransfer.getData('application/x-skirmish-monument')) as BuilderType;if(!builderTypes.includes(type))return;const rect=host.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height*2-1)),camera);const hit=raycaster.intersectObject(countryside,false)[0];if(!hit)return;const point=island.worldToLocal(hit.point.clone());showDragPreview(type,freeGround(type,point))}
    const dropBuilderMonument=(event:DragEvent)=>{event.preventDefault();if(!event.dataTransfer)return;const type=(activeBuilderType||event.dataTransfer.getData('application/x-skirmish-monument')) as BuilderType;if(!canPlaceBuilderType(type)){clearDragPreview();return}if(type==='house'&&coreBuildingCounts.house>=6){clearDragPreview();activeBuilderType=null;return}if(type.startsWith('station')&&coreBuildingCounts.station>=6){clearDragPreview();activeBuilderType=null;return}const rect=host.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height*2-1)),camera);const hit=raycaster.intersectObject(countryside,false)[0];if(!hit){clearDragPreview();return}const point=island.worldToLocal(hit.point.clone());clearDragPreview();placeBuilderMonument(type,freeGround(type,point));activeBuilderType=null}
    host.addEventListener('dragover',allowBuilderDrop)
    host.addEventListener('drop',dropBuilderMonument)
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const traffic = mountKingdomLife(island, {
      heightAt: (x,z) => terrainHeight(x,z)+.08,
      roadX: z => .42*Math.sin((z-5)*.25),
      isPassable: (x,z,side) => side===1 && z>=6 && z<=29,
      reducedMotion,
    })
    let arrivalSeen=false
    try {arrivalSeen=sessionStorage.getItem(LOBBY_ARRIVAL_KEY)==='1'} catch { /* Still show the arrival once on this mounted lobby. */ }
    // Only fixed paths can merge. Builder paths still grow and can be undone.
    const settlePaths = () => {
      const originals: THREE.Mesh[] = []
      for (const part of staticPaths) {
        part.removeFromParent()
        if (part instanceof THREE.Mesh) originals.push(part)
        else {
          part.updateMatrix()
          for (const blade of part.children) {
            if (blade instanceof THREE.Mesh) {
              blade.applyMatrix4(part.matrix)
              originals.push(blade)
            }
          }
        }
      }
      staticPaths.length = 0
      scenery.add(...originals)
      batchKeep(scenery)
      originals.forEach(mesh => { if (!mesh.parent) mesh.geometry.dispose() })
      island.add(scenery)
    }
    if (arrivalSeen) settlePaths()
    else afterArrival.push(settlePaths)
    const arrival=createLobbyArrival(island,countryside,hexGround,arrivalSeen,()=>{
      afterArrival.splice(0).forEach(settle => settle())
      try {sessionStorage.setItem(LOBBY_ARRIVAL_KEY,'1')} catch { /* Storage may be unavailable. */ }
    })
    const finishArrival=()=>{if(arrival.running)arrival.finish()}
    host.addEventListener('pointerdown',finishArrival)
    const debugLobby={renderer,scene,camera,hexGround,arrival,animals,focus:(x:number,z:number,zoom=2.8)=>{focusX=x;focusZ=z;focusZoom=zoom;focusHeight=22}}
    if(import.meta.env.DEV)(window as any).__debugLobby=debugLobby
    let lastShadow = 0, sceneryDelta = 0, lastWork = 0
    let lastTime=performance.now()*.001
    const animate = (timestamp: number) => {
      frame=requestAnimationFrame(animate)
      const time=performance.now()*.001,dt=Math.min(.05,Math.max(0,time-lastTime));lastTime=time
      if (host.hidden || document.hidden) return
      resolution.frame(timestamp, lastWork)
      arrival.update(dt,isRevealed(),reducedMotion)
      if (arrival.complete) {
        if (sun.shadow.autoUpdate || time - lastShadow >= 1 / resolution.quality.shadowHz) {
          lastShadow = time
          sun.shadow.autoUpdate = false
          sun.shadow.needsUpdate = true
        }
        sceneryDelta += dt
        if (sceneryDelta >= 1 / resolution.quality.sceneryHz - .001) {
          forest.update(time,reducedMotion)
          traffic.update(time,sceneryDelta)
          sceneryDelta = 0
        }
      }
      const stage = arrival.state.stage
      if (host.dataset.arrival !== stage) host.dataset.arrival = stage
      const blend = cameraBlend(.055, dt)
      aimX+=(focusX-aimX)*blend;aimZ+=(focusZ-aimZ)*blend;aimZoom+=(focusZoom-aimZoom)*blend
      yaw+=((Math.atan2(26,22)+(lookMarker.visible?0:pointerX*.6))-yaw)*blend
      height+=((focusHeight-(lookMarker.visible?0:pointerY*7))-height)*blend
      island.rotation.y=reducedMotion?0:Math.sin(time*.16)*.008
      lookTarget.set(aimX,.7,aimZ);island.localToWorld(lookTarget)
      camera.zoom=aimZoom;camera.updateProjectionMatrix();camera.position.set(lookTarget.x+Math.cos(yaw)*34,height,lookTarget.z+Math.sin(yaw)*34);camera.lookAt(lookTarget)
      if(lookMarker.visible)lookArrow.position.y=6.2+Math.sin(time*3)*.45
      updateControlPositions()
      if (!reducedMotion) waveStandard(flag.geometry, time)
      campfireFlames.forEach((flame,index)=>{const pulse=1+Math.sin(time*7+index)*.1;flame.scale.set(pulse,1+Math.sin(time*8+index)*.13,pulse)})
      campfireSmoke.forEach(smoke=>{const life=(time*.19+smoke.phase)%1,scale=.55+life*.95;smoke.puff.position.set(Math.sin(time*1.3+smoke.phase*9)*.18,1.45+life*3.9,Math.cos(time*1.1+smoke.phase*7)*.16);smoke.puff.scale.setScalar(scale);smoke.puff.rotation.y=time+smoke.phase*8;smoke.material.opacity=(1-life)*.3})
      animals.forEach(animal=>animal.actor.update(arrival.complete?dt:0,time,animal.cx,animal.cz,animal.radius))
      if (!reducedMotion) for (const group of placedGroups) {
        if (group.parent && group.visible && group.userData.mill) group.userData.mill.rotation.z=time*.8
      }
      windmillRotors.forEach((rotor,index)=>{rotor.rotation.z=time*(.75+index*.15)})
      birds.forEach(bird=>{
        bird.group.visible=arrival.complete
        const travel=(time*bird.speed+bird.phase)%1,x=bird.startX+travel*130,z=bird.startZ+Math.sin(time*.32+bird.phase)*2.1
        const dx=130*bird.speed,dz=2.1*.32*Math.cos(time*.32+bird.phase)
        bird.group.position.set(x,bird.altitude+Math.sin(time*1.1+bird.phase)*.22,z);bird.group.rotation.y=Math.atan2(-dz,dx)
        bird.actor.update(time,Math.sin(time*.32+bird.phase)*.13,Math.cos(time*1.1+bird.phase)*.025)
      })
      for (const {path,started} of growingPaths) {
        const geometry = path.geometry
        const total = geometry.index!.count
        if (geometry.drawRange.count < total) {
          const segments = Math.floor((time-started)*34)+1
          geometry.setDrawRange(0, reducedMotion ? total : Math.min(total,segments*6))
        }
      }
      renderer.render(scene,camera)
      if (onFirstFrame) {
        onFirstFrame()
        onFirstFrame = undefined
      }
      lastWork = performance.now() * .001 - time
    }
    // Link village shaders in parallel before the first draw waits on them.
    const begin = () => {
      if (disposed) return
      lastTime = performance.now() * .001
      frame = requestAnimationFrame(animate)
    }
    const compiled = renderer.compileAsync(scene, camera).then(begin, begin)
    return () => {
      disposed = true
      cancelAnimationFrame(frame); cancelAnimationFrame(firstLayoutFrame); window.clearTimeout(settledLayoutFrame); resizeObserver.disconnect(); window.removeEventListener('resize', resize);window.removeEventListener('dragstart',trackBuilderDragStart);window.removeEventListener('skirmish-builder-drag-start',trackExplicitBuilderDragStart);window.removeEventListener('dragend',endBuilderDrag);window.removeEventListener('skirmish-builder-edit-start',startBuilderEdit);window.removeEventListener('skirmish-builder-edit-cancel',cancelBuilderEdit);window.removeEventListener('skirmish-builder-choose',chooseLandmark);window.removeEventListener('skirmish-builder-map-save',saveBuilderMap);host.removeEventListener('pointerdown',finishArrival);if(import.meta.env.DEV&&(window as any).__debugLobby===debugLobby)delete (window as any).__debugLobby;window.removeEventListener('skirmish-kingdom-look',onKingdomLook);clearDragPreview(); host.removeEventListener('pointermove', move);host.removeEventListener('pointerleave',hideRotationButtons); host.removeEventListener('dragover',allowBuilderDrop);host.removeEventListener('drop',dropBuilderMonument); controlLayer.remove();host.removeChild(renderer.domElement)
      // Three polls material programs until compilation settles, even after a quick exit.
      void compiled.then(() => {
        forest.dispose()
        traffic.dispose()
        settledModels.forEach(layer => layer.traverse(node => {
          if (node instanceof THREE.InstancedMesh) node.dispose()
        }))
        sources.forEach(disposeSource)
        disposeVillageProp(scenery)
        track.dispose()
        turf.dispose()
        normal.dispose()
        arrival.dispose();hexGround.dispose();birds.forEach(bird=>bird.actor.dispose());animals.forEach(animal=>animal.actor.dispose());villageProps.forEach(disposeVillageProp);
        renderer.dispose()
      })
    }
}

export const ClashVillageMap = ({ revealed = true, paused = false, onFirstFrame }: { revealed?: boolean; paused?: boolean; onFirstFrame?: () => void }) => {
  const mountRef = useRef<HTMLDivElement>(null)
  const revealedRef = useRef(revealed)
  revealedRef.current = revealed
  const dispose = useRef<(() => void) | null>(null)

  // Direct battle entries can skip building the entire village until the first visit.
  useEffect(() => {
    const host = mountRef.current
    if (host && !paused && !dispose.current) {
      dispose.current = mountClashVillageScene(host, () => revealedRef.current, onFirstFrame)
    }
  }, [paused, onFirstFrame])

  useEffect(() => () => {
    dispose.current?.()
    dispose.current = null
  }, [])

  return <div ref={mountRef} className="clash-village-map" hidden={paused} />
}
