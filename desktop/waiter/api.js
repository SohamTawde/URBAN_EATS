"use strict";
// One wire format for browser and Wails, with credentials held by the HTTP cookie jar.
window.urbanClient = function (role) {
  async function call(action, body = {}) {
    const payload = JSON.stringify(body);
    const native = window.go?.bridge?.Client;
    let result;
    const status = (online) =>
      window.dispatchEvent(
        new CustomEvent("urban-connection", { detail: online }),
      );
    try {
      if (native) {
        result = JSON.parse(await native.Call(action, payload));
      } else {
        const response = await fetch("/api/" + role + "/" + action, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Urban": "1" },
          body: payload,
          signal: AbortSignal.timeout(28000),
        });
        result = await response.json();
      }
    } catch {
      status(false);
      throw Error(
        "Cannot reach Urban Eats. Check that UrbanEats-API is running.",
      );
    }
    status(!result.error?.includes("MongoDB"));
    if (result.error) throw Error(result.error);
    return result.data;
  }
  // A staff login screen has no active data subscription. Recheck the
  // service until login, clearing only warnings owned by this monitor.
  function monitorLogin(visible, hint) {
    let warning = "",
      checking = false,
      timer;
    const clearWarning = () => {
      if (warning && hint.textContent === warning) hint.textContent = "";
      warning = "";
    };
    window.addEventListener("urban-connection", (e) => {
      if (e.detail) clearWarning();
    });
    async function probe() {
      if (checking) return;
      clearTimeout(timer);
      checking = true;
      try {
        if (visible() && !document.hidden) await call("watch");
      } catch (e) {
        if (visible() && (!hint.textContent || hint.textContent === warning)) {
          warning = e.message;
          hint.textContent = warning;
        }
      } finally {
        checking = false;
        timer = setTimeout(probe, warning ? 3000 : 15000);
      }
    }
    window.addEventListener("pageshow", probe);
    window.addEventListener("online", probe);
    document.addEventListener("visibilitychange", probe);
  }
  function watch(ready, refresh, offline) {
    let active = true,
      rev = "",
      pending = false;
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    window.addEventListener("pagehide", () => {
      active = false;
    });
    window.addEventListener("pageshow", () => {
      active = true;
      pending = true;
    });
    document.addEventListener("visibilitychange", () => {
      pending = true;
    });
    (async () => {
      while (true) {
        if (!active || document.hidden || !ready()) {
          pending = true;
          await delay(450);
          continue;
        }
        try {
          if (pending) {
            pending = false;
            await refresh();
            continue;
          }
          const next = await call("watch", { Revision: rev });
          if (next !== rev) pending = true;
          rev = next;
        } catch (e) {
          rev = "";
          pending = true;
          offline?.(String(e));
          await delay(3000);
        }
      }
    })();
  }
  return {
    call,
    watch,
    monitorLogin,
    Login: (Email, Password) => call("login", { Email, Password }),
    Logout: () => call("logout"),
    Service: () => call("service"),
    Workspace: () => call("workspace"),
    Advance: (ID, Previous) => call("advance", { ID, Previous }),
    SaveDish: (ID, Name, Category, Price, Eta, Veg, Available, Version) =>
      call("save", { ID, Name, Category, Price, Eta, Veg, Available, Version }),
    Reply: (ID, Message) => call("reply", { ID, Message }),
    Send: (Table, ID, Lines) => call("send", { Table, ID, Lines }),
    Serve: (Table, ID) => call("serve", { Table, ID }),
    Cash: (Table, IDs) => call("cash", { Table, IDs }),
  };
};
