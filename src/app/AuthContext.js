"use client";

import { createContext, useEffect, useState, useCallback, useRef, startTransition } from "react";
import axios from "axios";
import "@/lib/clientDiagnostics";
import {loadCurrentSession} from "@/lib/loginFlow";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const sessionRequest=useRef({generation:0,controller:null});
  const fetchUser=useCallback((options={})=>loadCurrentSession(sessionRequest.current,{
    // Revealing protected server children may also reveal route stylesheets.
    // Keep that reveal interruptible instead of forcing a synchronous commit
    // while React is still resolving the stylesheet resources.
    get:axios.get,setUser:value=>startTransition(()=>setUser(value)),
    setLoading:value=>startTransition(()=>setLoading(value)),strict:options.strict===true,
  }),[]);

  useEffect(() => {
    void fetchUser();
    const state=sessionRequest.current;
    return ()=>{state.generation++;state.controller?.abort();};
  }, [fetchUser]);

  useEffect(() => {
    const color = user?.color || "#ff7f10";

    document.documentElement.style.setProperty("--theme-color", color+"70");
    document.documentElement.style.setProperty(
      "--theme-color-light",
      color + "20"
    );
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, fetchUser }}>
      {children}
    </AuthContext.Provider>
  );
}
