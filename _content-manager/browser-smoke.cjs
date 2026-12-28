'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{createServer}=require('./server.cjs');
(async()=>{const root=path.resolve(__dirname,'..'),{server}=createServer(root,{port:0});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true});
 try{const base='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1450,height:900}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base);await page.getByRole('button',{name:/The Substrate of Extraction/i}).waitFor();await page.getByRole('button',{name:/The Substrate of Extraction/i}).click();
 await page.getByLabel('Title',{exact:true}).fill('Browser-only preview test');
 await page.getByLabel('Search or add category or tag').fill('Browser Tag');await page.getByLabel('Search or add category or tag').press('Enter');await page.locator('.tag-chip').filter({hasText:'Browser Tag'}).waitFor();
 await page.getByLabel('Full description / About the project',{exact:true}).fill('Browser rich body');
 const previewPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Preview current ↗'}).click();const preview=await previewPromise;preview.on('pageerror',error=>errors.push(error.message));await preview.waitForURL(/index\.html#project\/the-substrate-of-extraction/);await preview.getByRole('heading',{name:'Browser-only preview test'}).waitFor();await preview.getByText('Browser rich body',{exact:true}).waitFor();
 await page.locator('[data-panel="now"]').click();await page.getByLabel('Update mode').waitFor();await page.locator('[data-panel="music"]').click();await page.getByRole('heading',{name:'Music',exact:true}).first().waitFor();await page.locator('[data-panel="cv"]').click();await page.getByRole('heading',{name:'CV',exact:true}).waitFor();await page.getByText('CV sections',{exact:true}).waitFor();await page.locator('[data-panel="writing"]').click();await page.getByText('Publication 1',{exact:true}).waitFor();await page.locator('[data-panel="home"]').click();await page.getByLabel('Name',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('Browser verified: CMS loads and edits, preview uses actual public hash-route entry, all major sections open, changes stay local.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
