<script setup lang="ts" generic="T extends {key:string}">
import { computed, onUnmounted, ref, watch } from 'vue'

const props=defineProps<{items:T[];scroll?:HTMLElement;header?:HTMLElement;active:boolean}>()
const grid=ref<HTMLElement>()
const columns=3, gap=8, overscan=2
const width=ref(0), firstRow=ref(0), lastRow=ref(0)
const stride=computed(()=>(width.value+gap)/columns)
const rows=computed(()=>Math.ceil(props.items.length/columns))
const height=computed(()=>rows.value && width.value ? rows.value*stride.value-gap : 0)
const visible=computed(()=>props.active ? props.items.slice(firstRow.value*columns,lastRow.value*columns) : [])
let frame=0

function measure() {
  if(!grid.value || !props.scroll || !props.active) return
  const viewport=props.scroll.getBoundingClientRect()
  const bounds=grid.value.getBoundingClientRect()
  width.value=bounds.width
  const top=viewport.top+props.scroll.clientTop-bounds.top
  const bottom=top+props.scroll.clientHeight
  firstRow.value=Math.min(rows.value,Math.max(0,Math.floor(top/stride.value)-overscan))
  lastRow.value=Math.min(rows.value,Math.max(0,Math.ceil(bottom/stride.value)+overscan))
}

function schedule() {
  if(frame) return
  frame=requestAnimationFrame(()=>{
    frame=0
    measure()
  })
}

watch(()=>[props.scroll,props.header,grid.value,props.active] as const,([scroll,header,element,active],_,cleanup)=>{
  if(!scroll || !element || !active) return
  const observer=new ResizeObserver(schedule)
  observer.observe(scroll)
  observer.observe(element)
  if(header) observer.observe(header)
  scroll.addEventListener('scroll',schedule,{passive:true})
  measure()
  cleanup(()=>{
    observer.disconnect()
    scroll.removeEventListener('scroll',schedule)
  })
},{flush:'post'})
watch(rows,measure,{flush:'post'})
onUnmounted(()=>cancelAnimationFrame(frame))
</script>

<template>
  <div ref="grid" class="picker-viewport" :style="{height:height+'px'}">
    <div class="photo-picker" :style="{top:firstRow*stride+'px',gap:gap+'px'}">
      <slot v-for="item in visible" :key="item.key" :item="item" />
    </div>
  </div>
</template>
