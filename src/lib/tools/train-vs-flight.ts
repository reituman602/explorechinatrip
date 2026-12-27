import defaultData from './city-pairs.json';

export type TravelStyle = 'solo_light' | 'family_luggage' | 'business_fast';
export type TransportVerdict = 'TAKE_TRAIN' | 'TAKE_FLIGHT' | 'TOSS_UP';

export interface TrainVsFlightInput {
  fromCity: string;                  // e.g. 'BJS'
  toCity: string;                    // e.g. 'SHA'
  travelStyle?: TravelStyle;
  airportPreFlightMins?: number;     // Default 100 mins (domestic check-in + security + boarding)
  trainPreBoardMins?: number;        // Default 35 mins (passport real-name gate + security)
  airportArrivalMins?: number;       // Default 35 mins (deplane + baggage claim)
  trainArrivalMins?: number;         // Default 15 mins (exit platform to metro/taxi)
  checkedBagUsd?: number;            // Optional domestic budget airline bag fee
}

export interface LegBreakdown {
  available: boolean;
  doorToDoorMins: number;
  segments: {
    toHubMins: number;
    preBoardMins: number;
    inTransitMins: number;
    exitHubMins: number;
    fromHubMins: number;
  };
  trueCostUsdMin: number;
  trueCostUsdMax: number;
}

export interface TrainVsFlightResult {
  pairId: string;
  fromCityName: string;
  toCityName: string;
  verdict: TransportVerdict;
  timeSavedMins: number;             // Positive means recommended option saves this many minutes
  headline: string;
  routeNote: string;
  train: LegBreakdown;
  flight: LegBreakdown;
  commercialHooks: Array<'trip_hsr' | 'trip_airport_transfer' | 'trip_hotel'>;
  verifiedDate: string;
  disclaimer: string;
}

export type CityPairsData = typeof defaultData;

export function compareTrainVsFlight(
  input: TrainVsFlightInput,
  data: CityPairsData = defaultData
): TrainVsFlightResult | null {
  const fromCode = input.fromCity.toUpperCase();
  const toCode = input.toCity.toUpperCase();
  if (fromCode === toCode) return null;

  const pair = data.pairs.find(
    (p) =>
      (p.from === fromCode && p.to === toCode) ||
      (p.from === toCode && p.to === fromCode)
  );
  if (!pair) return null;

  const cityMap = new Map(data.cities.map((c) => [c.code, c]));
  const origin = cityMap.get(fromCode)!;
  const dest = cityMap.get(toCode)!;

  const style = input.travelStyle ?? 'solo_light';
  const styleFlightExtra = style === 'family_luggage' ? 20 : style === 'business_fast' ? -15 : 0;
  const styleTrainExtra = style === 'family_luggage' ? 10 : 0;
  const isCrossBorderHK = fromCode === 'HKG' || toCode === 'HKG';
  const hkBorderExtra = isCrossBorderHK ? 35 : 0;

  const trainPre = (input.trainPreBoardMins ?? 35) + styleTrainExtra + hkBorderExtra;
  const trainExit = input.trainArrivalMins ?? 15;
  const trainDoor =
    origin.hsrToCityMins + trainPre + pair.trainMins + trainExit + dest.hsrToCityMins;
  const trainTransferCost = origin.hsrTransferUsd + dest.hsrTransferUsd;

  const train: LegBreakdown = {
    available: true,
    doorToDoorMins: trainDoor,
    segments: {
      toHubMins: origin.hsrToCityMins,
      preBoardMins: trainPre,
      inTransitMins: pair.trainMins,
      exitHubMins: trainExit,
      fromHubMins: dest.hsrToCityMins,
    },
    trueCostUsdMin: pair.trainUsdMin + trainTransferCost,
    trueCostUsdMax: pair.trainUsdMax + trainTransferCost,
  };

  if (!pair.hasDirectFlight) {
    return {
      pairId: pair.id,
      fromCityName: origin.name,
      toCityName: dest.name,
      verdict: 'TAKE_TRAIN',
      timeSavedMins: 0,
      headline: `Take High-Speed Rail — no practical direct flight between ${origin.name} and ${dest.name}`,
      routeNote: pair.routeNote,
      train,
      flight: {
        available: false,
        doorToDoorMins: 0,
        segments: { toHubMins: 0, preBoardMins: 0, inTransitMins: 0, exitHubMins: 0, fromHubMins: 0 },
        trueCostUsdMin: 0,
        trueCostUsdMax: 0,
      },
      commercialHooks: ['trip_hsr', 'trip_hotel'],
      verifiedDate: data.meta.verifiedDate,
      disclaimer: data.meta.disclaimer,
    };
  }

  const flightPre = Math.max(60, (input.airportPreFlightMins ?? 100) + styleFlightExtra + hkBorderExtra);
  const flightExit = (input.airportArrivalMins ?? 35) + (style === 'family_luggage' ? 10 : 0);
  const flightDoor =
    origin.airportToCityMins + flightPre + pair.flightMins + flightExit + dest.airportToCityMins;
  const bagFee = input.checkedBagUsd ?? (style === 'family_luggage' ? 15 : 0);
  const flightTransferCost = origin.airportTransferUsd + dest.airportTransferUsd + bagFee;

  const flight: LegBreakdown = {
    available: true,
    doorToDoorMins: flightDoor,
    segments: {
      toHubMins: origin.airportToCityMins,
      preBoardMins: flightPre,
      inTransitMins: pair.flightMins,
      exitHubMins: flightExit,
      fromHubMins: dest.airportToCityMins,
    },
    trueCostUsdMin: pair.flightUsdMin + flightTransferCost,
    trueCostUsdMax: pair.flightUsdMax + flightTransferCost,
  };

  const diff = flightDoor - trainDoor; // > 0 means train is faster door-to-door
  let verdict: TransportVerdict;
  let headline: string;
  let timeSavedMins: number;

  if (diff >= -30) {
    // Within 30 mins of flying, HSR wins on reliability, baggage ease, and city-center access
    verdict = 'TAKE_TRAIN';
    timeSavedMins = Math.max(0, diff);
    headline =
      diff > 0
        ? `Take High-Speed Rail (saves ~${diff} min door-to-door & avoids airport delays)`
        : `Take High-Speed Rail (within ${Math.abs(diff)} min of flying, with far fewer weather delays)`;
  } else if (diff <= -90) {
    verdict = 'TAKE_FLIGHT';
    timeSavedMins = Math.abs(diff);
    headline = `Fly Nonstop (saves ~${Math.round(Math.abs(diff) / 60 * 10) / 10} hours door-to-door)`;
  } else {
    verdict = 'TOSS_UP';
    timeSavedMins = Math.abs(diff);
    headline = `Toss-Up: Flying is ~${Math.abs(diff)} min faster on paper, but HSR is cheaper and delay-resistant`;
  }

  const commercialHooks: TrainVsFlightResult['commercialHooks'] =
    verdict === 'TAKE_FLIGHT'
      ? ['trip_airport_transfer', 'trip_hotel']
      : ['trip_hsr', 'trip_airport_transfer', 'trip_hotel'];

  return {
    pairId: pair.id,
    fromCityName: origin.name,
    toCityName: dest.name,
    verdict,
    timeSavedMins,
    headline,
    routeNote: pair.routeNote,
    train,
    flight,
    commercialHooks,
    verifiedDate: data.meta.verifiedDate,
    disclaimer: data.meta.disclaimer,
  };
}
