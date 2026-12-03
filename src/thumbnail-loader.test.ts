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
})
