<script setup lang="ts">
import { ref, watch } from 'vue'
import { observeThumbnail, thumbnailLoader } from './thumbnail-loader'

const props=withDefaults(defineProps<{uri:string;active?:boolean;priority?:boolean}>(),{active:true})
const data=ref(''), failed=ref(false), root=ref<HTMLElement>(), visible=ref(false)
let retry:(()=>void)|undefined
watch(root,(element,_,cleanup)=>{
  if(element) cleanup(observeThumbnail(element,value=>{visible.value=value}))
})
watch(()=>[props.uri,props.active,props.priority,visible.value] as const,([uri,active,priority,inView],_,cleanup)=>{
  data.value=''
  failed.value=false
  if(!active || !inView) return
  const publish=(src:string)=>{
    data.value=src
    failed.value=!src
  }
  let cancel=thumbnailLoader.request(uri,publish,priority)
  retry=()=>{
    retry=undefined
    cancel()
    cancel=thumbnailLoader.request(uri,publish,priority)
  }
  cleanup(()=>{
    retry=undefined
    cancel()
  })
})

function imageError() {
  thumbnailLoader.invalidate(props.uri,data.value)
  data.value=''
  if(retry) {
    retry()
    return
  }
  failed.value=true
}
</script>
<template><span ref="root" class="photo-thumb"><img v-if="data" :src="data" alt="" @error="imageError" /><span v-else>{{ failed ? '無法讀取' : '載入中' }}</span></span></template>
