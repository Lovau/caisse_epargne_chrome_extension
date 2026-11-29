// Content script: adds an "Exporter CSV" button next to the account title.
// The bank site is an Angular SPA, so the DOM is watched and the button is
// (re)inserted whenever the account header is rendered.

(function () {
    const BUTTON_ID = "ce-export-csv-button";
    const TITLE_SELECTOR = 'h1[data-e2e="hero-header-title"]';
    const HISTORY_SELECTOR = "compte-historic-advanced-transactions-list-by-contract";

    function createButton() {
        const button = document.createElement("button");
        button.id = BUTTON_ID;
        button.type = "button";
        button.textContent = "Exporter CSV";
        button.title = "Télécharger les opérations affichées au format CSV";
        button.style.cssText = [
            "margin-left: 12px",
            "padding: 6px 14px",
            "border: 1px solid currentColor",
            "border-radius: 8px",
            "background: transparent",
            "color: inherit",
            "font: inherit",
            "font-size: 14px",
            "cursor: pointer",
            "vertical-align: middle",
            "white-space: nowrap",
            "flex-shrink: 0",
        ].join(";");
        button.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof startCSVDownload === "function") {
                startCSVDownload(e);
            } else {
                console.error("startCSVDownload is not defined");
            }
        });
        return button;
    }

    function syncButton() {
        const title = document.querySelector(TITLE_SELECTOR);
        const hasHistory = document.querySelector(HISTORY_SELECTOR) !== null;
        const existing = document.getElementById(BUTTON_ID);

        if (!title || !hasHistory) {
            if (existing) existing.remove();
            return;
        }
        // Appended inside the h1 so it sits on the same line as the account name.
        if (existing && existing.parentElement === title) return;
        if (existing) existing.remove();
        title.appendChild(createButton());
    }

    let scheduled = false;
    const observer = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(function () {
            scheduled = false;
            syncButton();
        });
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
    syncButton();
})();
