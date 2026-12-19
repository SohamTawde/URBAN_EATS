/**
 * Custom "Figma-style" Cursor Logic
 * Propagated from landing page to all customer-side pages.
 */
document.addEventListener("DOMContentLoaded", () => {
  // The original website uses native CSS cursors, including during navigation.
  if (!document.body.hasAttribute("data-connected") && location.protocol !== "file:") return;
  // Only enable on desktop (non-touch devices)
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;

  // Inject cursor element if not present
  let cursor = document.getElementById("custom-cursor");
  if (!cursor) {
    cursor = document.createElement("div");
    cursor.id = "custom-cursor";
    document.body.appendChild(cursor);
  }

  // Enable custom cursor styles

  // Track mouse movement
  window.addEventListener("mousemove", (e) => {
    requestAnimationFrame(() => {
      document.body.classList.add("custom-cursor-active");
      cursor.style.display = "block";
      cursor.style.left = e.clientX + "px";
      cursor.style.top = e.clientY + "px";
    });
  });

  document.addEventListener("mouseleave", () => {
    cursor.style.display = "none";
    document.body.classList.remove("custom-cursor-active");
  });
  // Handle click animation
  window.addEventListener("mousedown", () => cursor.classList.add("clicking"));
  window.addEventListener("mouseup", () => cursor.classList.remove("clicking"));

  // Handle seat hover to shift to thumb cursor
  document.addEventListener("mouseover", (e) => {
    if (e.target.closest(".seat")) {
      cursor.classList.add("pointer-thumb");
    }
  });

  document.addEventListener("mouseout", (e) => {
    if (e.target.closest(".seat")) {
      cursor.classList.remove("pointer-thumb");
    }
  });
});
