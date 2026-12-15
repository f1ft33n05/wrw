const sidebar = document.querySelector("#primary-sidebar");
const sidebarToggle = document.querySelector("[data-sidebar-toggle]");
const sidebarBackdrop = document.querySelector("[data-sidebar-backdrop]");

if (sidebar && sidebarToggle && sidebarBackdrop) {
    const mobileSidebar = window.matchMedia("(max-width: 767px)");

    const setSidebarOpen = (open) => {
        const isOpen = mobileSidebar.matches && open;
        sidebar.classList.toggle("is-open", isOpen);
        sidebar.inert = mobileSidebar.matches && !isOpen;
        sidebarBackdrop.hidden = !isOpen;
        sidebarToggle.setAttribute("aria-expanded", String(isOpen));
        sidebarToggle.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu",
        );
        document.body.classList.toggle("sidebar-open", isOpen);
    };

    setSidebarOpen(false);

    sidebarToggle.addEventListener("click", () => {
        setSidebarOpen(!sidebar.classList.contains("is-open"));
    });

    sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

    sidebar.addEventListener("click", (event) => {
        if (mobileSidebar.matches && event.target.closest("a")) {
            setSidebarOpen(false);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
            setSidebarOpen(false);
            sidebarToggle.focus();
        }
    });

    mobileSidebar.addEventListener("change", () => setSidebarOpen(false));
}
