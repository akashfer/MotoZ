// Flat island-wide delivery charge in LKR. Also written in the page text of
// index.html, product.html and cart.html - update those too if it changes.
const DELIVERY_CHARGE = 450;

function showToast(message, type = "success") {
  let stack = document.getElementById("toastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toastStack";
    stack.className = "toast-stack";
    stack.setAttribute("role", "status");
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `<span class="toast__icon">${type === "error" ? "!" : "✓"}</span>`;
  const text = document.createElement("span");
  text.textContent = message;
  toast.appendChild(text);

  if (type === "success" && !location.pathname.endsWith("cart.html")) {
    const link = document.createElement("a");
    link.href = "cart.html";
    link.className = "toast__link";
    link.textContent = "View cart";
    toast.appendChild(link);
  }

  stack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  setTimeout(() => {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 300);
  }, 2600);
}

document.addEventListener("scroll", () => {
  document.body.classList.toggle("is-scrolled", window.scrollY > 10);
}, { passive: true });

const WHATSAPP_PHONES = ["94764474693", "94751501176"];
const WHATSAPP_INDEX_KEY = "whatsapp_order_index";

// Round robin across the team numbers. Each browser starts at a random number
// so new customers are split evenly instead of all landing on the first one.
function getNextWhatsappPhone() {
  let current = NaN;
  try {
    current = Number.parseInt(localStorage.getItem(WHATSAPP_INDEX_KEY), 10);
  } catch (err) {
    // Storage blocked - fall through to a random pick.
  }
  if (!Number.isFinite(current)) {
    current = Math.floor(Math.random() * WHATSAPP_PHONES.length);
  }

  const index = current % WHATSAPP_PHONES.length;
  try {
    localStorage.setItem(WHATSAPP_INDEX_KEY, String((index + 1) % WHATSAPP_PHONES.length));
  } catch (err) {
    // Ignore - rotation just won't persist.
  }
  return WHATSAPP_PHONES[index];
}

// Generic "contact us" links marked data-whatsapp pick the next number on click.
document.addEventListener("click", event => {
  const link = event.target.closest("a[data-whatsapp]");
  if (link) link.href = `https://wa.me/${getNextWhatsappPhone()}`;
}, true);

// Footer copyright year stays current without editing the pages.
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-year]").forEach(el => {
    el.textContent = String(new Date().getFullYear());
  });
});
