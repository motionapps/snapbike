import { BikeData } from './bikeAnalysis';
import { Job } from './types';

/** One job per bike, the latest. The same brand, type and colour counts as the same bike. */
export function distinctBikes(jobs: Job[]): Job[] {
  const seen = new Set<string>();
  return jobs.filter((job) => {
    if (!job.bike) return false;
    const { brand, bike_type, color } = job.bike.bike;
    const key = [brand.trim().toLowerCase(), bike_type, color].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** An earlier job's bike for a new job, without what that job's recording said. */
export function reusedBike(data: BikeData): BikeData {
  const { from_recording: _dropped, ...bike } = data.bike;
  return { ...data, bike };
}
