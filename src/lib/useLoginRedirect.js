"use client";
import {useEffect,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {beginLoginNavigation} from './loginFlow';

export function useLoginRedirect(){
  const router=useRouter(),cancel=useRef(null);
  useEffect(()=>()=>cancel.current?.(),[]);
  return destination=>{
    cancel.current?.();
    cancel.current=beginLoginNavigation(router,destination,window);
  };
}
