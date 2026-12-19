// Run in the head so a cached document can set its direction before first paint.
(() => {
  const root = document.documentElement;
  const nav = window.navigation;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wasTraversal = () =>
    performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const back = () => {
    const activation = nav?.activation;
    if (!activation?.from || !activation.entry) return wasTraversal();
    return (
      activation.navigationType === "traverse" &&
      activation.from.index > activation.entry.index
    );
  };
  function reveal(reverse, native) {
    if (reduced.matches || !reverse) return;
    root.classList.add("history-back");
    if (!native) root.classList.add("history-fallback");
  }
  let revealed = false;
  addEventListener("pagereveal", (e) => {
    revealed = true;
    reveal(back(), e.viewTransition);
  });
  addEventListener("pageshow", (e) => {
    if (!("onpagereveal" in window) && !revealed)
      reveal(e.persisted || wasTraversal(), false);
  });
  addEventListener("pagehide", () => {
    revealed = false;
    root.classList.remove("history-back", "history-fallback");
  });
  // A labelled return link should traverse the previous entry if it really
  // points there. A direct visit still has a working ordinary link.
  document.addEventListener("click", (e) => {
    if (
      !nav ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.shiftKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    const link = e.target.closest(
      "a[data-back],.sun-header a[href='index.html']",
    );
    if (!link || link.target || link.hasAttribute("download")) return;
    const prev = nav.entries()[nav.currentEntry.index - 1];
    if (!prev?.url) return;
    const url = new URL(prev.url);
    if (
      url.origin !== location.origin ||
      link.pathname !== url.pathname ||
      link.search !== url.search
    )
      return;
    e.preventDefault();
    history.back();
  });
})();
