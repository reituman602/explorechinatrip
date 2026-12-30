import { analytics } from './analytics';
export type Metric = 'pageview' | 'affiliate_click' | 'banner_view' | 'tool_use' |
  'transit_check' | 'calendar_export' | 'share_open' | 'inquiry_success';

export function toolAction(event: 'transit_check' | 'calendar_export' | 'inquiry_success') {
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('ect:action', {detail:event}));
}

export function startMetrics(path: string, id: string) {
  if (!/^\/(?:[a-z0-9-]+\/)*$/.test(path)) return;
  analytics(path, id, trackInteractions);
}

function trackInteractions(emit:(event:string, subid?:string)=>void) {
  const send = (event: Metric, subid?: string) => {
    if (subid && !/^[a-z0-9_-]{1,64}$/.test(subid)) return;
    emit(event, subid);
  };
  document.addEventListener('ect:action', e => {
    const action = (e as CustomEvent).detail;
    if (action === 'transit_check' || action === 'calendar_export' || action === 'inquiry_success') send(action);
  });
  let used = false;
  function interact(e: Event) {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>('a[data-affiliate-subid]');
    if (link && e.type === 'click') send('affiliate_click',link.dataset.affiliateSubid);
    if (!used && target.closest('section.tool') && target.closest('button, input, select, textarea') &&
      (e.type === 'input' || target.closest('button'))) {
      used = true;
      send('tool_use');
    }
  }
  document.addEventListener('click',interact);
  document.addEventListener('input',interact);
  const menu = document.querySelector<HTMLDetailsElement>('details.share');
  menu?.addEventListener('toggle',()=>{ if(menu.open) send('share_open'); });
  const main = document.querySelector('main');
  if (!main || !('IntersectionObserver' in window)) return;
  const seen = new Set<string>();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const id = (entry.target as HTMLElement).dataset.affiliateSubid;
      if (id && entry.isIntersecting && entry.intersectionRatio >= .5 && !seen.has(id)) {
        seen.add(id);
        send('banner_view',id);
      }
    }
  }, {threshold:.5});
  const refresh = () => {
    observer.disconnect();
    main.querySelectorAll<HTMLElement>('.partner-panel a[data-affiliate-subid]').forEach(link => {
      if (!seen.has(link.dataset.affiliateSubid!)) observer.observe(link);
    });
  };
  refresh();
  new MutationObserver(records=>{
    if (records.some(r => r.type === 'attributes' || [...r.addedNodes].some(n=>n instanceof Element))) refresh();
  }).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['data-affiliate-subid']});
}
