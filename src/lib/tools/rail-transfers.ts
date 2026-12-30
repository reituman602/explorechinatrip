import { compareTrainVsFlight, type TravelStyle } from './train-vs-flight';
import data from './city-pairs.json';

export const transferLabels = {
  railOut: 'Hotel to departure station',
  railIn: 'Arrival station to hotel',
  airOut: 'Hotel to departure airport',
  airIn: 'Arrival airport to hotel',
};
export type TransferKey = keyof typeof transferLabels;
export type TransferTimes = Record<TransferKey, string>;
export const blankTimes: TransferTimes = {railOut:'', railIn:'', airOut:'', airIn:''};

export function compareTransfers(index: number, reverse: boolean, travelStyle: TravelStyle,
  edits: TransferTimes = blankTimes) {
  const pair = data.pairs[index];
  const fromCity = reverse ? pair.to : pair.from;
  const toCity = reverse ? pair.from : pair.to;
  const origin = data.cities.find(c => c.code === fromCity)!;
  const dest = data.cities.find(c => c.code === toCity)!;
  const defaults = {
    railOut: origin.hsrToCityMins, railIn: dest.hsrToCityMins,
    airOut: origin.airportToCityMins, airIn: dest.airportToCityMins,
  };
  const minutes = {...defaults};
  for (const key of Object.keys(defaults) as TransferKey[]) {
    if (!pair.hasDirectFlight && key.startsWith('air')) continue;
    const value = edits[key].trim();
    if (!value) continue;
    if (!/^\d{1,3}$/.test(value) || Number(value) > 600) return {defaults, result:null};
    minutes[key] = Number(value);
  }
  const cities = data.cities.map(city => {
    if (city === origin) return {...city, hsrToCityMins: minutes.railOut, airportToCityMins: minutes.airOut};
    if (city === dest) return {...city, hsrToCityMins: minutes.railIn, airportToCityMins: minutes.airIn};
    return city;
  });
  return { defaults, result:compareTrainVsFlight({fromCity,toCity,travelStyle}, {...data,cities}) };
}
