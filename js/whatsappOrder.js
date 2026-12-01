const DELIVERY_CHARGE = 450;

function buildWhatsappMessage(cart, customer, orderId) {
  const totals = cartTotals(cart);
  const grandTotal = totals.totalPrice + DELIVERY_CHARGE;

  let message = `Hello, I want to place an order.\nOrder #${orderId}\n\nOrder Details:\n\n`;

  cart.forEach((item, index) => {
    message += `${index + 1}. ${item.name}\n`;
    message += `Color: ${item.color}\n`;
    message += `Qty: ${item.quantity}\n`;
    message += `Price: ${item.price.toLocaleString("en-LK")}\n\n`;
  });

  message += `Total Items: ${totals.totalItems}\n`;
  message += `Subtotal: ${totals.totalPrice.toLocaleString("en-LK")} LKR\n`;
  message += `Delivery Charge: ${DELIVERY_CHARGE.toLocaleString("en-LK")} LKR\n`;
  message += `Grand Total: ${grandTotal.toLocaleString("en-LK")} LKR\n\n`;
  message += `My Name: ${customer.name}\n`;
  message += `My Phone Number: ${customer.phone}\n`;
  message += `Nearest City: ${customer.city}\n`;
  message += `My Address: ${customer.address}\n`;

  return message;
}

function sendOrderToWhatsapp() {
  const cart = getCart();
  if (cart.length === 0) {
    showToast("Your cart is empty.", "error");
    return;
  }

  const customer = {
    name: (document.getElementById("customerName")?.value || "").trim(),
    phone: (document.getElementById("customerPhone")?.value || "").trim(),
    city: (document.getElementById("customerCity")?.value || "").trim(),
    address: (document.getElementById("customerAddress")?.value || "").trim()
  };

  if (!customer.name || !customer.phone || !customer.city || !customer.address) {
    showToast("Please fill in name, phone number, nearest city and address.", "error");
    return;
  }

  const orderId = createOrderId();
  const message = buildWhatsappMessage(cart, customer, orderId);
  const phone = getNextWhatsappPhone();
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
  showToast(`Order #${orderId} ready in WhatsApp - press send there to confirm`);
}

// No backend to hand out sequential numbers, so use date + random code,
// e.g. MZ-261202-K4F7. Unique enough to tell orders apart in WhatsApp.
function createOrderId() {
  const now = new Date();
  const date = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate()]
    .map(part => String(part).padStart(2, "0"))
    .join("");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `MZ-${date}-${code}`;
}

const CUSTOMER_KEY = "motoz_customer";
const CUSTOMER_FIELDS = {
  name: "customerName",
  phone: "customerPhone",
  city: "customerCity",
  address: "customerAddress"
};

// Delivery details stay on this device only, so repeat orders are quicker.
function restoreCustomerDetails() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "{}") || {};
  } catch (err) {
    saved = {};
  }

  Object.entries(CUSTOMER_FIELDS).forEach(([key, id]) => {
    const input = document.getElementById(id);
    if (!input) return;
    if (saved[key] && !input.value) input.value = saved[key];
    input.addEventListener("input", saveCustomerDetails);
  });
}

function saveCustomerDetails() {
  const details = {};
  Object.entries(CUSTOMER_FIELDS).forEach(([key, id]) => {
    details[key] = (document.getElementById(id)?.value || "").trim();
  });
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(details));
  } catch (err) {
    // Not saved - the form still works for this order.
  }
}

function setupWhatsappButton() {
  const button = document.getElementById("sendWhatsapp");
  if (!button) return;
  button.addEventListener("click", sendOrderToWhatsapp);
  restoreCustomerDetails();
}

document.addEventListener("DOMContentLoaded", setupWhatsappButton);

