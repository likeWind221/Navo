export function nodeRouteParams(url = new URL(location.href)): URLSearchParams {
  return url.protocol === "file:" ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
}

export function updateNodeRoute(update: (params: URLSearchParams) => void): void {
  const url = new URL(location.href);
  const params = nodeRouteParams(url);
  update(params);
  if (url.protocol === "file:") url.hash = params.toString();
  history.replaceState(null, "", url);
}
