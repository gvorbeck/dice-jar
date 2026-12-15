import { useEffect } from 'react';

/** How an app names its tabs. `sep` is the app's own look; `home` is the title of the home page. */
export interface Site {
  name: string;
  sep: string;
  home: string;
}

/** Sets the tab title: the page title then the site name, or the home title. Description and link-preview tags stay static in index.html. */
export const useSiteTitle = (site: Site, title?: string) => {
  const text = title ? `${title}${site.sep}${site.name}` : site.home;
  useEffect(() => {
    document.title = text;
  }, [text]);
};
