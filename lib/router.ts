import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Where the app keeps its path, e.g. "inspection/42-3f9a1c". BikeOffice passes
 * in its own router, so the same path sits under /service there.
 */
export type Router = {
  /** Without a leading slash; empty at the app's root. */
  path: string;
  navigate: (path: string, options: { replace: boolean }) => void;
};

const IS_WEB = Platform.OS === 'web';

const browserPath = () => (IS_WEB ? window.location.pathname.slice(1) : '');

/** The browser's address bar when the app runs on its own; only in memory on native. */
export function useAppRouter(): Router {
  const [path, setPath] = useState(browserPath);

  useEffect(() => {
    if (!IS_WEB) return;
    const onPopState = () => setPath(browserPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return useMemo(
    () => ({
      path,
      navigate: (next, { replace }) => {
        if (IS_WEB) window.history[replace ? 'replaceState' : 'pushState'](null, '', `/${next}`);
        setPath(next);
      },
    }),
    [path]
  );
}

const PAGE_PATHS = {
  jobs: 'jobs',
  note: 'reception',
  inspect: 'inspection',
  jobList: 'job-list',
  messages: 'messages',
  settings: 'settings',
} as const;

export type Page = keyof typeof PAGE_PATHS;

/** A job as the URL needs it: the tag is for the reader, the id finds the job. */
export type JobRef = { id: string; bikeNumber: string };

/** Tags are reused, so the URL also carries the start of the job's id. */
const ID_PREFIX_LENGTH = 6;
const JOB_SLUG = new RegExp(`^(?:\\d+-)?([0-9a-f]{${ID_PREFIX_LENGTH}})$`);

export type Route = { page: Page | null; jobIdPrefix: string | null };

export function parsePath(path: string): Route {
  const [pagePath, slug = ''] = path.split('/');
  const page = (Object.keys(PAGE_PATHS) as Page[]).find((key) => PAGE_PATHS[key] === pagePath);
  return { page: page ?? null, jobIdPrefix: (page && slug.match(JOB_SLUG)?.[1]) ?? null };
}

export function buildPath(page: Page, job: JobRef | null): string {
  if (!job) return PAGE_PATHS[page];
  const idPrefix = job.id.slice(0, ID_PREFIX_LENGTH);
  return `${PAGE_PATHS[page]}/${job.bikeNumber ? `${job.bikeNumber}-` : ''}${idPrefix}`;
}
