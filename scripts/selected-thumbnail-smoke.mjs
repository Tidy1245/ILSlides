import {createRequire} from 'node:module'
import assert from 'node:assert/strict'

const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
await page.addInitScript(()=>{
  const photos=['A','B','C','D','E','F'].map(name=>({uri:'content://photos/'+name,name:name+'.jpg'}))
  localStorage.setItem('ilslides.folders',JSON.stringify([{uri:'content://photos',name:'相簿'}]))
  const gates=new Map()
  const stats=window.thumbnailStats={calls:[],active:0,max:0,blocked:['A','B'],holdScan:false,scanning:false}
  window.releaseThumbnail=name=>gates.get(name)?.()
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
      if(method==='list') {
        if(!stats.holdScan) return {images:photos,folders:[]}
        stats.scanning=true
        const addPhoto=await new Promise(resolve=>{window.releaseScan=resolve})
        stats.scanning=false
        return {images:addPhoto ? [...photos,{uri:'content://photos/0',name:'0.jpg'}] : photos,folders:[]}
      }
      if(method==='sourceState') return {status:'ok',signature:'1:100'}
      if(method==='image' && options.thumbnail) {
        const name=options.uri.split('/').at(-1)
        stats.calls.push(name)
        stats.max=Math.max(stats.max,++stats.active)
        if(stats.blocked.includes(name)) await new Promise(resolve=>gates.set(name,resolve))
        --stats.active
        return {data}
      }
      if(method==='image') return {data}
      throw Error(method)
    }
  }
})

const picker=name=>page.getByRole('button',{name:`選取 ${name}.jpg`,exact:true})
const selected=name=>page.getByRole('button',{name:`移除已選 ${name}.jpg`,exact:true})
const entered=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const waitForCall=name=>page.waitForFunction(value=>window.thumbnailStats.calls.includes(value),name)
const release=name=>page.evaluate(value=>window.releaseThumbnail(value),name)
async function waitForPreview(name) {
  await page.waitForFunction(value=>{
    const img=document.querySelector(`.selected-strip button[data-photo-uri="content://photos/${value}"] img`)
    return img?.complete && img.naturalWidth>0
  },name,{timeout:4000})
}

try {
  await page.goto((process.env.APP_URL || 'http://127.0.0.1:5173')+'/#/collections')
  await page.getByRole('button',{name:'新增集合',exact:true}).click()
  await waitForCall('A')
  await picker('C').click()
  await selected('C').waitFor()
  await entered()
  const coldStart=performance.now()
  await page.waitForTimeout(750)
  await release('A')
  await waitForPreview('C')
  const coldMs=performance.now()-coldStart
  await waitForCall('B')
  assert.deepEqual(await page.evaluate(()=>window.thumbnailStats.calls.slice(0,3)),['A','C','B'])

  await selected('C').press('Enter')
  await picker('C').click()
  await waitForPreview('C')
  assert.equal(await page.evaluate(()=>window.thumbnailStats.calls.filter(name=>name==='C').length),1)

  await page.getByRole('button',{name:'下一步',exact:true}).click()
  await page.getByRole('button',{name:'建立集合 · 1 張'}).click()
  await release('B')

  await page.evaluate(()=>{
    window.thumbnailStats.calls=[]
    window.thumbnailStats.blocked=['A','C']
    window.thumbnailStats.holdScan=true
  })
  const createStart=performance.now()
  await page.getByRole('button',{name:'新增集合',exact:true}).click()
  await page.waitForFunction(()=>window.thumbnailStats.scanning)
  await picker('A').locator('img').evaluate(img=>img.decode(),null,{timeout:4000})
  const createMs=performance.now()-createStart
  assert.equal(await page.evaluate(()=>window.thumbnailStats.scanning),true)
  assert.equal(await page.evaluate(()=>window.thumbnailStats.calls.includes('A')),false)
  await page.evaluate(()=>window.releaseScan(true))
  await picker('0').waitFor()
  await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click()

  await page.getByRole('button',{name:'C.jpg 選項',exact:true}).click()
  await page.getByRole('menuitem',{name:'編輯集合'}).click()
  await page.waitForFunction(()=>window.thumbnailStats.scanning)
  const editStart=performance.now()
  await page.getByRole('button',{name:'選擇圖片步驟'}).click()
  await waitForPreview('C')
  const editMs=performance.now()-editStart
  assert.equal(await page.evaluate(()=>window.thumbnailStats.scanning),true)
  assert.equal(await page.evaluate(()=>window.thumbnailStats.calls.includes('C')),false)
  await page.evaluate(()=>{
    window.thumbnailStats.blocked=[]
    window.releaseScan(false)
  })
  await picker('0').waitFor({state:'detached'})
  await picker('B').locator('img').waitFor({timeout:4000})
  const previouslyLoaded=await page.evaluate(()=>window.thumbnailStats.calls.filter(name=>name==='B').length)
  await picker('B').click()
  await waitForPreview('B')
  assert.equal(await page.evaluate(()=>window.thumbnailStats.calls.filter(name=>name==='B').length),previouslyLoaded)

  await selected('B').locator('img').dispatchEvent('error')
  await page.waitForFunction(count=>window.thumbnailStats.calls.filter(name=>name==='B').length===count+1,previouslyLoaded)
  await waitForPreview('B')
  await page.getByRole('button',{name:'下一步',exact:true}).click()
  await page.getByRole('button',{name:'選擇封面與調整視窗'}).click()
  const cover=page.getByRole('button',{name:'以 B.jpg 作為封面'})
  await cover.scrollIntoViewIfNeeded()
  await cover.locator('img').waitFor({timeout:4000})
  assert.equal(await page.evaluate(()=>window.thumbnailStats.max),1)
  assert.deepEqual(errors,[])
  console.log(`PASS: simulated delayed cold path ${Math.round(coldMs)} ms, warm create ${Math.round(createMs)} ms, warm edit ${Math.round(editMs)} ms. Warm previews rendered with the scan held and no repeat bridge request.`)
} finally {
  await browser.close()
}
