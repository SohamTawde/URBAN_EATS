function endShift() {
    sessionStorage.removeItem("urbanStaffToken");
    sessionStorage.removeItem("urbanStaffName");
    if (document.body.classList.contains("kitchen")) {
        location.replace("/waiter.html#kitchen");
    } else {
        history.replaceState(null, "", "/waiter.html");
        location.reload();
    }
}
async function staffFetch(path, options = {}) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin) throw new Error("Invalid staff destination");
    const token = sessionStorage.getItem("urbanStaffToken");
    if (!token) { endShift(); throw new Error("Sign in required"); }
    const headers = new Headers(options.headers);
    headers.set("Authorization", "Bearer " + token);
    const response = await fetch(url, {...options, headers, redirect:"error", cache:"no-store"});
    if ([401,403].includes(response.status)) endShift();
    return response;
}
if (document.body.classList.contains("kitchen") && !sessionStorage.getItem("urbanStaffToken")) endShift();
