import { useEffect, useRef, useState } from 'react';
import { buildPath, JobRef, Page, parsePath, Router } from './router';
import { fetchJobByIdPrefix } from './supabase';
import { Job } from './types';

type Options = {
  router: Router;
  page: Page;
  setPage: (page: Page) => void;
  /** The saved job being worked on; null without one. */
  currentJob: JobRef | null;
  /** The job open in the Jobb tab; undefined while it is still loading. */
  openJob: JobRef | null | undefined;
  /** The draft has been restored, so currentJob can be trusted. */
  ready: boolean;
  /** Makes the job the current one. */
  loadJob: (job: Job) => void;
  /** Opens the job in the Jobb tab; null closes it. */
  showJob: (id: string | null) => void;
  /** The bike in the URL could not be opened. */
  onError: (message: string) => void;
};

/**
 * Keeps the URL on the page and bike shown, and follows it when it changes from
 * outside: a link that is opened, or the browser's back and forward.
 */
export function useRouteSync({
  router: { path, navigate },
  page,
  setPage,
  currentJob,
  openJob,
  ready,
  loadJob,
  showJob,
  onError,
}: Options): void {
  const route = parsePath(path);
  const seenPath = useRef(path);
  // Paths written here that have not come back through the router yet.
  const written = useRef<string[]>([]);
  // Bike named by the URL that is not shown yet; the URL is left alone meanwhile.
  const [wanted, setWanted] = useState(route.jobIdPrefix && route.page ? route : null);

  const shownJob = page === 'settings' ? null : page === 'jobs' ? openJob : currentJob;
  const target = shownJob === undefined ? null : buildPath(page, shownJob);

  useEffect(() => {
    if (path !== seenPath.current) {
      seenPath.current = path;
      const index = written.current.indexOf(path);
      if (index >= 0) {
        written.current.splice(0, index + 1);
      } else if (route.page) {
        written.current = [];
        setPage(route.page);
        setWanted(route.jobIdPrefix ? route : null);
        if (route.page !== 'jobs' || !route.jobIdPrefix) showJob(null);
        return;
      }
    }
    if (wanted || target === null) return;
    if (target === (written.current[written.current.length - 1] ?? path)) return;
    // A new page, or a job opened or closed in the Jobb tab, is a step for the
    // back button. The rest only corrects the URL.
    const next = parsePath(target);
    const isStep =
      route.page !== null &&
      (route.page !== page || (page === 'jobs' && route.jobIdPrefix !== next.jobIdPrefix));
    written.current.push(target);
    navigate(target, { replace: !isStep });
  }, [path, target, wanted]);

  const shownId = shownJob?.id;
  useEffect(() => {
    if (!wanted?.jobIdPrefix || !ready) return;
    if (page !== wanted.page || page === 'settings' || shownId?.startsWith(wanted.jobIdPrefix)) {
      setWanted(null);
      return;
    }
    let cancelled = false;
    fetchJobByIdPrefix(wanted.jobIdPrefix)
      .then((job) => {
        if (cancelled) return;
        if (!job) throw new Error('Jobbet finns inte längre.');
        if (page === 'jobs') showJob(job.id);
        else loadJob(job);
      })
      .catch((err) => {
        if (cancelled) return;
        setWanted(null);
        onError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [wanted, ready, page, shownId]);
}
