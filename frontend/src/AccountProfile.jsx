import React,{useEffect,useRef} from 'react';
import {UserRound,X} from 'lucide-react';

export default function AccountProfile({account,onLogout,error}){
  const ref=useRef(null);
  function close(){
    if(location.hash==='#profile') history.replaceState(null,'',location.pathname+location.search);
    ref.current.close();
  }
  useEffect(()=>{
    const dialog=ref.current;
    function sync(){
      if(location.hash==='#profile' && !dialog.open)dialog.showModal();
      if(location.hash!=='#profile' && dialog.open)dialog.close();
    }
    sync();window.addEventListener('hashchange',sync);
    return ()=>window.removeEventListener('hashchange',sync);
  },[]);
  return <>
    <a className="profile-link" href="#profile"><UserRound size={17}/>Profile</a>
    <dialog ref={ref} className="account-profile" aria-labelledby="profile-title" onCancel={e=>{e.preventDefault();close();}}>
      <button className="profile-close" onClick={close} aria-label="Close profile"><X size={20}/></button>
      <span className="profile-avatar" aria-hidden="true">{account.slice(0,1).toUpperCase()}</span>
      <h2 id="profile-title">Account profile</h2>
      <dl><dt>Email address</dt><dd>{account}</dd><dt>Workspace</dt><dd>Private factory</dd></dl>
      {error && <p role="alert">{error}</p>}
      <button className="profile-logout" onClick={onLogout}>Sign out</button>
    </dialog>
  </>;
}
