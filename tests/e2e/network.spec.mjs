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
      await page.locator('select[data-change=from]').selectOption('bluewaters');
      await page.locator('select[data-change=to]').selectOption('festival-city');
      await expect(page.locator('.detail')).toContainText('No permitted journey');
      await page.locator('select[data-change=design]').selectOption('transfer');
      await expect(page.locator('.summary')).toContainText('41/45');
      await expect(page.locator('.detail')).toContainText('67 min');
      await page.locator('select[data-change=design]').selectOption('through');
      await expect(page.locator('.detail')).toContainText('59 min');
      await expect(page.locator('.line')).toHaveCount(5);
      await page.reload();
      await expect(page.locator('.summary')).toContainText('45/45');
      await expect(page.locator('.detail')).toContainText('1 change');
      await page.locator('#present').click();await expect(page.locator('aside')).toBeHidden();
      await page.keyboard.press('Escape');await expect(page.locator('aside')).toBeVisible();
      await page.locator('.line').filter({hasText:'Palm & Harbour'}).click();
      await expect(page.locator('.station')).toHaveCount(3);
      await page.locator('.station').first().click();
      await expect(page.locator('[aria-label="Close stop"]')).toBeVisible();
      await page.getByRole('button',{name:'Research',exact:true}).click();
      await expect(page.locator('#side')).toContainText('Research inventory');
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
}
