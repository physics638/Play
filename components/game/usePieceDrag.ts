"use client";
import { useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";

type Point = { x:number; y:number };
type Grab<T> = { id:number; piece:T; start:Point; moved:boolean };
type Hover<T,U> = Point & { piece:T; target:U|null };

export function usePieceDrag<T,U>(targetAt:(x:number,y:number)=>U|null, drop:(piece:T,target:U,point:Point)=>void) {
  const grab=useRef<Grab<T>|null>(null), swallowClick=useRef(false);
  const [drag,setDrag]=useState<Hover<T,U>|null>(null);
  function cancel(e:PointerEvent<HTMLButtonElement>) {
    if(grab.current?.id!==e.pointerId)return;
    swallowClick.current=true; grab.current=null; setDrag(null);
  }
  const onTap=(tap:()=>void)=>(e:MouseEvent<HTMLButtonElement>)=>{
    if(e.detail!==0&&swallowClick.current){swallowClick.current=false;return;}
    tap();
  };
  function bindings(piece:T,tap:()=>void) {
    return {
      onPointerDown(e:PointerEvent<HTMLButtonElement>) {
        if(!e.isPrimary||e.button!==0||grab.current)return;
        swallowClick.current=false;
        grab.current={id:e.pointerId,piece,start:{x:e.clientX,y:e.clientY},moved:false};
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e:PointerEvent<HTMLButtonElement>) {
        const active=grab.current;
        if(!active||active.id!==e.pointerId)return;
        if(!active.moved&&Math.hypot(e.clientX-active.start.x,e.clientY-active.start.y)<6)return;
        active.moved=true;
        setDrag({piece:active.piece,x:e.clientX,y:e.clientY,target:targetAt(e.clientX,e.clientY)});
      },
      onPointerUp(e:PointerEvent<HTMLButtonElement>) {
        const active=grab.current;
        if(!active||active.id!==e.pointerId)return;
        grab.current=null; setDrag(null);
        if(!active.moved&&Math.hypot(e.clientX-active.start.x,e.clientY-active.start.y)<6)return;
        swallowClick.current=true;
        const target=targetAt(e.clientX,e.clientY);
        if(target!==null)drop(active.piece,target,{x:e.clientX,y:e.clientY});
      },
      onPointerCancel:cancel, onLostPointerCapture:cancel,
      onClick:onTap(tap)
    };
  }
  return {drag,bindings,onTap};
}
