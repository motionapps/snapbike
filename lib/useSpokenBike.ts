import { useCallback, useMemo } from 'react';
import { useOrderContext } from './orderContext';
import { classifySpokenBike, hasSpoken, joinSpoken, SpokenBike, SpokenField } from './spokenBike';

/**
 * The gear and electric system picked up from recordings. App.tsx moves what
 * is heard into the bike info, at once or when the bike is added.
 */
export function useSpokenBike() {
  const { bikeAnalysis, spokenBike, setSpokenBike } = useOrderContext();

  /** Classifies a recording and hands the result on; returns everything heard and not yet in the bike info. */
  const hearBike = useCallback(
    async (transcript: string): Promise<SpokenBike> => {
      const spoken = await classifySpokenBike(transcript);
      if (hasSpoken(spoken)) setSpokenBike((current) => joinSpoken(current, spoken));
      return joinSpoken(spokenBike, spoken);
    },
    [spokenBike, setSpokenBike]
  );

  /** What the recordings gave: the bike info's recorded fields, or what waits for a bike. */
  const heardBike = useMemo<SpokenBike>(() => {
    if (bikeAnalysis.status !== 'ready') return spokenBike;
    const { bike } = bikeAnalysis.bike;
    const heard = bike.from_recording ?? {};
    const fields = Object.keys(heard) as SpokenField[];
    return {
      ...Object.fromEntries(
        fields
          .filter((field) => field !== 'electric_system' || bike.electric)
          .map((field) => [field, bike[field]])
      ),
      heard,
    };
  }, [bikeAnalysis, spokenBike]);

  return { hearBike, heardBike };
}
