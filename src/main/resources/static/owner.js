// owner.js - Owner dashboard with Add / Edit / Delete (JWT protected)
// (Updated: image upload + preview support)

const PLACEHOLDER_IMG = "/assets/no-image.jpeg";

async function apiFetch(url, options = {}) {
    const token = localStorage.getItem("jwt");
    const headers = { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) };
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(txt || `HTTP ${res.status}`);
    }
    try {
        return await res.json();
    } catch {
        return {};
    }
}

// normalize image path: if starts with http or absolute (/), keep, else prefix /assets/
function normalizeImgPathLocal(img) {
    if (!img) return PLACEHOLDER_IMG;
    img = String(img).trim();
    if (img === "") return PLACEHOLDER_IMG;
    if (/^https?:\/\//i.test(img) || img.startsWith("/")) return img;
    return "/assets/" + img;
}

// small helpers
function escapeHtml(s) {
    if (!s) return "";
    return String(s).replace(/[&<>"']/g, (m) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
}

function setImagePreview(previewEl, imgPath) {
    if (!previewEl) return;
    const src = imgPath ? (imgPath.startsWith('/') || /^https?:\/\//i.test(imgPath) ? imgPath : '/assets/' + imgPath) : PLACEHOLDER_IMG;
    previewEl.src = src;
    previewEl.onerror = () => { previewEl.onerror = null; previewEl.src = PLACEHOLDER_IMG; };
}

// file upload helper — returns returned JSON { path: "/assets/uploads/..." }
async function uploadImageFile(file) {
    if (!file) throw new Error("No file");
    const fd = new FormData();
    fd.append("file", file);
    const token = localStorage.getItem("jwt");
    const headers = token ? { Authorization: "Bearer " + token } : {};
    const res = await fetch("/api/images/upload", { method: "POST", headers, body: fd });
    if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(txt || `Upload failed ${res.status}`);
    }
    return await res.json();
}

// simple toast
function toast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    t.style.position = "fixed";
    t.style.right = "20px";
    t.style.bottom = "20px";
    t.style.background = "var(--primary)";
    t.style.color = "#fff";
    t.style.padding = "10px 14px";
    t.style.borderRadius = "8px";
    t.style.zIndex = 9999;
    t.style.transition = "opacity 200ms";
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 1300);
}

// MAIN
document.addEventListener("DOMContentLoaded", () => {
    // role guard
    const role = (localStorage.getItem("userRole") || "USER").toUpperCase();
    if (role !== "OWNER") {
        alert("Access denied: only owners can view the dashboard.");
        window.location.href = "index.html";
        return;
    }

    const ownerName = localStorage.getItem("userName") || "Owner";
    const ownerWelcomeEl = document.getElementById("ownerWelcome");
    if (ownerWelcomeEl) ownerWelcomeEl.textContent = `Hi, ${ownerName}`;

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("jwt");
            localStorage.removeItem("userName");
            localStorage.removeItem("userEmail");
            localStorage.removeItem("userRole");
            window.location.href = "index.html";
        });
    }

    // Add form elements
    const foodImgField = document.getElementById("foodImg");
    const foodImgFile = document.getElementById("foodImgFile");
    const foodImgPreview = document.getElementById("foodImgPreview");

    if (foodImgField && foodImgPreview) {
        foodImgField.addEventListener("input", () => setImagePreview(foodImgPreview, foodImgField.value));
    }
    if (foodImgFile && foodImgPreview) {
        foodImgFile.addEventListener("change", async (ev) => {
            const f = ev.target.files && ev.target.files[0];
            if (!f) return;
            // local preview
            const url = URL.createObjectURL(f);
            foodImgPreview.src = url;
            try {
                const body = await uploadImageFile(f);
                if (body && body.path) {
                    foodImgField.value = body.path;
                    setImagePreview(foodImgPreview, body.path);
                    toast("Image uploaded");
                } else {
                    throw new Error("Upload response missing path");
                }
            } catch (err) {
                console.error("Upload error", err);
                alert("Image upload failed: " + err.message);
                foodImgPreview.src = PLACEHOLDER_IMG;
            }
        });
    }

    // Edit modal elements
    const editImgField = document.getElementById("editImg");
    const editImgFile = document.getElementById("editImgFile");
    const editImgPreview = document.getElementById("editImgPreview");

    if (editImgField && editImgPreview) {
        editImgField.addEventListener("input", () => setImagePreview(editImgPreview, editImgField.value));
    }
    if (editImgFile && editImgPreview) {
        editImgFile.addEventListener("change", async (ev) => {
            const f = ev.target.files && ev.target.files[0];
            if (!f) return;
            const url = URL.createObjectURL(f);
            editImgPreview.src = url;
            try {
                const body = await uploadImageFile(f);
                if (body && body.path) {
                    editImgField.value = body.path;
                    setImagePreview(editImgPreview, body.path);
                    toast("Image uploaded");
                } else {
                    throw new Error("Upload response missing path");
                }
            } catch (err) {
                console.error("Upload error", err);
                alert("Image upload failed: " + err.message);
                editImgPreview.src = PLACEHOLDER_IMG;
            }
        });
    }

    // Add form submit
    const addFoodForm = document.getElementById("addFoodForm");
    if (addFoodForm) {
        addFoodForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const payload = {
                name: document.getElementById("foodName").value.trim(),
                price: Number(document.getElementById("foodPrice").value) || 0,
                category: document.getElementById("foodCategory").value.trim() || "General",
                img: document.getElementById("foodImg").value.trim(),
                veg: !!document.getElementById("foodVeg").checked,
                rating: Number(document.getElementById("foodRating").value) || 0,
                eta: Number(document.getElementById("foodEta").value) || 20
            };
            // inside addFoodForm submit handler (replace current try/catch)
            try {
                const payload = {
                    name: document.getElementById("foodName").value.trim(),
                    price: Number(document.getElementById("foodPrice").value) || 0,
                    category: document.getElementById("foodCategory").value.trim() || "General",
                    img: document.getElementById("foodImg").value.trim(),
                    veg: !!document.getElementById("foodVeg").checked,
                    rating: Number(document.getElementById("foodRating").value) || 0,
                    eta: Number(document.getElementById("foodEta").value) || 20
                };

                console.log("[owner] POST /api/menu payload:", payload, "jwt?", !!localStorage.getItem("jwt"));
                // use fetch directly here so we can inspect status/text if needed
                const res = await fetch("/api/menu", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(localStorage.getItem("jwt") ? { Authorization: "Bearer " + localStorage.getItem("jwt") } : {})
                    },
                    body: JSON.stringify(payload)
                });

                const text = await res.text().catch(()=>"");
                let body;
                try { body = JSON.parse(text); } catch (e) { body = text; }
                console.log("[owner] /api/menu response:", res.status, body);

                if (!res.ok) {
                    // show server message if any
                    const message = (body && body.message) ? body.message : (typeof body === "string" ? body : JSON.stringify(body));
                    throw new Error(`Add failed: ${res.status} ${message}`);
                }

                // success path
                addFoodForm.reset();
                if (foodImgPreview) setImagePreview(foodImgPreview, "");
                loadMenu();
                toast("Item added");
            } catch (err) {
                console.error("[owner] add failed:", err);
                alert(err.message || "Add failed (see console)");
            }

        });
    }

    // Refresh button
    const refreshBtn = document.getElementById("refreshMenu");
    if (refreshBtn) refreshBtn.addEventListener("click", loadMenu);

    // Edit modal cancel
    const cancelEditBtn = document.getElementById("cancelEdit");
    if (cancelEditBtn) cancelEditBtn.addEventListener("click", () => closeEditModal());

    // Edit form submit
    const editFoodForm = document.getElementById("editFoodForm");
    if (editFoodForm) {
        editFoodForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = document.getElementById("editId").value;
            if (!id) return;
            const payload = {
                name: document.getElementById("editName").value.trim(),
                price: Number(document.getElementById("editPrice").value) || 0,
                category: document.getElementById("editCategory").value.trim() || "General",
                img: document.getElementById("editImg").value.trim(),
                veg: !!document.getElementById("editVeg").checked,
                rating: Number(document.getElementById("editRating").value) || 0,
                eta: Number(document.getElementById("editEta").value) || 20
            };
            try {
                await apiFetch(`/api/menu/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                closeEditModal();
                loadMenu();
                toast("Item updated");
            } catch (err) {
                alert("Update failed: " + err.message);
            }
        });
    }

    // initial load
    loadMenu();
});

// load menu and render
async function loadMenu() {
    const host = document.getElementById("ownerMenuList");
    if (!host) return;
    host.innerHTML = `<div class="glass p-4 rounded-2xl">Loading menu…</div>`;
    try {
        const items = await apiFetch("/api/menu");
        renderMenu(items || []);
    } catch (err) {
        host.innerHTML = `<div class="glass p-4 rounded-2xl text-red-500">Failed to load menu: ${escapeHtml(err.message)}</div>`;
    }
}

function renderMenu(items) {
    const host = document.getElementById("ownerMenuList");
    if (!host) return;
    if (!items || items.length === 0) {
        host.innerHTML = `<div class="glass p-4 rounded-2xl">No items yet.</div>`;
        return;
    }

    host.innerHTML = items.map(it => {
        const img = normalizeImgPathLocal(it.img || "");
        // encode item safely to pass into onclick; use encodeURIComponent(JSON.stringify(...))
        const encoded = encodeURIComponent(JSON.stringify(it));
        return `
      <div class="glass p-4 rounded-2xl flex items-center justify-between">
        <div class="flex items-center gap-4">
          <img src="${img}" alt="${escapeHtml(it.name)}" class="w-20 h-16 object-cover rounded-xl" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" />
          <div>
            <div class="font-semibold">${escapeHtml(it.name)}</div>
            <div class="text-sm text-zinc-500">₹${it.price} • ${escapeHtml(it.category)} ${it.veg ? "🌱" : "🍗"} • ⭐ ${it.rating} • ${it.eta}m</div>
          </div>
        </div>
        <div class="flex gap-2">
          <button class="px-3 py-1 border rounded" onclick="openEditModal('${it.id}', '${encoded}')">Edit</button>
          <button class="px-3 py-1 bg-red-500 text-white rounded" onclick="deleteFood('${it.id}')">Delete</button>
        </div>
      </div>`;
    }).join("");
}

// open edit modal and populate fields
function openEditModal(id, encodedJson) {
    let item = null;
    try {
        item = JSON.parse(decodeURIComponent(encodedJson));
    } catch (e) {
        console.warn("Failed to decode item for edit:", e);
        item = null;
    }
    document.getElementById("editId").value = id;
    document.getElementById("editName").value = item?.name || "";
    document.getElementById("editPrice").value = item?.price ?? 0;
    document.getElementById("editCategory").value = item?.category || "";
    document.getElementById("editImg").value = item?.img || "";
    document.getElementById("editVeg").checked = !!item?.veg;
    document.getElementById("editRating").value = item?.rating ?? 0;
    document.getElementById("editEta").value = item?.eta ?? 20;

    // preview image
    const preview = document.getElementById("editImgPreview");
    if (preview) setImagePreview(preview, item?.img || "");

    const modal = document.getElementById("editModal");
    if (modal) {
        modal.classList.remove("hidden");
        modal.style.display = "flex";
        modal.scrollTop = 0;
    }
}

// close edit modal
function closeEditModal() {
    const modal = document.getElementById("editModal");
    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "none";
    }
    const form = document.getElementById("editFoodForm");
    if (form) form.reset();
    const preview = document.getElementById("editImgPreview");
    if (preview) setImagePreview(preview, "");
}

// delete endpoint
async function deleteFood(id) {
    if (!confirm("Delete this item?")) return;
    try {
        await apiFetch(`/api/menu/${id}`, { method: "DELETE" });
        loadMenu();
        toast("Item deleted");
    } catch (err) {
        alert("Delete failed: " + err.message);
    }
}
