const origin = 'https://explorechinatrip.com';
const preference = 'ect:analytics:v1';
const privateMode = () => navigator.doNotTrack === '1' ||
  (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl;

// Basic consent mode. No Google requests, cookies or queued events before opt-in.
export function analytics(path:string, id:string, onReady:(emit:(event:string, subid?:string)=>void)=>void) {
  const dialog = document.querySelector<HTMLElement>('#analytics-choice');
  const change = document.querySelector<HTMLButtonElement>('#analytics-settings');
  if (!dialog || !change || !/^G-[A-Z0-9]+$/.test(id) || location.origin!==origin || privateMode()) return;
  const page = {page_location:origin+path, page_referrer:''};
  const layer = window as Window & {dataLayer?: IArguments[]};
  function tag(..._args:unknown[]) { (layer.dataLayer ??= []).push(arguments); }
  let active = false;
  function emit(event:string, subid?:string) {
    if (!active || privateMode() || location.origin!==origin) return;
    tag('event',event,{...page,...(subid ? {subid} : {})});
  }
  function allow() {
    if (active || privateMode()) return;
    active=true;
    tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',
      ad_user_data:'denied',ad_personalization:'denied'});
    tag('js',new Date());
    tag('config',id,{...page,send_page_view:false,allow_google_signals:false,
      allow_ad_personalization_signals:false,cookie_domain:'none'});
    const script=document.createElement('script');
    script.async=true;
    script.referrerPolicy='no-referrer';
    script.src='https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.appendChild(script);
    emit('page_view');
    onReady(emit);
  }
  function choose(value:string) {
    try { localStorage.setItem(preference,value); } catch { /* page-only preference */ }
    dialog!.hidden=true;
    if (value==='allow') allow();
    else if (active) {
      active=false;
      Object.assign(window,{['ga-disable-'+id]:true});
      for(const cookie of document.cookie.split(';')) {
        const key=cookie.trim().split('=')[0];
        if (key==='_ga' || key==='_ga_'+id.slice(2))
          document.cookie=key+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';
      }
      location.reload();
    }
  }
  change.hidden=false;
  const deny=dialog.querySelector<HTMLButtonElement>('[data-choice="deny"]')!;
  change.onclick=()=>{dialog.hidden=false;deny.focus();};
  deny.onclick=()=>choose('deny');
  dialog.querySelector<HTMLButtonElement>('[data-choice="allow"]')!.onclick=()=>choose('allow');
  let saved=null;
  try { saved=localStorage.getItem(preference); } catch { /* ask again */ }
  if (saved==='allow') allow();
  else if (saved!=='deny') dialog.hidden=false;
  window.addEventListener('storage',e=>{
    if ((e.key===preference || e.key===null) && active && e.newValue!=='allow') {
      active=false;
      Object.assign(window,{['ga-disable-'+id]:true});
      location.reload();
    }
  });
}
