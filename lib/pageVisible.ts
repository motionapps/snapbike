import { createContext } from 'react';

/** False while a tab's page is mounted but hidden, so entrance animations can wait for it. */
export const PageVisibleContext = createContext(true);
