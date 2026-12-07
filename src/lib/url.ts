/**
 * Prefix an internal path with the site base (GitHub Pages serves under
 * /millennium/). Page paths get a trailing slash, matching how they are
 * built (dir/index.html), so neither the dev server nor Pages redirects.
 */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  let p = path.replace(/^\//, '');
  const [pathname, hash = ''] = p.split('#');
  p = pathname && !/\.[a-z0-9]+$/i.test(pathname) && !pathname.endsWith('/') ? `${pathname}/` : pathname;
  return (p ? `${base}/${p}` : `${base}/`) + (hash ? `#${hash}` : '');
}
