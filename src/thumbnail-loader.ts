import { Capacitor } from '@capacitor/core'
import { Folders } from './library'

type Listener=(src:string)=>void
type Job={uri:string;listeners:Map<Listener,boolean>;started:boolean}
const RECENT_LIMIT=64

export class ThumbnailLoader {
  private jobs=new Map<string,Job>()
  private pending=new Set<Job>()
  private recent=new Map<string,string>()
  private running=false

  constructor(private load:(uri:string)=>Promise<string>) {}

  request(uri:string, listener:Listener, prioritize=false) {
    const cached=this.recent.get(uri)
    if(cached) {
      this.remember(uri,cached)
      listener(cached)
      return ()=>{}
    }
    let job=this.jobs.get(uri)
    if(!job) {
      job={uri,listeners:new Map(),started:false}
      this.jobs.set(uri,job)
      this.pending.add(job)
      queueMicrotask(()=>void this.work())
    }
    job.listeners.set(listener,prioritize)
    const current=job
    return ()=>{
      current.listeners.delete(listener)
      if(!current.started && !current.listeners.size) {
        this.pending.delete(current)
        if(this.jobs.get(uri)===current) this.jobs.delete(uri)
      }
    }
  }

  clearRecent() {
    this.recent.clear()
  }

  invalidate(uri:string, src:string) {
    if(this.recent.get(uri)===src) this.recent.delete(uri)
  }

  private remember(uri:string, src:string) {
    this.recent.delete(uri)
    this.recent.set(uri,src)
    if(this.recent.size>RECENT_LIMIT) this.recent.delete(this.recent.keys().next().value!)
  }

  private nextJob() {
    for(const job of this.pending) {
      for(const prioritize of job.listeners.values()) {
        if(prioritize) return job
      }
    }
    return this.pending.values().next().value
  }

  private async work() {
    if(this.running) return
    this.running=true
    try {
      let job=this.nextJob()
      while(job) {
        this.pending.delete(job)
        job.started=true
        let src=''
        try { src=await this.load(job.uri) }
        catch { /* Publish the unreadable state and continue loading other thumbnails. */ }
        this.jobs.delete(job.uri)
        if(src && job.listeners.size) this.remember(job.uri,src)
        for(const listener of job.listeners.keys()) listener(src)
        job=this.nextJob()
      }
    } finally {
      this.running=false
    }
  }
}

export const thumbnailLoader=new ThumbnailLoader(async uri=>{
  const result=await Folders.image({uri,size:320,thumbnail:true})
  return result.uri ? Capacitor.convertFileSrc(result.uri) : result.data || ''
})

const visibility=new Map<Element,(visible:boolean)=>void>()
let observer:IntersectionObserver | undefined

export function observeThumbnail(element:Element, listener:(visible:boolean)=>void) {
  observer ??= new IntersectionObserver(entries=>{
    for(const entry of entries) visibility.get(entry.target)?.(entry.isIntersecting)
  })
  visibility.set(element,listener)
  observer.observe(element)
  return ()=>{
    visibility.delete(element)
    observer?.unobserve(element)
  }
}
