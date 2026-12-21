import {createRequire} from 'node:module'
import assert from 'node:assert/strict'

const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const errors=[]
page.on('pageerror',error=>errors.push(error.message))

await page.addInitScript(()=>{
  const root='content://storage/tree/root'
  const photo=(name,id)=>({uri:`${root}/document/${id}`,name})
  if(!localStorage.getItem('ilslides.collections')) {
    localStorage.setItem('ilslides.collections',JSON.stringify([
      {id:'one',name:'既有集合一',photos:[{uri:'content://storage/tree/nested/document/5',name:'pic5.jpg'}]},
      {id:'two',name:'既有集合二',photos:[photo('pic8.jpg','8')]}
    ]))
  }
  localStorage.setItem('ilslides.folders',JSON.stringify([{uri:root,name:'主圖庫'},{uri:'content://external',name:'其他圖庫'}]))
  const data='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#325b83"/></svg>')
  window.androidBridge={}
  window.Capacitor={
    PluginHeaders:[
      {name:'App',methods:[{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]},
      {name:'ImageFolders',methods:['list','image','coverCache','sourceState'].map(name=>({name,rtype:'promise'}))}
    ],
    nativeCallback:()=> 'listener',
    nativePromise:async(plugin,method,options)=>{
      if(plugin==='App' || method==='coverCache') return {}
      if(method==='sourceState') return {status:'ok',signature:'1:100'}
      if(method==='image') return {data}
      if(method==='list') {
        const images=options.tree===root ? [photo('pic10.jpg','10'),photo('pic8.jpg','8'),photo('skip.jpg','11'),photo('pic2.jpg','2'),photo('pic5.jpg','5')] : [{uri:'content://external/1',name:'a0.jpg'}]
        return {images,folders:[]}
      }
      throw Error(method)
    }
  }
})

const start=()=>page.getByRole('button',{name:'新增集合',exact:true}).click()
const sheet=page.getByRole('dialog',{name:/建立新的集合|編輯集合/})
const close=()=>sheet.getByRole('button',{name:'關閉',exact:true}).click()
const settings=()=>page.getByRole('button',{name:'開啟設定'}).click()
const back=()=>page.getByRole('button',{name:'返回設定前頁面'}).click()
const picker=name=>page.getByRole('button',{name:`選取 ${name}`,exact:true})
const hide=page.getByRole('switch',{name:'隱藏預覽圖片'})
const search=page.getByRole('searchbox',{name:'搜尋資料夾圖片'})
const selectAll=page.getByRole('button',{name:'全選圖片'})
const selectedOrder=()=>page.locator('.selected-strip button').evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-label').replace('移除已選 ','')))
const badge=name=>picker(name).locator('.pick-order')

try {
  await page.goto((process.env.APP_URL || 'http://127.0.0.1:5173')+'/#/collections')
  await settings()
  assert.equal(await hide.getAttribute('aria-checked'),'true')
  await back()
  await start()
  await picker('pic2.jpg').waitFor()
  assert.equal(await picker('pic5.jpg').count(),0)
  assert.equal(await picker('pic8.jpg').count(),0)
  await search.fill('pic')
  await picker('pic10.jpg').click()
  await picker('pic2.jpg').click()
  assert.equal(await badge('pic10.jpg').textContent(),'1')
  assert.equal(await badge('pic2.jpg').textContent(),'2')
  const marker=await badge('pic2.jpg').boundingBox(), tile=await picker('pic2.jpg').boundingBox()
  assert.ok(marker.x-tile.x<16 && marker.y-tile.y<16)
  await picker('pic10.jpg').click()
  assert.equal(await badge('pic2.jpg').textContent(),'1')

  await sheet.getByRole('button',{name:'其他圖庫',exact:true}).click()
  await picker('a0.jpg').click()
  await sheet.getByRole('button',{name:'主圖庫',exact:true}).click()
  await search.fill('pic')
  await page.getByRole('button',{name:'圖片篩選與排序'}).click()
  await page.getByLabel('排序方向',{exact:true}).selectOption('desc')
  await page.getByRole('button',{name:'套用排序',exact:true}).click()
  await picker('pic10.jpg').waitFor()
  assert.deepEqual(await page.locator('.pick-name').allTextContents(),['pic10.jpg','pic2.jpg'])
  await selectAll.click()
  assert.deepEqual(await selectedOrder(),['a0.jpg','pic2.jpg','pic10.jpg'])
  assert.equal(await badge('pic2.jpg').textContent(),'2')
  assert.equal(await badge('pic10.jpg').textContent(),'3')

  await page.getByRole('button',{name:'下一步',exact:true}).click()
  await page.getByLabel('集合名稱').fill('新集合')
  await page.getByRole('button',{name:'建立集合 · 3 張'}).click()
  await page.getByRole('button',{name:'新集合 選項',exact:true}).click()
  await page.getByRole('menuitem',{name:'編輯集合'}).click()
  await page.getByRole('button',{name:'選擇圖片步驟'}).click()
  await search.fill('pic')
  assert.equal(await selectAll.isEnabled(),false)
  assert.deepEqual(await selectedOrder(),['a0.jpg','pic2.jpg','pic10.jpg'])
  await close()

  await settings()
  await hide.click()
  await page.reload()
  assert.equal(await hide.getAttribute('aria-checked'),'false')
  await page.getByRole('link',{name:'ILSlides 首頁'}).click()
  await page.getByRole('button',{name:'集合',exact:true}).click()
  await start()
  await picker('pic5.jpg').waitFor()
  await picker('pic8.jpg').waitFor()
  await picker('pic10.jpg').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS: persistent default-on filter, overlapping SAF roots, current collection selection, top-left numbering and filename-ascending select all')
} finally {
  await browser.close()
}
