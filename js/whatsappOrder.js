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
  message += `Payment: ${customer.payment}\n`;

  return message;
}

// Accepts the ways people write Sri Lankan numbers: 0771234567, 077 123 4567,
// +94 77 123 4567, 94771234567 or 771234567.
function isValidSriLankanPhone(value) {
  const digits = value.replace(/[\s\-().]/g, "");
  return /^(?:\+?94|0)?[1-9]\d{8}$/.test(digits);
}

const FIELD_ERRORS = {
  name: "Please enter your name.",
  phone: "Please enter your phone number.",
  city: "Please enter your nearest city.",
  address: "Please enter your delivery address."
};

function setFieldError(key, message) {
  const input = document.getElementById(CUSTOMER_FIELDS[key]);
  const error = document.getElementById(`${CUSTOMER_FIELDS[key]}Error`);
  if (!input) return;
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (error) {
    error.textContent = message || "";
    error.hidden = !message;
  }
}

// Returns true when every field is filled in correctly; otherwise marks the
// wrong fields and moves the cursor to the first one.
function validateCustomer(customer) {
  let firstInvalid = null;
  Object.keys(CUSTOMER_FIELDS).forEach(key => {
    let message = "";
    if (!customer[key]) message = FIELD_ERRORS[key];
    else if (key === "phone" && !isValidSriLankanPhone(customer.phone)) {
      message = "Please enter a valid phone number, e.g. 077 123 4567.";
    }
    setFieldError(key, message);
    if (message && !firstInvalid) firstInvalid = key;
  });

  if (firstInvalid) {
    document.getElementById(CUSTOMER_FIELDS[firstInvalid]).focus();
    return false;
  }
  return true;
}

function selectedPayment() {
  const checked = document.querySelector('input[name="payment"]:checked');
  return checked ? checked.value : "Cash on delivery";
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
    address: (document.getElementById("customerAddress")?.value || "").trim(),
    payment: selectedPayment()
  };

  if (!validateCustomer(customer)) {
    showToast("Please check the highlighted details.", "error");
    return;
  }

  const orderId = createOrderId();
  const message = buildWhatsappMessage(cart, customer, orderId);
  const phone = getNextWhatsappPhone();
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
  showOrderSent(orderId, url);
}

// Stays on the cart page after WhatsApp opens, because the order only counts
// once the customer presses Send there.
function showOrderSent(orderId, url) {
  const panel = document.getElementById("orderSent");
  if (!panel) return;
  document.getElementById("orderSentId").textContent = `#${orderId}`;
  document.getElementById("orderSentReopen").href = url;
  panel.hidden = false;
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideOrderSent() {
  const panel = document.getElementById("orderSent");
  if (panel) panel.hidden = true;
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

  // Clear a field's error as soon as the customer starts fixing it.
  Object.keys(CUSTOMER_FIELDS).forEach(key => {
    document.getElementById(CUSTOMER_FIELDS[key])?.addEventListener("input", () => setFieldError(key, ""));
  });

  // The prepared message no longer matches once the cart changes.
  document.addEventListener("cart:changed", hideOrderSent);

  document.getElementById("orderSentDone")?.addEventListener("click", () => {
    saveCart([]);
    renderCartPage();
    showToast("Thanks for your order! We'll reply on WhatsApp soon.");
  });
}

document.addEventListener("DOMContentLoaded", setupWhatsappButton);

