/** The downloadable review copy navigates within its file. Production uses clean URLs. */
export const offline = () => typeof document !== "undefined" && !!document.getElementById("review-data");
export function currentPath() {
  return offline() ? location.hash.slice(1).split(/[?#]/)[0] || "/" : location.pathname;
}
export function pushPath(path: string) {
  history.pushState(null, "", offline() ? "#" + path : path);
}
export function home() {
  if (offline()) {
    location.hash = "/";
    return;
  }
  location.assign("/");
}
