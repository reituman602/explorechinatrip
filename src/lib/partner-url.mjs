const hosts = {
  trip:'www.trip.com', viator:'www.viator.com', gyg:'www.getyourguide.com',
  airalo:'airalo.tpm.li', klook:'klook.tpm.li'
};

export function checkedTarget(partner, target) {
  if (!URL.canParse(target) || /[\s\\]/.test(target)) throw Error('请输入完整 HTTPS 网址');
  const url = new URL(target);
  if (!Object.hasOwn(hosts,partner) || url.origin !== 'https://'+hosts[partner] || url.username || url.password || url.hash)
    throw Error('仅限本平台 HTTPS 链接，不能含用户信息或片段');
  if (partner==='klook'||partner==='airalo') {
    if(!/^\/[\w-]+$/.test(url.pathname) || url.search) throw Error('请输入 Travelpayouts 原始短链');
  } else {
    const path = {trip:/^\/(?:hotels|flights|trains|airport-transfers|things-to-do|carhire|cars|travel-guide)(?:\/|$)/,
      viator:/^\/(?:en-GB\/)?tours\//,gyg:/^\/(?:s\/|[a-z0-9-]+-l\d+\/)/};
    if (!path[partner].test(url.pathname)) throw Error('请选择受支持的产品或搜索页');
    for(const key of url.searchParams.keys()) {
      if (/^(?:url|redirect.*|return.*|next|dest|destination_url|target|goto|continue|callback|link)$/i.test(key))
        throw Error('不能使用二次跳转参数');
    }
  }
  return url;
}

export function partnerUrl(item,id,env){
  const target=item.target || (item.partner==='klook'?env.PUBLIC_KLOOK_MUTIANYU_URL:env.PUBLIC_AIRALO_URL);
  const url=checkedTarget(item.partner,target);
  if(!/^[a-z0-9_-]{1,64}$/.test(id))throw Error('Invalid placement ID');
  const tags={
    trip:{Allianceid:env.PUBLIC_TRIP_ALLIANCE_ID,SID:env.PUBLIC_TRIP_SID,trip_sub1:id,trip_sub3:env.PUBLIC_TRIP_SUB3},
    viator:{pid:env.PUBLIC_VIATOR_PID,mcid:'42383',medium:'link',campaign:id},
    gyg:{partner_id:env.PUBLIC_GYG_PARTNER_ID,utm_medium:'online_publisher',cmp:id},
    airalo:{sub_id:id},klook:{sub_id:id}
  }[item.partner];
  for (const [key,value] of Object.entries(tags)){
    for(const old of [...url.searchParams.keys()])if(old.toLowerCase()===key.toLowerCase())url.searchParams.delete(old);
    if(value)url.searchParams.set(key,value.trim());
  }
  return url.href;
}

export const goPath=id=>'/go/'+id+'/';
export function redirects(items,partners,env) {
  return new Map(Object.entries(items).filter(([,s])=>s.enabled&&s.go&&partners[s.partner])
    .map(([id,s])=>[goPath(id),partnerUrl(s,id,env)]));
}
