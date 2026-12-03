import { Capacitor } from '@capacitor/core'
import { Folders } from './library'

type Listener=(src:string)=>void
type Job={uri:string;listeners:Set<Listener>;started:boolean}

export class ThumbnailLoader {
  private jobs=new Map<string,Job>()
  private pending=new Set<Job>()
  private running=false

  constructor(private load:(uri:string)=>Promise<string>) {}

  request(uri:string, listener:Listener) {
    let job=this.jobs.get(uri)
    if(!job) {
      job={uri,listeners:new Set(),started:false}
      this.jobs.set(uri,job)
      this.pending.add(job)
      queueMicrotask(()=>void this.work())
    }
    job.listeners.add(listener)
    const current=job
    return ()=>{
      current.listeners.delete(listener)
      if(!current.started && !current.listeners.size) {
        this.pending.delete(current)
        if(this.jobs.get(uri)===current) this.jobs.delete(uri)
      }
    }
  }

  private async work() {
    if(this.running) return
    this.running=true
    try {
      for(const job of this.pending) {
        this.pending.delete(job)
        job.started=true
        let src=''
        try { src=await this.load(job.uri) }
        catch { /* Publish the unreadable state and continue loading other thumbnails. */ }
        this.jobs.delete(job.uri)
        job.listeners.forEach(listener=>listener(src))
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
