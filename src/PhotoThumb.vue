<script setup lang="ts">
import { ref, watch } from 'vue'
import { observeThumbnail, thumbnailLoader } from './thumbnail-loader'

const props=defineProps<{uri:string;active?:boolean}>()
const data=ref(''), failed=ref(false), root=ref<HTMLElement>(), visible=ref(false)
watch(root,(element,_,cleanup)=>{
  if(element) cleanup(observeThumbnail(element,value=>{visible.value=value}))
})
watch(()=>[props.uri,props.active,visible.value] as const,([uri,active,inView],_,cleanup)=>{
  data.value=''
  failed.value=false
  if(active===false || !inView) return
  cleanup(thumbnailLoader.request(uri,src=>{
    data.value=src
    failed.value=!src
  }))
})
</script>
<template><span ref="root" class="photo-thumb"><img v-if="data" :src="data" alt="" @error="data='';failed=true" /><span v-else>{{ failed ? '無法讀取' : '載入中' }}</span></span></template>
