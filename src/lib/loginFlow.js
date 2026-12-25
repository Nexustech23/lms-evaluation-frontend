// Authentication stays server-verified. Bound network waits and recover stalled SPA navigation.
const dashboards={1:"/super-admin/dashboard",2:"/admin/dashboard",3:"/faculty/dashboard",4:"/institute-student/dashboard",5:"/tutor/dashboard",6:"/student/dashboard",7:"/self-learner/dashboard"};
export function dashboardForRole(role){
  const path=dashboards[Number(role)];
  if(!path)throw new Error("Your account role is not supported. Contact your administrator.");
  return path;
}

export async function requestLogin(email,password,{fetcher=fetch,timeout=15000}={}){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const response=await fetcher('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',signal:controller.signal,body:JSON.stringify({email,password})});
    const data=(response.headers.get('content-type')||'').includes('application/json')?await response.json():null;
    if(!response.ok||data?.error){
      throw new Error(data?.error||(typeof data?.detail==='string'?data.detail:'Unable to sign in. Please try again.'));
    }
    if(!data?.user)throw new Error('Login returned an incomplete response. Please try again.');
    return data.user;
  }catch(error){
    if(controller.signal.aborted)throw new Error('Login took too long. Check your connection and try again.');
    throw error;
  }finally{clearTimeout(timer);}
}

export async function loadCurrentSession(state,{get,setUser,setLoading,strict=false}){
  const generation=++state.generation;
  state.controller?.abort();
  const controller=new AbortController();state.controller=controller;
  try{
    const response=await get('/api/me',{withCredentials:true,timeout:8000,signal:controller.signal});
    if(generation!==state.generation)return null;
    const user=response.data?.user;
    if(!user)throw new Error('Missing session');
    setUser(user);return user;
  }catch(error){
    if(generation!==state.generation)return null;
    setUser(null);
    if(strict)throw new Error('Your session could not be verified. Please sign in again.');
    return null;
  }finally{
    if(generation===state.generation){state.controller=null;setLoading(false);}
  }
}

export function beginLoginNavigation(router,destination,environment){
  // Local fixed destinations only; never accept a redirect URL from form/query data.
  if(!Object.values(dashboards).includes(destination))throw new Error('Invalid login destination');
  const timer=environment.setTimeout(()=>{
    if(environment.location.pathname!==destination)environment.location.assign(destination);
  },4000);
  try{router.replace(destination);}
  catch(error){environment.clearTimeout(timer);throw error;}
  return ()=>environment.clearTimeout(timer);
}
