const DELIVERY_CHARGE = 450;

function buildWhatsappMessage(cart, customer) {
  const totals = cartTotals(cart);
  const grandTotal = totals.totalPrice + DELIVERY_CHARGE;

  let message = "Hello, I want to place an order.\n\nOrder Details:\n\n";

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

  const message = buildWhatsappMessage(cart, customer);
  const phone = getNextWhatsappPhone();
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
}

function setupWhatsappButton() {
  const button = document.getElementById("sendWhatsapp");
  if (!button) return;
  button.addEventListener("click", sendOrderToWhatsapp);
}

document.addEventListener("DOMContentLoaded", setupWhatsappButton);

