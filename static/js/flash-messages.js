(() => {
    const pendingKey = "wrw.pendingFlashMessage";
    const container = document.createElement("div");
    container.className = "flash-message-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-relevant", "additions");
    container.setAttribute("aria-atomic", "false");
    document.body.append(container);

    function render(message, type) {
        const toast = document.createElement("div");
        toast.className = `flash-message flash-message--${type}`;
        toast.setAttribute("role", "status");

        const icon = document.createElement("span");
        icon.className = "flash-message-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = type === "deleted"
            ? "×"
            : type === "updated"
                ? "↻"
                : type === "warning"
                    ? "!"
                    : "✓";

        const text = document.createElement("span");
        text.textContent = message;
        toast.append(icon, text);
        container.append(toast);

        let exitTimerStarted = false;
        const startExitTimer = () => {
            if (exitTimerStarted) return;
            exitTimerStarted = true;
            window.setTimeout(() => {
                toast.classList.remove("is-entering");
                toast.classList.add("is-leaving");
                window.setTimeout(() => toast.remove(), 320);
            }, 3000);
        };
        toast.addEventListener("animationend", (event) => {
            if (event.animationName === "flash-message-enter") startExitTimer();
        }, { once: true });
        requestAnimationFrame(() => {
            toast.classList.add("is-entering");
            window.setTimeout(startExitTimer, 500);
        });
    }

    function readPending() {
        try {
            const serialized = sessionStorage.getItem(pendingKey);
            if (!serialized) return;
            sessionStorage.removeItem(pendingKey);
            const pending = JSON.parse(serialized);
            const messageAge = Date.now() - pending.createdAt;
            if (pending.message && pending.type && messageAge >= 0 && messageAge < 10000) {
                render(pending.message, pending.type);
            }
        } catch (error) {
            console.warn("Could not read the pending flash message.", error);
        }
    }

    function queue(message, type) {
        const pending = JSON.stringify({ message, type, createdAt: Date.now() });
        try {
            sessionStorage.setItem(pendingKey, pending);
        } catch (error) {
            console.warn("Could not persist the flash message across navigation.", error);
            render(message, type);
            return;
        }
        window.setTimeout(() => {
            try {
                if (sessionStorage.getItem(pendingKey) !== pending) return;
                sessionStorage.removeItem(pendingKey);
            } catch (error) {
                console.warn("Could not clear the pending flash message.", error);
            }
            render(message, type);
        }, 250);
    }

    window.appFlash = {
        show(message, type = "created") {
            if (typeof message === "string" && message.trim()) queue(message, type);
        },
    };

    function mutationNotice(path, method) {
        const rules = [
            ["POST", /^\/users\/create$/, "User created successfully.", "created"],
            ["PUT", /^\/users\/\d+$/, "User updated successfully.", "updated"],
            ["DELETE", /^\/users\/\d+$/, "User deleted successfully.", "deleted"],
            ["POST", /^\/roles\/?$/, "Role created successfully.", "created"],
            ["PUT", /^\/roles\/\d+$/, "Role updated successfully.", "updated"],
            ["DELETE", /^\/roles\/\d+$/, "Role deleted successfully.", "deleted"],
            ["POST", /^\/contacts\/create$/, "Contact created successfully.", "created"],
            ["PUT", /^\/contacts\/\d+$/, "Contact updated successfully.", "updated"],
            ["DELETE", /^\/contacts\/\d+$/, "Contact deleted successfully.", "deleted"],
            ["POST", /^\/items\/create$/, "Item created successfully.", "created"],
            ["PUT", /^\/items\/\d+$/, "Item updated successfully.", "updated"],
            ["DELETE", /^\/items\/\d+$/, "Item deleted successfully.", "deleted"],
            ["POST", /^\/items\/categories$/, "Category created successfully.", "created"],
            ["PUT", /^\/items\/categories\/\d+$/, "Category updated successfully.", "updated"],
            ["DELETE", /^\/items\/categories\/\d+$/, "Category deleted successfully.", "deleted"],
            ["POST", /^\/items\/discounts$/, "Discount created successfully.", "created"],
            ["POST", /^\/items\/adjust-stock\/\d+$/, "Stock updated successfully.", "updated"],
            ["POST", /^\/events$/, "Event created successfully.", "created"],
            ["DELETE", /^\/events\/\d+$/, "Event deleted successfully.", "deleted"],
            ["PATCH", /^\/events\/\d+\/(?:archive|cancel)$/, "Event updated successfully.", "updated"],
            ["POST", /^\/events\/\d+\/stock$/, "Event stock assigned successfully.", "updated"],
            ["POST", /^\/quotations$/, "Quotation created successfully.", "created"],
            ["POST", /^\/invoices$/, "Invoice created successfully.", "created"],
            ["POST", /^\/quotations\/\d+\/convert$/, "Quotation converted to invoice successfully.", "created"],
            ["POST", /^\/purchases\/create$/, "Purchase created successfully.", "created"],
            ["POST", /^\/purchases\/pay$/, "Supplier payment recorded successfully.", "created"],
            ["POST", /^\/reseller_pg\/allocations$/, "Reseller allocation created successfully.", "created"],
            ["POST", /^\/reseller_pg\/reconcile$/, "Reseller reconciliation updated successfully.", "updated"],
            ["POST", /^\/reseller_pg\/pay$/, "Reseller payment recorded successfully.", "created"],
            ["POST", /^\/sales\/create$/, "Sale completed successfully.", "created"],
            ["POST", /^\/sales\/pay$/, "Payment recorded successfully.", "created"],
            ["POST", /^\/sales\/returns$/, "Sale return processed successfully.", "created"],
        ];
        const rule = rules.find(([verb, pattern]) => verb === method && pattern.test(path));
        if (!rule) return null;
        const [, , fallback, type] = rule;
        return {
            type,
            fallback,
        };
    }

    async function responsePayload(response) {
        if (response.status === 204 || !response.headers.get("content-type")?.includes("application/json")) {
            return null;
        }
        try {
            return await response.clone().json();
        } catch (error) {
            console.warn("Could not read the flash message response.", error);
            return null;
        }
    }

    readPending();

    const updated = new URL(window.location.href);
    if (updated.searchParams.get("updated") === "1") {
        const message = updated.pathname === "/settings"
            ? "Settings updated successfully."
            : "Profile updated successfully.";
        render(message, "updated");
        updated.searchParams.delete("updated");
        window.history.replaceState(null, "", `${updated.pathname}${updated.search}${updated.hash}`);
    }

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
        const response = await originalFetch(...args);
        if (!response.ok) return response;

        const input = args[0];
        const requestUrl = typeof input === "string" || input instanceof URL
            ? input
            : input.url;
        const request = new URL(requestUrl, window.location.href);
        const method = (args[1]?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        if (request.origin !== window.location.origin || ["GET", "HEAD", "OPTIONS"].includes(method)) {
            return response;
        }

        const notice = mutationNotice(request.pathname, method);
        if (!notice) return response;
        const payload = await responsePayload(response);
        let message = typeof payload?.message === "string" && payload.message.trim()
            ? payload.message
            : notice.fallback;
        if (
            request.pathname === "/sales/returns"
            && payload?.refund_amount !== undefined
            && Number.isFinite(Number(payload.refund_amount))
        ) {
            message = `Sale return processed. Refund: MWK ${Number(payload.refund_amount).toFixed(2)}.`;
        }
        queue(message || notice.fallback, notice.type);
        return response;
    };
})();
