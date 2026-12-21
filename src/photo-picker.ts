import type { Photo, PickerFolder } from './library'
import type { SortDirection } from './preferences'

export function photoSourceKey(uri:string) {
 const document=uri.match(/^(content:\/\/[^/]+)\/(?:tree\/[^/]+\/)?document\/([^/?#]+)$/)
 if(!document) return uri
 try {
  // SAF tree grants can address the same provider document through different roots.
  return document[1]+'/document/'+encodeURIComponent(decodeURIComponent(document[2]!))
 } catch {
  return uri
 }
}

export function matchesFolder(photo:Photo,query:string) {
 const name=query.trim().toLocaleLowerCase()
 return !!name && !!photo.folderPath?.toLocaleLowerCase().includes(name)
}
export function pickerPhotos(photos:Photo[],query:string,key:'name'|'updatedAt',direction:SortDirection) {
 const name=query.trim().toLocaleLowerCase(),sign=direction==='asc' ? 1 : -1
 return photos.filter(p=>p.name.toLocaleLowerCase().includes(name) || matchesFolder(p,query)).sort((a,b)=>{
  if(key==='updatedAt') {
   const aDate=Number.isFinite(a.modifiedAt) && a.modifiedAt! > 0 ? a.modifiedAt! : 0,bDate=Number.isFinite(b.modifiedAt) && b.modifiedAt! > 0 ? b.modifiedAt! : 0
   if(!aDate && bDate) return 1
   if(aDate && !bDate) return -1
   if(aDate!==bDate) return sign*(aDate-bDate)
  }
  return sign*a.name.localeCompare(b.name,'zh-Hant',{numeric:true}) || a.uri.localeCompare(b.uri)
 })
}

export function descendantFolderIds(folders:PickerFolder[], id:string) {
 const children=new Map<string,string[]>()
 for(const folder of folders) {
  const siblings=children.get(folder.parentId)
  if(siblings) siblings.push(folder.id)
  else children.set(folder.parentId,[folder.id])
 }
 const ids=new Set([id])
 for(const parent of ids) {
  for(const child of children.get(parent) || []) ids.add(child)
 }
 return ids
}

export function pickerFolders(folders:PickerFolder[], id:string, scope:Set<string>|undefined, query:string) {
 const search=query.trim().toLocaleLowerCase()
 return folders.filter(folder=>{
  if(!search) return !!id && folder.parentId===id
  return folder.id!==id && (!scope || scope.has(folder.id)) && folder.path.toLocaleLowerCase().includes(search)
 }).sort((a,b)=>a.path.localeCompare(b.path,'zh-Hant',{numeric:true}) || a.id.localeCompare(b.id))
}
export function movePhoto(photos:Photo[],from:number,to:number):Photo[] {
 if(!Number.isInteger(from) || !Number.isInteger(to) || from<0 || to<0 || from>=photos.length || to>=photos.length || from===to) return [...photos]
 const result=[...photos],photo=result.splice(from,1)[0]!
 result.splice(to,0,photo);return result
}
