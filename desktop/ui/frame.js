// The shared page also runs in ordinary browsers, where the OS already owns the frame.
(() => {
  function mount() {
    const rt = window.runtime,
      client = window.go?.bridge?.Client;
    if (
      !rt?.WindowMinimise ||
      !client?.FrameReady ||
      document.querySelector("#ueBar")
    )
      return;
    const role = document.querySelector("#desk")
      ? "Owner"
      : document.querySelector("#pos")
        ? "Waiter"
        : "Customer";
    const body = document.body;
    body.dataset.window = role;
    const icon = (path) =>
      '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25"><path d="' +
      path +
      '"/></svg>';
    const large = "M3 3h10v10H3z",
      small = "M3 5h8v8H3zM5 5V3h8v8h-2";
    const close = "M3 3l10 10m0-10L3 13";
    body.insertAdjacentHTML(
      "afterbegin",
      `
 <div id="ueBar" role="group" aria-label="Window controls">
 <div id="ueDrag"><img width="23" height="23" alt="" src="${role === "Customer" ? "assets/sunburst/" : ""}urban.svg">
 <span>Urban Eats</span><i></i>${role}</div>
 ${role === "Waiter" ? '<button id="ueLink" aria-label="Connection details" title="Connection details"><i></i><span>Connecting</span></button>' : ""}
 <button id="ueMin" title="Minimize" aria-label="Minimize">${icon("M2.5 8.5h11")}</button>
 <button id="ueMax" title="Maximize" aria-label="Maximize">${icon(large)}</button>
 <button id="ueClose" title="Close" aria-label="Close window">${icon(close)}</button></div>
 <dialog id="uePopup" aria-labelledby="ueHeading" aria-describedby="ueText">
 <div class="ue-top"><span>Urban Eats &nbsp; / &nbsp; ${role}</span><button aria-label="Dismiss">${icon(close)}</button></div>
 <h2 id="ueHeading"></h2><p id="ueText"></p>
 <div class="ue-buttons"><button id="ueStay" autofocus>Stay</button><button id="ueAccept"></button></div></dialog>`,
    );
    const get = (id) => document.getElementById(id),
      popup = get("uePopup"),
      max = get("ueMax"),
      accept = get("ueAccept"),
      link = get("ueLink");
    const dismiss = () => popup.close();
    const setState = (online) => {
      link.dataset.online = String(online);
      link.querySelector("span").textContent = online ? "Connected" : "Offline";
    };
    if (link)
      window.addEventListener("urban-connection", (e) => setState(e.detail));
    async function check() {
      try {
        await window.urbanClient(role.toLowerCase()).call("watch");
        setState(true);
      } catch {
        setState(false);
      }
    }
    const update = async () => {
      const big = await rt.WindowIsMaximised();
      max.setAttribute(
        "aria-label",
        (max.title = big ? "Restore" : "Maximize"),
      );
      max.innerHTML = icon(big ? small : large);
    };
    function show(exit) {
      const online = link?.dataset.online === "true";
      get("ueHeading").textContent = exit
        ? "Close Urban Eats?"
        : online
          ? "Connected to Urban Eats"
          : "Service unavailable";
      get("ueText").textContent = exit
        ? {
            Owner:
              "Saved changes will stay in the restaurant workspace. Any unfinished edits will be lost.",
            Waiter:
              "Unsent dishes will be discarded. Tickets already sent to the kitchen will stay open.",
            Customer:
              "Your bag and unfinished forms will be cleared. Confirmed orders and reservations will stay in your account.",
          }[role]
        : online
          ? "This window is connected to the shared API. Menu, ticket and reservation changes refresh automatically."
          : "Check that UrbanEats-API and MongoDB are running, then retry.";
      get("ueStay").textContent = exit ? "Keep working" : "Done";
      accept.textContent = exit ? "Close app" : "Check again";
      accept.onclick = async () => {
        accept.disabled = true;
        try {
          if (exit) {
            await client.ApproveExit();
            rt.Quit();
          } else {
            await check();
            show(false);
          }
        } catch {
          get("ueText").textContent =
            "Unable to close this window. Please try again.";
        } finally {
          accept.disabled = false;
        }
      };
      if (!popup.open) popup.showModal();
      get("ueStay").focus();
    }
    get("ueStay").onclick = popup.querySelector(".ue-top button").onclick =
      dismiss;
    get("ueClose").onclick = () => show(true);
    get("ueMin").onclick = () => rt.WindowMinimise();
    get("ueDrag").ondblclick = max.onclick = () => rt.WindowToggleMaximise();
    if (link) link.onclick = () => show(false);
    let timer;
    addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(update, 120);
    });
    for (const el of [popup, get("ueBar")])
      el.addEventListener("click", (e) => e.stopPropagation());
    rt.EventsOn("urban:exit", () => show(true));
    client.FrameReady();
    update();
    if (link) check();
    window.dispatchEvent(new Event("resize"));
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", mount);
  else mount();
  window.addEventListener("load", mount, { once: true });
})();
