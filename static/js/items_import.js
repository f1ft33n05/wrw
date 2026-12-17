const form = document.querySelector("#item-import-form");
form.addEventListener("submit", async event => {
  event.preventDefault();
  document.querySelector("#import-error").textContent = "";
  try {
    const response = await fetch("/items/import", { method: "POST", credentials: "same-origin", body: new FormData(form) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "Import failed");
    const message = `Import complete: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped.`;
    window.appFlash.show(message, result.errors?.length ? "warning" : result.updated ? "updated" : "created");
    document.querySelector("#import-result").textContent = result.errors?.length
      ? `Rows not imported: ${result.errors.join("; ")}`
      : "";
  } catch (error) { document.querySelector("#import-error").textContent = error.message; }
});
