import cities from './photos.json';
import guides from './guide-photos.json';
import uploads from './uploads.json';
type Photo = {width:number; height:number; author:string; alt:string; source:string; license:string; credit:string};
export const library:Record<string,Photo>={};
for (const [prefix, group] of [['photo',cities],['credit',guides],['upload',uploads]] as const) {
  for (const [id,value] of Object.entries(group as Record<string,Omit<Photo,'credit'>>)) {
    library[id]={...value,license:value.license || 'CC0',credit:prefix+'-'+id};
  }
}
