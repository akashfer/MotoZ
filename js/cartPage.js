function formatPrice(value) {
  return `${value.toLocaleString("en-LK")} LKR`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[ch]);
}

// Items added before photos were stored in the cart get one from the sheet.
function cartItemImage(item) {
  if (item.image) return item.image;
  const product = (window.PRODUCTS || []).find(p => String(p.id) === String(item.productId));
  return product ? product.images[0] : "logo.png";
}

function renderCartPage() {
  const cart = getCart();
  const list = document.getElementById("cartList");
  const summary = document.getElementById("cartSummary");
  const empty = document.getElementById("emptyState");
  const checkout = document.getElementById("checkoutSection");

  if (!list || !summary || !empty) return;

  if (cart.length === 0) {
    list.innerHTML = "";
    summary.innerHTML = "";
    empty.style.display = "block";
    if (checkout) checkout.style.display = "none";
    return;
  }

  empty.style.display = "none";
  if (checkout) checkout.style.display = "";
  list.innerHTML = "";

  cart.forEach(item => {
    const row = document.createElement("div");
    row.className = "cart-item";
    const showColor = item.color && item.color !== "Default";

    row.innerHTML = `
      <img class="cart-item__image zoomable" data-lightbox="true" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async">
      <div class="cart-item__info">
        <div class="cart-item__name">${escapeHtml(item.name)}</div>
        ${showColor ? `<div class="cart-item__color">Color: ${escapeHtml(item.color)}</div>` : ""}
        <div class="cart-item__price">${formatPrice(item.price)} each${item.oldPrice > item.price ? ` <s>${formatPrice(item.oldPrice)}</s>` : ""}</div>
      </div>
      <div class="qty-stepper">
        <button type="button" data-step="-1" aria-label="Decrease quantity">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-step="1" aria-label="Increase quantity">+</button>
      </div>
      <div class="cart-item__total">${formatPrice(item.price * item.quantity)}</div>
      <button type="button" class="cart-item__remove" aria-label="Remove item">✕</button>
    `;

    setProductImage(row.querySelector("img"), cartItemImage(item), "thumb");

    row.querySelectorAll("[data-step]").forEach(button => {
      button.addEventListener("click", () => {
        updateCartQuantity(item.productId, item.color, item.quantity + Number(button.dataset.step));
        renderCartPage();
      });
    });

    row.querySelector(".cart-item__remove").addEventListener("click", () => {
      removeFromCart(item.productId, item.color);
      renderCartPage();
    });

    list.appendChild(row);
  });

  const totals = cartTotals(cart);
  const deliveryCharge = DELIVERY_CHARGE;
  const savings = cart.reduce(
    (sum, item) => sum + (item.oldPrice > item.price ? (item.oldPrice - item.price) * item.quantity : 0),
    0
  );
  summary.innerHTML = `
    <div class="summary-row"><span>Items</span><span>${totals.totalItems}</span></div>
    <div class="summary-row"><span>Subtotal</span><span>${formatPrice(totals.totalPrice)}</span></div>
    ${savings ? `<div class="summary-row summary-row--savings"><span>You save</span><span>${formatPrice(savings)}</span></div>` : ""}
    <div class="summary-row"><span>Delivery</span><span>${formatPrice(deliveryCharge)}</span></div>
    <div class="summary-row summary-row--total"><span>Grand Total</span><span>${formatPrice(totals.totalPrice + deliveryCharge)}</span></div>
  `;
}

document.addEventListener("DOMContentLoaded", async () => {
  renderCartPage();
  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
    renderCartPage();
  }
});
