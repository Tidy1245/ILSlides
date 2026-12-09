import { describe, expect, it, vi } from 'vitest'
import { ThumbnailLoader } from './thumbnail-loader'

describe('thumbnail scheduling',()=>{
  it('shares an active URI and drops queued work that left the viewport',async()=>{
    let resolve!:(value:string)=>void
    const backend=vi.fn((uri:string)=>uri==='a' ? new Promise<string>(done=>{resolve=done}) : Promise.resolve(uri))
    const loader=new ThumbnailLoader(backend)
    const first=vi.fn(),second=vi.fn(),skipped=vi.fn(),last=vi.fn()
    const cancelFirst=loader.request('a',first)
    await Promise.resolve()
    cancelFirst()
    loader.request('a',second)
    const cancelSkipped=loader.request('b',skipped)
    loader.request('c',last)
    cancelSkipped()
    expect(backend.mock.calls).toEqual([['a']])
    resolve('cached:a')
    await vi.waitFor(()=>expect(last).toHaveBeenCalledWith('c'))
    expect(backend.mock.calls).toEqual([['a'],['c']])
    expect(second).toHaveBeenCalledWith('cached:a')
    expect(first).not.toHaveBeenCalled()
    expect(skipped).not.toHaveBeenCalled()
  })

  it('continues after an unreadable image',async()=>{
    const loader=new ThumbnailLoader(uri=>uri==='bad' ? Promise.reject(new Error('unreadable')) : Promise.resolve(uri))
    const failure=vi.fn(),success=vi.fn()
    loader.request('bad',failure)
    loader.request('good',success)
    await vi.waitFor(()=>expect(success).toHaveBeenCalledWith('good'))
    expect(failure).toHaveBeenCalledWith('')
  })

  it('moves a shared pending job ahead only while a selected thumbnail needs it',async()=>{
    let finishFirst!:()=>void
    const backend=vi.fn((uri:string)=>uri==='first' ? new Promise<string>(resolve=>{finishFirst=()=>resolve(uri)}) : Promise.resolve(uri))
    const loader=new ThumbnailLoader(backend)
    loader.request('first',vi.fn())
    await Promise.resolve()

    loader.request('grid',vi.fn())
    const finished=vi.fn()
    loader.request('left-strip',finished)
    const cancel=loader.request('left-strip',vi.fn(),true)
    loader.request('picked',vi.fn())
    const picked=vi.fn()
    loader.request('picked',picked,true)
    cancel()
    finishFirst()

    await vi.waitFor(()=>expect(finished).toHaveBeenCalledWith('left-strip'))
    expect(backend.mock.calls).toEqual([['first'],['picked'],['grid'],['left-strip']])
    expect(picked).toHaveBeenCalledWith('picked')
  })

  it('reuses recent previews until invalidated, evicted or the editor closes',async()=>{
    const backend=vi.fn(async (uri:string)=>'cached:'+uri)
    const loader=new ThumbnailLoader(backend)
    const request=(uri:string)=>new Promise<string>(resolve=>{loader.request(uri,resolve)})
    const src=await request('picked')
    expect(await request('picked')).toBe(src)
    expect(backend).toHaveBeenCalledTimes(1)

    loader.invalidate('picked',src)
    expect(await request('picked')).toBe(src)
    expect(backend).toHaveBeenCalledTimes(2)

    for(let index=0;index<64;index++) await request(String(index))
    expect(await request('picked')).toBe(src)
    expect(backend).toHaveBeenCalledTimes(67)
    loader.clearRecent()
    expect(await request('picked')).toBe(src)
    expect(backend).toHaveBeenCalledTimes(68)
  })
})
