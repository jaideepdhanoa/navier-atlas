import {test,expect} from '@playwright/test';
const shot=async(page,name)=>{
  if(process.env.SNAP_DIR)await page.screenshot({path:process.env.SNAP_DIR+'/'+name+'.png'});
};
for(const [name,width,height] of [['desktop',1440,900],['phone',390,844]]){
  test(name+' market navigation, transfer model, share URLs and responsive fit',async({page})=>{
    if(process.env.MAP_ASSET_FIXTURE)await (await import(process.env.MAP_ASSET_FIXTURE)).replay(page);
    await page.setViewportSize({width,height});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&errors.length<5)errors.push(m.text().slice(0,140))});
    try{
      await page.goto('/',{waitUntil:'domcontentloaded'});
      await expect(page.locator('h1')).toHaveText('Global atlas');
      if(process.env.REAL_MAP)await expect(page.locator('#map')).toHaveAttribute('data-idle','true',{timeout:30000});
      await shot(page,name+'-global');
      const search=page.locator('#search');
      await search.fill('UAE');
      await expect(page.locator('#match0')).toContainText('United Arab Emirates');
      await search.press('Enter');
      await expect(page.locator('h1')).toHaveText('United Arab Emirates');
      await expect(page.locator('#side .row')).toHaveCount(5);
      await search.fill('Dubai');
      await expect(page.locator('#match0 span')).toHaveText('Dubai');
      await search.press('Enter');
      await expect(page.locator('h1')).toHaveText('Dubai');
      await expect(page.locator('.summary')).toContainText('29/45');
      await expect(page.locator('.line')).toHaveCount(6);
      await expect(page.locator('#stage')).toBeVisible();
      const side=await page.locator('#panel').boundingBox(),stage=await page.locator('#stage').boundingBox();
      expect(width<820?stage.y+stage.height<=side.y+1:side.x+side.width<=stage.x+1).toBeTruthy();
      expect(await page.locator('body').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBeTruthy();
      if(process.env.REAL_MAP){
        await expect(page.locator('#map canvas')).toBeVisible({timeout:12000});
        await expect(page.locator('#map')).toHaveAttribute('data-tiles','loaded',{timeout:25000});
        await expect(page.locator('#map')).toHaveAttribute('data-idle','true',{timeout:30000});
      }
      if(process.env.REAL_MAP){
        const labels=page.locator('#mapLabels button');
        expect(await labels.count()).toBeGreaterThanOrEqual(8);
        for(const label of await labels.all()){
          const b=await label.boundingBox();
          expect(b.x>=stage.x&&b.x+b.width<=stage.x+stage.width&&b.y>=stage.y&&b.y+b.height<=stage.y+stage.height).toBeTruthy();
        }
      }
      await shot(page,name+'-dubai');
      await page.getByRole('button',{name:'Palm Jumeirah',exact:true}).click();
      await expect(page).toHaveURL(/focus=palm/);
      await expect(page.locator('#mapTitle')).toContainText('Palm Jumeirah');
      await expect(page.locator('#key')).toContainText('Clearance unverified');
      await expect(page.locator('#side .risk')).toContainText('west bridge');
      if(process.env.REAL_MAP){
        await expect(page.locator('#map')).toHaveAttribute('data-idle','true',{timeout:40000});
        await expect(page.locator('#mapLabels')).toContainText('Atlantis');
      }
      await shot(page,name+'-palm');
      await page.getByRole('button',{name:'All Dubai',exact:true}).click();
      await page.getByRole('button',{name:'Inspect Floating Bridge gap →',exact:true}).click();
      await expect(page).toHaveURL(/focus=bridge/);
      await expect(page.locator('#side')).toContainText('Two services have a gap');
      if(process.env.REAL_MAP)await expect(page.locator('#map')).toHaveAttribute('data-idle','true',{timeout:40000});
      await shot(page,name+'-bridge');
      await page.getByRole('button',{name:'All Dubai',exact:true}).click();
      await page.locator('select[data-change=from]').selectOption('bluewaters');
      await page.locator('select[data-change=to]').selectOption('festival-city');
      await expect(page.locator('.detail')).toContainText('No permitted journey');
      await page.locator('select[data-change=design]').selectOption('transfer');
      await expect(page.locator('.summary')).toContainText('41/45');
      await expect(page.locator('.detail')).toContainText('Floating Bridge');
      await page.locator('select[data-change=design]').selectOption('through');
      await expect(page.locator('.detail')).toContainText('Timing under review');
      await expect(page.locator('.line')).toHaveCount(5);
      await page.reload();
      await expect(page.locator('.summary')).toContainText('45/45');
      await expect(page.locator('.detail')).toContainText('1 change');
      await page.locator('#present').click();await expect(page.locator('aside')).toBeHidden();
      await page.keyboard.press('Escape');await expect(page.locator('aside')).toBeVisible();
      await page.locator('.line').filter({hasText:'Palm & Harbour'}).click();
      await expect(page.locator('.station')).toHaveCount(3);
      await expect(page.locator('.detail .risk')).toContainText('clearance unverified');
      await page.locator('.station').first().click();
      await expect(page.locator('[aria-label="Close stop"]')).toBeVisible();
      await page.getByRole('button',{name:'Research',exact:true}).click();
      await expect(page.locator('#side')).toContainText('Research inventory');
      await page.getByRole('button',{name:'Expansion',exact:true}).click();
      await expect(page.locator('#side')).toContainText('16 of 53');
      await expect(page.locator('#side .row')).toHaveCount(16);
      await page.locator('[data-go*="rn-af9d261fd724"]').first().click();
      await expect(page.locator('.detail')).toContainText('boarding location unconfirmed');
      await page.getByRole('button',{name:'Clear route',exact:true}).click();
      const port=page.locator('select[data-change=port]');
      await port.selectOption({label:'Mina Rashid · 4 links'});
      await expect(page.locator('#side .row')).toHaveCount(4);
      await expect(page).toHaveURL(/port=/);
      await port.selectOption('');
      await expect(page.locator('#side .row')).toHaveCount(16);
      await page.getByRole('button',{name:'Research',exact:true}).click();
      await page.locator('select[data-change=review]').selectOption('coast');
      await expect(page.locator('[data-go*="rn-342ac0379f02"]')).toHaveCount(1);
      await expect(page.locator('#side .row[data-go*="route="]')).toHaveCount(37);
      await page.locator('[data-go*="rn-42aa1791bb60"]').first().click();
      await expect(page.locator('.detail')).toContainText('No nearby checked water approach');
      for(const [city,stop,km] of [['abu-dhabi','lulu','1.71'],['ras-al-khaimah','qawasim-1','1.26']]){
        await page.goto('/city/'+city+'-uae?stop='+stop,{waitUntil:'domcontentloaded'});
        await expect(page.locator('.detail')).toContainText(km+' km from the source point');
      }
      await page.goto('/city/curacao-curacao?view=research&review=locations&route=rn-aefa1c104456',{waitUntil:'domcontentloaded'});
      await expect(page.locator('.detail')).toContainText('Piscadera Bay');
      await expect(page.locator('.detail')).toContainText('No water path has been verified');
      await expect(page.locator('.detail')).not.toContainText('nmi');
      await expect(page.locator('select[data-change=review]')).toHaveValue('locations');
      await expect(page.locator('#side .row[data-go*="route="]')).toHaveCount(1);
      await page.goto('/city/balestrand-norway?view=research&review=locations&route=rn-3662cf99068b',{waitUntil:'domcontentloaded'});
      await expect(page.locator('.detail')).toContainText('Flåm Ferry Terminal');
      if(process.env.REAL_MAP){
        await expect(page.locator('#mapLabels button')).toHaveCount(2,{timeout:30000});
        await page.locator('#mapLabels button').filter({hasText:'Flåm'}).click();
        await expect(page).toHaveURL(/city\/flam-norway.*dock=/);
        await expect(page.locator('.detail')).toContainText('Recorded location');
      }
      await search.fill('Bay Area');await search.press('Enter');
      await expect(page.locator('h1')).toContainText('San Francisco');
      await page.getByRole('button',{name:'At launch'}).click();
      const early=await page.locator('.summary').textContent();
      await page.getByRole('button',{name:'Full network'}).click();
      await expect(page.locator('.summary')).not.toHaveText(early);
      if(process.env.REAL_MAP)expect(errors).toEqual([]);
    }finally{
      await shot(page,name+'-last');
      if(errors.length)console.log(errors);
    }
  });

  test(name+' continuous journeys, coastal evidence and seasonal station links',async({page})=>{
    if(process.env.MAP_ASSET_FIXTURE)await (await import(process.env.MAP_ASSET_FIXTURE)).replay(page);
    await page.setViewportSize({width,height});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const visit=path=>page.goto(path,{waitUntil:'domcontentloaded'});
    const button=name=>page.getByRole('button',{name,exact:true});
    const detail=page.locator('#side .detail');
    const dubai='/city/dubai-uae';

    await visit(dubai+'?from=business-bay&to=mina-rashid');
    await expect(button('Continuous path')).toHaveAttribute('aria-pressed','true');
    await expect(detail).toContainText('Avoids the Floating Bridge gap');
    await expect(detail).toContainText('Timing under review');
    await expect(detail).toContainText('2 changes');
    await expect(detail.locator('.leg')).toHaveCount(3);
    await expect(detail).toContainText('Bluewaters');
    await expect(detail).toContainText('Atlantis');
    await button('With gap').click();
    await expect(page).toHaveURL(/journey=proposal/);
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(button('With gap')).toHaveAttribute('aria-pressed','true');
    await expect(detail.locator('.leg')).toHaveCount(1);
    await expect(detail).toContainText('Floating Bridge');
    await expect(detail).toContainText('Timing under review');
    await expect(button('Inspect Floating Bridge →')).toBeVisible();
    await button('Continuous path').click();
    await expect(page).not.toHaveURL(/journey=proposal/);
    await expect(detail.locator('.leg')).toHaveCount(3);

    const coast=dubai+'?view=research&review=coast';
    const rows=page.locator('#side .row[data-go*="route="]');
    const record=id=>page.locator('#side .row[data-go*="route='+id+'"]');
    await visit(coast);
    await expect(page.locator('.inventory-counts strong').first()).toHaveText('37');
    await expect(rows).toHaveCount(37);
    const reasons=page.locator('.reasons .reason');
    await expect(reasons).toHaveCount(4);
    for(const [label,count] of [['Water approach',29],['Palm bridges',4],['Other bridges',1],['Distance',3]]){
      await expect(reasons.filter({hasText:label}).locator('b')).toHaveText(String(count));
    }
    await reasons.filter({hasText:'Palm bridges'}).click();
    await expect(rows).toHaveCount(4);
    const noPins=record('rn-e437a388ec3c');
    await expect(noPins).not.toContainText('nmi');
    await noPins.click();
    await expect(detail).toContainText('No public endpoint pins');
    await expect(detail).toContainText('Direct path withheld');
    await expect(detail).not.toContainText(/nmi|model fare/i);
    await expect(page.locator('#key')).toContainText('No public endpoints');
    await expect(page.locator('#mapLabels button')).toHaveCount(0);
    await expect(page.locator('#side .row[data-go*="dock="]')).toHaveCount(0);

    await record('rn-842804312dbf').click();
    await expect(detail).toContainText('Change at Dubai Harbour');
    await expect(detail).toContainText('Direct path withheld');
    await button('View the one-change journey →').click();
    await expect(page.locator('select[data-change=from]')).toHaveValue('atlantis');
    await expect(page.locator('select[data-change=to]')).toHaveValue('world-islands');
    await expect(detail).toContainText('1 change');
    await expect(detail).toContainText('clearance unverified');
    await expect(detail.locator('.leg')).toHaveCount(2);

    await visit(coast+'&route=rn-6f36bd0bce18');
    await expect(detail).toContainText('Two separate legs via Canal 1');
    await expect(detail).toContainText('No transfer or service is confirmed');
    await expect(detail.locator('.leg')).toHaveCount(0);
    await button('Compare screened legs →').click();
    await expect(page).toHaveURL(/alternate=study/);
    await expect(detail.locator('.leg')).toHaveCount(2);
    await expect(detail).toContainText('Direct path withheld');
    await expect(detail).not.toContainText(/nmi|model fare/i);
    await expect(page.locator('#key')).toContainText('Second candidate');
    await button('Hide study paths').click();
    await expect(detail.locator('.leg')).toHaveCount(0);
    await expect(page).not.toHaveURL(/alternate=study/);

    // A saved link can predate the seasonal query parameter.
    await visit('/city/new-york-harbor-usa?stop=montauk');
    await expect(detail.locator('strong')).toHaveText('Montauk');
    await expect(detail).toContainText('East End Seasonal');
    await expect(page.locator('.chip')).toContainText('✓ Seasonal lines');
    await page.locator('.chip').click();
    await expect(detail).toHaveCount(0);
    await page.locator('#search').fill('Montauk');
    await page.locator('#matches .option').filter({hasText:'Seasonal'}).first().click();
    await expect(page).toHaveURL(/season=on/);
    await expect(detail.locator('strong')).toHaveText('Montauk');
    expect(errors).toEqual([]);
  });
}
