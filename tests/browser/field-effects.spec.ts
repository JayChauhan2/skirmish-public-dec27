import {test,expect} from "@playwright/test";
import {fieldAdvice} from "../../server/soverin/field-events";

test("field effects render on the battlefield and dispose between incidents", async({page},info)=>{
  test.setTimeout(100000);
  await page.addInitScript(()=>{
    Reflect.set(window,"__testCourtCommands",true);
    localStorage.setItem("skirmish.guide.done.v1","1");
  });
  await page.goto("/#ruby");
  await expect.poll(()=>page.evaluate(()=>typeof (window as any).__debugSupplyState),{timeout:20000}).toBe("function");
  await expect(page.getByRole("button",{name:"END TURN",exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText("Preparing the battlefield",{exact:false})).toBeHidden({timeout:30000});
  const landscape=()=>page.evaluate(()=>{
    const scene=(window as any).__debugScene;
    let tree:any;
    scene.traverse((node:any)=>{if(!tree && node.name.endsWith("-crowns") && node.count) tree=node});
    const grass=scene.getObjectByName("kingdom-turf");
    return {
      blue:tree.instanceColor.array[2],
      branches:scene.getObjectByName("kingdom-regional").geometry.attributes.color.array
        .reduce((sum:number,c:number)=>sum+c,0),
      bend:grass.instanceMatrix.array[4],
      outside:scene.getObjectByName("kingdom-life").getObjectByName("traveler-shade").count,
    };
  });
  await expect.poll(async()=>(await landscape()).outside).toBeGreaterThan(0);
  const dry=await landscape();
  for(const kind of Object.keys(fieldAdvice)){
    await page.evaluate(kind=>(window as any).__previewField({
      kind,target:kind==="Saboteurs"?"P-G":"P-A",turn:1,
      link:kind==="Signal fires"?"P-B":undefined,
      sponsor:["Escort","Raiders","Rescue","Volunteers","Saboteurs","Signal fires"].includes(kind)?"Duke Bramble":undefined,
    }),kind);
    await expect(page.locator(".ruby-field-warning")).toContainText(kind);
    await expect.poll(()=>page.evaluate(()=>{
      const fronts=(window as any).__debugScene.children.filter((m:any)=>m.name.startsWith("field-front-"));
      return fronts.flatMap((m:any)=>m.children).filter((m:any)=>m.name==="valley-front" &&
        m.instanceMatrix.array.every(Number.isFinite)).length;
    })).toBe(1);
    // Let the light reach its new level before recording the wide shot.
    await page.waitForTimeout(1500);
    if(kind==="Blizzard" || kind==="Sandstorm"){
      const during=await landscape();
      expect(during.outside).toBe(0);
      expect(during.bend).toBeGreaterThan(0);
      if(kind==="Blizzard"){
        expect(during.blue).toBeGreaterThan(dry.blue);
        expect(during.branches).toBeGreaterThan(dry.branches);
      }
    }
    if(kind==="Dragon" || kind==="Rescue" || kind==="Escort" || kind==="Raiders"){
      const name=kind==="Dragon"?"winged-dragon":"field-walker-Tunic";
      expect(await page.evaluate(name=>!!(window as any).__debugScene.getObjectByName(name),name)).toBe(true);
    }
    await page.screenshot({path:info.outputPath(kind+".png")});
    await page.evaluate(()=>(window as any).__previewField());
    await expect.poll(()=>page.evaluate(()=>(window as any).__debugScene.children
      .some((m:any)=>m.name.startsWith("field-front-")))).toBe(false);
    if(["Blizzard","Sandstorm","Dragon","Wildfire","Flash flood"].includes(kind)){
      await expect.poll(async()=>{
        const cleared=await landscape();
        return cleared.outside>0 && cleared.blue===dry.blue && cleared.branches===dry.branches && cleared.bend===0;
      }).toBe(true);
      await page.waitForTimeout(400);
    }
  }

  await page.evaluate(()=>{
    const game=window as any;
    game.__previewField({kind:"Blizzard",target:"P-A",turn:1});
    const site=game.__debugGetBuildings().find((b:any)=>b.kind==="outpost" && b.owner==="player");
    game.__debugSelectBuilding(site.id,"player");
  });
  const toolbar=page.locator(".ruby-selection-toolbar");
  await expect(toolbar).toBeVisible();
  await page.waitForTimeout(1500);
  const drift=await toolbar.evaluate(async bar=>{
    const start=bar.getBoundingClientRect();
    let max=0;
    for(let i=0;i<48;i++){
      await new Promise(requestAnimationFrame);
      const box=bar.getBoundingClientRect();
      max=Math.max(max,Math.hypot(box.x-start.x,box.y-start.y));
    }
    return max;
  });
  expect(drift).toBeLessThan(1);
  await page.screenshot({path:info.outputPath("selected-outpost.png")});
});

test("a raid records the actual garrison change once when the round closes",async({page})=>{
  test.setTimeout(60000);
  await page.addInitScript(()=>{
    Reflect.set(window,"__testCourtCommands",true);
    localStorage.setItem("skirmish.guide.done.v1","1");
  });
  await page.route("**/api/queen-think",route=>route.fulfill({json:{reply:"Your move.",action:"wait"}}));
  await page.goto("/#ruby");
  const end=page.getByRole("button",{name:"END TURN",exact:true});
  await expect(end).toBeVisible({timeout:30000});
  await expect(page.getByText("Preparing the battlefield",{exact:false})).toBeHidden({timeout:30000});
  await page.evaluate(()=>{
    const game=window as any;
    game.__debugSetQueenPotions([]);
    game.__debugScene.traverse(({userData:site}:any)=>{
      if(site.monumentId==="P-A") Object.assign(site,{troops:3,roster:Array(3).fill("pikeman")});
    });
    game.__previewField({kind:"Raiders",target:"P-A",turn:0,formation:203,sponsor:"Duke Bramble"});
  });
  await expect(page.locator(".ruby-field-warning")).toContainText("Raiders");
  await end.click();
  await expect.poll(()=>page.evaluate(()=>{
    const {incidents,sites}=(window as any).__debugSupplyState();
    return {results:incidents.filter((e:any)=>e.result).map((e:any)=>e.result),
      troops:sites.find((s:any)=>s.id==="P-A").troops};
  }),{timeout:20000}).toMatchObject({results:[{turn:1,owner:"player",before:3,after:2,delta:-1}],troops:2});
});

test("a last-round truce stands down a raid through impact",async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));
  const {openCourt}=await import("./openCourt");
  const {court,click}=await openCourt(page,"Empress Ruby");
  await page.evaluate(()=>{
    const game=window as any;
    game.__debugSetQueenPotions([]);
    game.__debugScene.traverse(({userData:site}:any)=>{
      if(site.monumentId==="P-A") Object.assign(site,{troops:3,roster:Array(3).fill("pikeman")});
    });
    game.__previewField({kind:"Raiders",target:"P-A",turn:0,formation:203,sponsor:"Duke Bramble"});
  });
  await click("Propose a truce");
  await court.locator("select").selectOption("1");
  await click("Send terms");
  await page.getByRole("button",{name:"ACCEPT TRUCE"}).click({timeout:10000});
  if(await court.locator(".ruby-chat-title[aria-expanded=true]").isVisible()) await court.locator(".ruby-chat-title").click();
  await expect(page.locator(".ruby-field-warning")).toContainText("The truce holds.");
  await expect.poll(()=>page.evaluate(()=>(window as any).__debugScene.getObjectByName("field-front-Raiders")?.visible)).toBe(false);
  await click("END TURN");
  await expect.poll(()=>page.evaluate(()=>(window as any).__debugSupplyState().incidents[0]?.result),{timeout:20000})
    .toMatchObject({turn:1,owner:"player",before:3,after:3,delta:0});
});
