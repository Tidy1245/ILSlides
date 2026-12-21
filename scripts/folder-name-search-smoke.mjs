import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const errors=[];page.on('pageerror',e=>errors.push(e.message))
async function editCollection(name){await page.getByRole('button',{name:`${name} 選項`}).click();await page.getByRole('menuitem',{name:'編輯集合'}).click(); await page.getByRole('button',{name:'選擇圖片步驟'}).click() }
await page.addInitScript(()=>{
 localStorage.setItem('ilslides.preferences',JSON.stringify({hideUsedPhotos:false}))
 localStorage.setItem('ilslides.folders',JSON.stringify([{uri:'content://root',name:'相簿'},{uri:'content://bulk',name:'大量圖片'}]))
 const data='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="600" height="450" fill="#325b83"/></svg>')
 const stats=window.thumbnails={calls:[],active:0,max:0}
 window.androidBridge={}
 window.Capacitor={convertFileSrc:uri=>uri.replace('file://','/_capacitor_file_'),PluginHeaders:[{name:'App',methods:[{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]},{name:'ImageFolders',methods:['list','image','coverCache','sourceState'].map(name=>({name,rtype:'promise'}))}],nativeCallback:(plugin,method,options,callback)=>{
  if(options.eventName==='backButton') window.__backHandler=callback
  return 'listener'
 },nativePromise:async(plugin,method,options)=>{
  if(plugin==='App' || method==='coverCache') return {}
  if(method==='sourceState') return {status:'ok',signature:'1:100'}
  if(method==='image') {
   if(options.thumbnail && options.uri.startsWith('content://bulk/')) {
    stats.calls.push(options.uri)
    stats.max=Math.max(stats.max,++stats.active)
    await new Promise(resolve=>setTimeout(resolve,40))
    --stats.active
    return {uri:`file:///picker-thumbnails/${options.uri.split('/').at(-1)}.svg`}
   }
   return {data}
  }
  if(method==='list' && options.tree==='content://bulk') return {folders:[],images:Array.from({length:1200},(_,index)=>({
   uri:'content://bulk/'+index,name:`相片 ${String(index).padStart(4,'0')}.jpg`,folderId:''
  }))}
  if(method==='list') return {
   folders:[
    {id:'fruit',parentId:'',name:'水果',path:'水果'},
    {id:'apple',parentId:'fruit',name:'蘋果',path:'水果/蘋果'},
    {id:'pear',parentId:'fruit',name:'梨子',path:'水果/梨子'},
    {id:'empty',parentId:'',name:'空資料夾',path:'空資料夾'}
   ],
   images:[
    {uri:'content://apple',name:'0.jpg',folderName:'蘋果',folderPath:'水果/蘋果',folderId:'apple'},
    {uri:'content://pear',name:'0.jpg',folderName:'梨子',folderPath:'水果/梨子',folderId:'pear'},
    {uri:'content://root-numeric',name:'7.jpg',folderName:'相簿',folderId:''},
    {uri:'content://root-name',name:'水果照.jpg',folderName:'相簿',folderId:''}
   ]
  }
  throw Error(method)
 }}
})
await page.route('**/_capacitor_file_/picker-thumbnails/*.svg',route=>route.fulfill({
 contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#325b83"/></svg>'
}))
try {
 await page.goto((process.env.APP_URL || 'http://127.0.0.1:5173')+'/#/collections')
 await page.getByRole('button',{name:'新增集合',exact:true}).click()
 const search=page.getByRole('searchbox',{name:'搜尋資料夾圖片'})
 await search.fill(' 蘋果 ')
 assert.equal(await page.locator('.pick-photo').count(),1)
 assert.equal(await page.locator('.pick-folder-name').textContent(),'水果/蘋果')
 assert.equal(await page.locator('.pick-folder-name').isVisible(),true)
 await page.getByRole('button',{name:'開啟資料夾 水果/蘋果',exact:true}).click()
 assert.equal(await search.inputValue(),'')
 assert.equal(await page.locator('.pick-photo').count(),1)
 await page.getByRole('button',{name:'選取 0.jpg',exact:true}).click()
 await page.getByRole('button',{name:'返回上一層挑圖'}).click()
 assert.equal(await search.inputValue(),' 蘋果 ')
 assert.equal(await page.getByRole('button',{name:'選取 0.jpg，目錄 水果/蘋果'}).getAttribute('aria-pressed'),'true')
 await page.getByRole('button',{name:'下一步',exact:true}).click()
 await page.getByText('將自動命名為：蘋果',{exact:true}).waitFor()
 await page.getByRole('button',{name:'建立集合 · 1 張'}).click()
 let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ilslides.collections')))
 assert.equal(saved[0].name,'蘋果')
 assert.equal(saved[0].photos[0].folderName,'蘋果')
 await editCollection('蘋果')
 await search.fill('水果')
 assert.equal(await page.locator('.pick-photo').count(),3,'Ancestor directory and filename matches must both appear')
 assert.deepEqual(await page.locator('.pick-folder-name').allTextContents(),['水果/蘋果','水果/梨子'])
 await page.getByRole('button',{name:'開啟資料夾 水果',exact:true}).click()
 await page.getByRole('button',{name:'開啟資料夾 水果/梨子',exact:true}).click()
 await page.getByRole('button',{name:'選取 0.jpg',exact:true}).click()
 await page.evaluate(()=>window.__backHandler({canGoBack:true}))
 await page.getByRole('button',{name:'開啟資料夾 水果/蘋果',exact:true}).waitFor()
 await page.keyboard.press('Escape')
 assert.equal(await search.inputValue(),'水果')
 await page.getByRole('button',{name:'下一步',exact:true}).click()
 await page.getByRole('button',{name:'儲存變更 · 2 張'}).click()
 saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ilslides.collections')))
 assert.equal(saved[0].name,'蘋果','Editing must keep the existing collection name')
 assert.deepEqual(saved[0].photos.map(p=>p.uri),['content://apple','content://pear'])
 await page.getByRole('button',{name:'新增集合',exact:true}).click()
 await search.fill('空資料夾')
 await page.getByRole('button',{name:'開啟資料夾 空資料夾',exact:true}).click()
 await page.getByText('此處沒有可選取的圖片或子資料夾。').waitFor()
 await page.getByRole('button',{name:'返回上一層挑圖'}).click()
 await page.getByRole('button',{name:'清除圖片搜尋'}).click()
 await page.getByRole('button',{name:'選取 7.jpg',exact:true}).click()
 await page.getByRole('button',{name:'下一步',exact:true}).click()
 await page.getByText('將自動命名為：相簿',{exact:true}).waitFor()
 await page.getByRole('button',{name:'選擇圖片步驟'}).click()
 await page.getByRole('dialog').getByRole('button',{name:'大量圖片',exact:true}).click()
 const grid=page.locator('.photo-picker')
 await grid.getByRole('button',{name:'選取 相片 0000.jpg',exact:true}).waitFor()
 await page.waitForFunction(()=>window.thumbnails.calls.length>0)
 assert.ok(await grid.locator('.pick-photo').count()<45)
 await page.locator('.editor-page').first().evaluate(element=>{element.scrollTop=element.scrollHeight})
 const last=grid.getByRole('button',{name:'選取 相片 1199.jpg',exact:true})
 await last.locator('img').waitFor()
 assert.match(await last.locator('img').getAttribute('src'),/_capacitor_file_\/picker-thumbnails\/1199.svg$/)
 await last.click()
 assert.equal(await last.getAttribute('aria-pressed'),'true')
 const stats=await page.evaluate(()=>window.thumbnails)
 assert.equal(stats.max,1)
 assert.ok(stats.calls.length<45)
 assert.equal(stats.calls.some(uri=>uri==='content://bulk/600'),false)
 assert.ok(await grid.locator('.pick-photo').count()<45)
 assert.deepEqual(errors,[])
 console.log('PASS: folder search and navigation, selection persistence, numeric auto-name, virtualized 1,200-image grid and bounded thumbnail loading')
} finally {await browser.close()}
