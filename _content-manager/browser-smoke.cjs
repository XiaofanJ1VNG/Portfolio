'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{createServer}=require('./server.cjs');
const {createFixture,VIDEO}=require('./test-fixture.cjs');
(async()=>{const root=createFixture(),{server}=createServer(root,{port:0});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true});
 try{const base='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1450,height:900}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base);await page.getByRole('button',{name:/Fixture rich project/i}).waitFor();await page.getByRole('button',{name:/Fixture rich project/i}).click();
 await page.getByLabel('Title',{exact:true}).fill('Browser-only preview test');
 await page.getByLabel('Search or add category or tag').fill('Browser Tag');await page.getByLabel('Search or add category or tag').press('Enter');await page.locator('.tag-chip').filter({hasText:'Browser Tag'}).waitFor();
 await page.locator('.document-text').first().fill('Browser rich body');
 await page.getByLabel('Insert content',{exact:true}).selectOption('heading1');await page.getByLabel('Heading 1',{exact:true}).fill('Browser Heading One');
 await page.getByLabel('Insert content',{exact:true}).selectOption('heading2');await page.getByLabel('Heading 2',{exact:true}).fill('Browser Heading Two');
 await page.getByLabel('Insert content',{exact:true}).selectOption('quote');await page.getByLabel('Quote',{exact:true}).fill('Browser Quote');
 const chooserPromise=page.waitForEvent('filechooser');await page.getByRole('button',{name:'+ Image',exact:true}).click();const chooser=await chooserPromise;await chooser.setFiles({name:'browser.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT1sAAAAASUVORK5CYII=','base64')});await page.locator('.document-media img').waitFor();await page.getByLabel('Media caption',{exact:true}).first().fill('Browser image caption');
 await page.getByLabel('Insert content',{exact:true}).selectOption('video');await page.getByLabel('Local video path (optional)',{exact:true}).fill(VIDEO);await page.getByLabel('Media caption',{exact:true}).last().fill('Browser video caption');
 const previewPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const preview=await previewPromise;preview.on('pageerror',error=>errors.push(error.message));await preview.waitForURL(/index\.html#project\/fixture-rich-project/);await preview.getByRole('heading',{name:'Browser-only preview test'}).waitFor();await preview.getByText('Browser rich body',{exact:true}).waitFor();const richBody=preview.locator('.project-rich-body');await richBody.locator('h1').waitFor();await richBody.locator('h2').waitFor();assert.equal(await richBody.locator('blockquote').textContent(),'Browser Quote');assert.equal(await richBody.locator('figcaption').first().textContent(),'Browser image caption');assert.equal(await richBody.locator('video').getAttribute('src'),VIDEO);await richBody.getByText('Browser video caption',{exact:true}).waitFor();const sizes=await richBody.evaluate(el=>['h1','h2','p'].map(tag=>parseFloat(getComputedStyle(el.querySelector(tag)).fontSize)));assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2],sizes.join(','));
 await page.locator('[data-panel="now"]').click();await page.getByLabel('Heading',{exact:true}).waitFor();assert.equal(await page.getByLabel('Section heading').count(),0);
 await page.locator('[data-panel="home"]').click();await page.getByLabel('Default What I Offer description').waitFor();assert.match(await page.getByLabel('Default What I Offer description').inputValue(),/I bring nine years/);
 const openPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const openPreview=await openPopup;await openPreview.waitForURL(/index\.html#home/);
 const bio=openPreview.locator('.home-bio-section');await bio.getByText('Fixture bio',{exact:true}).waitFor();assert.equal(await bio.locator('h2').textContent(),'Bio');assert.equal(await openPreview.locator('.home-portrait').count(),1);assert.equal(await openPreview.locator('.bring-section,.now-section').count(),0);
 const desktopPortrait=await bio.locator('.home-portrait').boundingBox(),desktopCopy=await bio.locator('.bio').boundingBox();assert.ok(desktopCopy.x>=desktopPortrait.x+desktopPortrait.width);
 const fallback=openPreview.locator('.role-throughline.active'),activeRole=openPreview.locator('.role-trigger.active');await fallback.getByText(/I bring nine years/).waitFor();assert.equal(await activeRole.count(),0);assert.equal(await openPreview.locator('.throughline-phase h2').textContent(),'What I Offer (Hover over each row for details)');
 const beforeHeight=(await openPreview.locator('.role-offering-stack').boundingBox()).height;
 await openPreview.getByRole('button',{name:'Curator',exact:true}).hover();await openPreview.locator('.role-offering-panel.active').getByText(/I develop concepts, programs and experiences, select and coordinate artists/).waitFor();assert.equal(await activeRole.evaluate(el=>getComputedStyle(el).textDecorationLine),'underline');assert.equal(await openPreview.locator('.role-offering-panel.active ul,.role-offering-panel.active li').count(),0);assert.equal((await openPreview.locator('.role-offering-stack').boundingBox()).height,beforeHeight);
 await openPreview.mouse.move(10,10);await fallback.waitFor();assert.equal(await activeRole.count(),0);
 await openPreview.getByRole('button',{name:'Curator',exact:true}).click();await openPreview.mouse.move(10,10);await fallback.waitFor();assert.equal(await activeRole.count(),0);
 await openPreview.getByRole('button',{name:'Event Producer',exact:true}).focus();await openPreview.locator('.role-offering-panel.active').getByText(/I develop concepts, programs and experiences, scout venues/).waitFor();await openPreview.keyboard.press('Escape');await fallback.waitFor();
 // Wide desktops should use the full viewport; retain the existing compact layout.
 const responsive=await browser.newPage({reducedMotion:'reduce'});
 for(const width of [320,390,768,1024,1440,1920,2560,3440]){
  await responsive.setViewportSize({width,height:900});
  for(const route of ['home','project/fixture-rich-project','curation','writing','music','cv']){
   await responsive.goto(base+'/preview/index.html#'+route);
   await responsive.locator('main .page-title').waitFor();
   if(route==='home'){
    const title=await responsive.locator('.home .page-title').evaluate(el=>{
     const previous=el.textContent;el.textContent='Amy Xiaofan Jiang';
     const range=document.createRange();range.selectNodeContents(el);
     const boxes=Array.from(range.getClientRects());const bounds=el.getBoundingClientRect();
     const result={lines:boxes.length,textWidth:boxes[0]?.width??0,width:bounds.width};
     el.textContent=previous;return result;
    });
    assert.equal(title.lines,1,`Homepage name wrapped at ${width}px`);
    assert.ok(title.textWidth<=title.width+1,`Homepage name overflows at ${width}px: ${JSON.stringify(title)}`);
   }
   const layout=await responsive.locator('.layout').boundingBox(),sidebar=await responsive.locator('.sidebar').boundingBox(),content=await responsive.locator('.content').boundingBox();
   assert.ok(Math.abs(layout.x)<1&&Math.abs(layout.width-width)<1,`Layout does not fill ${width}px on ${route}: ${JSON.stringify(layout)}`);
   assert.ok(Math.abs(content.x+content.width-width)<1,`Content does not reach right edge at ${width}px on ${route}`);
   if(width>1050)assert.ok(Math.abs(sidebar.width-300)<1&&Math.abs(sidebar.x)<1,`Sidebar shifted at ${width}px on ${route}`);
   if(route==='curation'&&width>760){
    await responsive.locator('.project-title').first().hover();
    const image=responsive.locator('.preview.visible img');await image.waitFor();
    const box=await image.boundingBox();
    if(width<=1850){
     const grid=await responsive.locator('.work-grid').boundingBox();
     const originalWidth=width<=1050?grid.width*0.30:Math.max(240,grid.width*0.32);
     assert.ok(Math.abs(box.width-originalWidth)<1,`Laptop preview width differs from original at ${width}px: ${box.width} vs ${originalWidth}`);
     assert.ok(Math.abs(box.height-Math.min(900*0.58,560))<1,`Laptop preview height differs from original at ${width}px: ${box.height}`);
    }else{
     assert.ok(Math.abs(box.width/box.height-2/3)<0.01,`Ultrawide project preview ratio changed at ${width}px: ${JSON.stringify(box)}`);
     assert.ok(box.height<=Math.min(900*0.72,648)+1,`Project preview exceeds viewport height allowance at ${width}px`);
     assert.ok(box.width>=380,`Wide-screen preview remains too small at ${width}px: ${box.width}`);
    }
   }
  }
 }
 await responsive.close();
 const idle=await browser.newPage({viewport:{width:1450,height:900}});await idle.clock.install();await idle.goto(base+'/preview/index.html#home');await idle.locator('.role-throughline.active').waitFor();await idle.clock.runFor(15000);assert.equal(await idle.locator('.role-trigger.active').count(),0);assert.equal(await idle.locator('.role-throughline.active').count(),1);await idle.close();
 const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await touch.goto(base+'/preview/index.html#home');await touch.locator('.role-throughline.active').waitFor();assert.equal(await touch.locator('.throughline-phase h2').textContent(),'What I Offer (Tap each row for details)');await touch.getByRole('button',{name:'Musician',exact:true}).tap();await touch.locator('.role-offering-panel.active').getByText(/I explore how sound can alter the way we experience physical space/).waitFor();await touch.getByRole('button',{name:'Musician',exact:true}).tap();await touch.locator('.role-throughline.active').waitFor();await touch.close();
 await openPreview.setViewportSize({width:390,height:844});const mobilePortrait=await bio.locator('.home-portrait').boundingBox(),mobileCopy=await bio.locator('.bio').boundingBox();assert.ok(mobileCopy.x+mobileCopy.width<=390);assert.ok(mobileCopy.y>=mobilePortrait.y+mobilePortrait.height-25);
 const motion=await browser.newPage({viewport:{width:1200,height:420}});await motion.goto(base+'/preview/index.html#home');const motionPortrait=motion.locator('.home-portrait');await motionPortrait.waitFor();await motion.evaluate(()=>window.scrollTo(0,0));assert.equal(await motion.locator('main.motion-ready').count(),1);await motionPortrait.scrollIntoViewIfNeeded();await motion.locator('.home-portrait.is-visible').waitFor();await motion.locator('.home-bio-section .bio').scrollIntoViewIfNeeded();await motion.locator('.home-bio-section .bio.is-visible').waitFor();await motion.waitForFunction(()=>getComputedStyle(document.querySelector('.home-bio-section .bio')).opacity==='1');await motion.close();
 const reduced=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await reduced.goto(base+'/preview/index.html#home');await reduced.locator('.home-portrait').waitFor();assert.equal(await reduced.locator('main.motion-ready').count(),0);assert.equal(await reduced.locator('.home-bio-section .bio').evaluate(el=>getComputedStyle(el).opacity),'1');assert.equal(await reduced.locator('.role-throughline.active').count(),1);await reduced.close();
 await page.getByLabel('Default What I Offer description').fill('Edited default offering');
 const editedPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const edited=await editedPopup;await edited.waitForURL(/index\.html#home/);await edited.locator('.role-throughline.active').getByText('Edited default offering',{exact:true}).waitFor();assert.equal(await edited.locator('.home-portrait').count(),1);
 await page.locator('[data-panel="music"]').click();await page.getByLabel('Status',{exact:true}).first().waitFor();
 for(const select of await page.getByLabel('Status',{exact:true}).all())await select.selectOption('Past');
 const emptyMusicPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const emptyMusic=await emptyMusicPopup;await emptyMusic.waitForURL(/index\.html#music/);
 const booking=emptyMusic.locator('.music-booking');await booking.waitFor();assert.equal(await booking.innerText(),'I’m open to bookings! Please contact me via email or Instagram.');
 assert.equal(await booking.getByRole('link',{name:'email',exact:true}).getAttribute('href'),'mailto:fixture@example.test');assert.equal(await booking.getByRole('link',{name:'Instagram',exact:true}).getAttribute('href'),'https://example.test/instagram');
 await page.getByLabel('Date display',{exact:true}).first().fill('Jan 10, 2099');await page.getByLabel('Status',{exact:true}).first().selectOption('Upcoming');
 const upcomingPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const upcomingMusic=await upcomingPopup;await upcomingMusic.waitForURL(/index\.html#music/);await upcomingMusic.locator('.music-group').first().locator('.music-row').first().waitFor();assert.equal(await upcomingMusic.locator('.music-booking').count(),0);
 await page.locator('[data-panel="curation"]').click();await page.getByRole('button',{name:/Fixture legacy project/i}).first().click();
 await page.locator('.tag-chip').filter({hasText:'Performance'}).waitFor();assert.equal(await page.getByText('Primary / legacy tag',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Remove Performance',exact:true}).click();assert.equal(await page.locator('.tag-chip').count(),0);
 const clearedTagPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const clearedTagPreview=await clearedTagPopup;await clearedTagPreview.waitForURL(/index\.html#project\/fixture-legacy-project/);await clearedTagPreview.locator('.detail-meta').waitFor();assert.equal(await clearedTagPreview.locator('.detail-meta span').nth(1).innerText(),'');
 await page.getByLabel('Search or add category or tag').fill('New Tag');await page.getByLabel('Search or add category or tag').press('Enter');await page.locator('.tag-chip').filter({hasText:'New Tag'}).waitFor();
 const newTagPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const newTagPreview=await newTagPopup;await newTagPreview.waitForURL(/index\.html#project\/fixture-legacy-project/);await newTagPreview.locator('.detail-meta').waitFor();assert.equal(await newTagPreview.locator('.detail-meta span').nth(1).textContent(),'New Tag');
 await page.locator('[data-panel="home"]').click();await page.getByLabel('Name',{exact:true}).waitFor();assert.equal(await page.getByLabel('Offering format',{exact:true}).count(),0);await page.getByLabel('Role title',{exact:true}).last().fill('Sound Artist');await page.locator('.nested').filter({has:page.getByLabel('Role title',{exact:true})}).last().getByLabel('What I offer').fill('Fixture edited offering');const grip=page.locator('.nested').filter({has:page.getByLabel('Role title',{exact:true})}).last().locator('.drag-handle').first();await grip.focus();await page.keyboard.press('ArrowUp');assert.equal(await page.getByLabel('Role title',{exact:true}).nth(2).inputValue(),'Sound Artist');
 const rolePopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const rolePreview=await rolePopup;await rolePreview.waitForURL(/index\.html#home/);const soundArtist=rolePreview.getByRole('button',{name:'Sound Artist',exact:true});await soundArtist.waitFor();await rolePreview.waitForFunction(()=>{const role=[...document.querySelectorAll('.role-trigger')].find(el=>el.textContent==='Sound Artist');return role&&getComputedStyle(role).opacity==='1'&&role.getAnimations().every(animation=>animation.playState==='finished')});assert.equal(await rolePreview.locator('#'+await soundArtist.getAttribute('aria-controls')).textContent(),'Fixture edited offering');await rolePreview.bringToFront();await rolePreview.mouse.move(10,10);await soundArtist.hover();await rolePreview.locator('.role-offering-panel.active').getByText('Fixture edited offering',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('Browser verified: CMS loads and edits, preview uses actual public hash-route entry, all major sections open, changes stay local.');
 }finally{await browser.close();await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
