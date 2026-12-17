const createForm = document.querySelector("#item-create-form");
const createDialog = document.querySelector("#item-create-dialog");
const editDialog = document.querySelector("#item-edit-dialog");
const editForm = document.querySelector("#item-edit-form");
const stockDialog = document.querySelector("#stock-dialog");
const stockForm = document.querySelector("#stock-form");
let editingId = null;
let stockItemId = null;

const detailsDialog = document.querySelector("#item-details-view-dialog");

function payload(form) {
  const data = Object.fromEntries(new FormData(form));
  for (const field of ["purchase_price", "selling_price_wholesale", "selling_price_retail", "wholesale_threshold", "quantity"]) {
    if (field in data) data[field] = Number(data[field]);
  }
  data.category_id = data.category_id ? Number(data.category_id) : null;
  return data;
}

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  if (!response.ok) { let body; try { body = await response.json(); } catch {} throw new Error(body?.detail || `Request failed (${response.status})`); }
  if (response.status !== 204) return response.json();
}

if (createForm && createDialog) {
  document.querySelector("[data-add-item]").addEventListener("click", () => {
    createForm.reset();
    document.querySelector("#item-create-error").textContent = "";
    createDialog.showModal();
  });

  document.querySelector("[data-cancel-item-create]").addEventListener("click", () => {
    createDialog.close();
  });

  createForm.addEventListener("submit", async event => {
    event.preventEventDefault?.();
    event.preventDefault();
    const submitButton = document.querySelector("#create-item-submit");
    submitButton.disabled = true;
    try {
      await api("/items/create", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(payload(createForm)) });
      createDialog.close();
      location.reload();
    }
    catch (error) { document.querySelector("#item-create-error").textContent = error.message; }
    finally { submitButton.disabled = false; }
  });
}

document.querySelectorAll("[data-edit-item]").forEach(button => button.addEventListener("click", () => {
  editingId = button.dataset.id;
  editForm.elements.namedItem("name").value = button.dataset.name;
  editForm.elements.namedItem("barcode").value = button.dataset.barcode;
  editForm.elements.namedItem("description").value = button.dataset.description;
  editForm.elements.namedItem("unit").value = button.dataset.unit;
  editForm.elements.namedItem("quantity").value = button.dataset.quantity;
  editForm.elements.namedItem("purchase_price").value = button.dataset.purchase;
  editForm.elements.namedItem("selling_price_wholesale").value = button.dataset.wholesale;
  editForm.elements.namedItem("selling_price_retail").value = button.dataset.retail;
  editForm.elements.namedItem("wholesale_threshold").value = button.dataset.threshold;
  editForm.elements.namedItem("category_id").value = button.dataset.category;
  editDialog.showModal();
}));
const cancelItemEdit = document.querySelector("[data-cancel-item-edit]");
if (cancelItemEdit && editDialog) cancelItemEdit.addEventListener("click", () => editDialog.close());
if (editForm) {
  editForm.addEventListener("submit", async event => {
    event.preventDefault();
    try { await api(`/items/${editingId}`, { method: "PUT", headers: {"Content-Type":"application/json"}, body: JSON.stringify(payload(editForm)) }); location.reload(); }
    catch (error) { document.querySelector("#item-edit-error").textContent = error.message; }
  });
}

document.querySelectorAll("[data-add-stock]").forEach(button => button.addEventListener("click", () => { stockItemId = button.dataset.addStock; stockDialog.showModal(); }));
const cancelStock = document.querySelector("[data-cancel-stock]");
if (cancelStock && stockDialog) cancelStock.addEventListener("click", () => stockDialog.close());
if (stockForm) {
  stockForm.addEventListener("submit", async event => {
    event.preventDefault();
    try { await api(`/items/adjust-stock/${stockItemId}`, { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ quantity: Number(stockForm.elements.namedItem("quantity").value), reason: stockForm.elements.namedItem("reason").value }) }); location.reload(); }
    catch (error) { document.querySelector("#stock-error").textContent = error.message; }
  });
}

document.querySelectorAll("[data-view-item]").forEach(button => button.addEventListener("click", () => {
  const details = {
    name: button.dataset.name,
    barcode: button.dataset.barcode,
    category: button.dataset.categoryName,
    stock: `${button.dataset.quantity} ${button.dataset.unit}`,
    purchase_price: button.dataset.purchase,
    selling_price_wholesale: button.dataset.wholesale,
    selling_price_retail: button.dataset.retail,
    wholesale_threshold: `${button.dataset.threshold} ${button.dataset.unit}`,
    description: button.dataset.description || "No description provided.",
  };
  Object.entries(details).forEach(([key, value]) => {
    document.querySelector(`[data-detail="${key}"]`).textContent = value;
  });
  detailsDialog.showModal();
}));
document.querySelector("[data-close-item-details]").addEventListener("click", () => detailsDialog.close());

document.querySelectorAll("[data-delete-item]").forEach(button => button.addEventListener("click", async () => {
  const confirmed = await window.appDialog.confirm("Delete this item?", {
    title: "Delete item",
    confirmText: "Delete",
    danger: true,
  });
  if (!confirmed) return;
  try { await api(`/items/${button.dataset.deleteItem}`, { method: "DELETE" }); location.reload(); }
  catch (error) { await window.appDialog.alert(error.message, { title: "Delete failed" }); }
}));
