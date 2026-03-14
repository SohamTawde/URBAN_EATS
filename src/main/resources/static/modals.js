/* ===============================
   CUSTOM MODAL ENGINE (URBAN EATS)
================================ */
function createModalElement(title, message, isConfirm = false) {
    const backdrop = document.createElement("div");
    backdrop.className = "custom-modal-backdrop";
    
    backdrop.innerHTML = `
        <div class="custom-modal">
            <h3>${title}</h3>
            <p>${message}</p>
            <div class="custom-modal-actions">
                ${isConfirm ? `<button class="modal-btn modal-btn-cancel" id="modalCancel">Cancel</button>` : ""}
                <button class="modal-btn modal-btn-confirm" id="modalConfirm">${isConfirm ? "Confirm" : "Got it"}</button>
            </div>
        </div>
    `;
    return backdrop;
}

window.showAlert = (title, message) => {
    return new Promise((resolve) => {
        const modal = createModalElement(title, message, false);
        document.body.appendChild(modal);
        
        // Trigger animation
        setTimeout(() => modal.classList.add("show"), 10);

        const close = () => {
            modal.classList.remove("show");
            setTimeout(() => {
                modal.remove();
                resolve();
            }, 300);
        };

        modal.querySelector("#modalConfirm").onclick = close;
        modal.onclick = (e) => { if(e.target === modal) close(); };
    });
};

window.showConfirm = (title, message) => {
    return new Promise((resolve) => {
        const modal = createModalElement(title, message, true);
        document.body.appendChild(modal);
        
        // Trigger animation
        setTimeout(() => modal.classList.add("show"), 10);

        const close = (result) => {
            modal.classList.remove("show");
            setTimeout(() => {
                modal.remove();
                resolve(result);
            }, 300);
        };

        modal.querySelector("#modalConfirm").onclick = () => close(true);
        modal.querySelector("#modalCancel").onclick = () => close(false);
        modal.onclick = (e) => { if(e.target === modal) close(false); };
    });
};
