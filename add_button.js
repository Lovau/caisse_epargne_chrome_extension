// Content script: adds the export buttons next to the account title.
// The bank site is an Angular SPA, so the DOM is watched and the buttons are
// (re)inserted whenever the account header is rendered.

(function () {
    const ACTIONS_ID = "ce-export-actions";
    const TITLE_SELECTOR = 'h1[data-e2e="hero-header-title"]';
    const HISTORY_SELECTOR = "compte-historic-advanced-transactions-list-by-contract";
    const BUTTONS = [
        {
            mode: "csv",
            id: "ce-export-csv-button",
            label: "Exporter CSV",
            title: "Télécharger les opérations affichées au format CSV",
        },
        {
            mode: "sheet",
            id: "ce-export-sheet-button",
            label: "Envoyer vers Comptes",
            title: "Ajouter les opérations affichées au classeur Google Sheets « Comptes » (les opérations déjà présentes sont ignorées)",
        },
        {
            mode: "clipboard",
            id: "ce-export-copy-button",
            label: "Copier pour Comptes",
            title: "Copier les opérations affichées, prêtes à coller dans l'onglet Operations du classeur « Comptes »",
        },
    ];

    function createButton(spec) {
        const button = document.createElement("button");
        button.id = spec.id;
        button.type = "button";
        button.title = spec.title;
        // Fixed minimum width so the progress text ("Export… 120/250") fits
        // without the button resizing while the export runs.
        button.style.cssText = [
            "position: relative",
            "overflow: hidden",
            "display: inline-flex",
            "align-items: center",
            "justify-content: center",
            "box-sizing: border-box",
            "min-width: 11.5em",
            "padding: 6px 14px",
            "border: 1px solid currentColor",
            "border-radius: 8px",
            "background: transparent",
            "color: inherit",
            "font: inherit",
            "font-size: 14px",
            "font-variant-numeric: tabular-nums",
            "line-height: 1.4",
            "cursor: pointer",
            "white-space: nowrap",
            "flex-shrink: 0",
        ].join(";");

        // Colored fill behind the label, its width follows the export progress.
        const bar = document.createElement("span");
        bar.dataset.role = "progress-bar";
        bar.style.cssText = [
            "position: absolute",
            "left: 0",
            "top: 0",
            "bottom: 0",
            "width: 0",
            "background: rgba(200, 16, 46, 0.22)",
            "transition: width 0.2s ease",
            "pointer-events: none",
        ].join(";");

        const label = document.createElement("span");
        label.dataset.role = "label";
        label.textContent = spec.label;
        label.style.position = "relative";

        button.appendChild(bar);
        button.appendChild(label);
        button.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof startCSVDownload === "function") {
                startCSVDownload(e, spec.mode);
            } else {
                console.error("startCSVDownload is not defined");
            }
        });
        return button;
    }

    function createActions() {
        const actions = document.createElement("span");
        actions.id = ACTIONS_ID;
        actions.style.cssText = [
            "display: inline-flex",
            "flex-wrap: wrap",
            "gap: 8px",
            "margin-left: 12px",
            "vertical-align: middle",
        ].join(";");
        BUTTONS.forEach(function (spec) {
            actions.appendChild(createButton(spec));
        });
        return actions;
    }

    function syncButtons() {
        const title = document.querySelector(TITLE_SELECTOR);
        const hasHistory = document.querySelector(HISTORY_SELECTOR) !== null;
        const existing = document.getElementById(ACTIONS_ID);

        if (!title || !hasHistory) {
            if (existing) existing.remove();
            return;
        }
        // Appended inside the h1 so it sits on the same line as the account name.
        if (existing && existing.parentElement === title) return;
        if (existing) existing.remove();
        title.appendChild(createActions());
    }

    let scheduled = false;
    const observer = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(function () {
            scheduled = false;
            syncButtons();
        });
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
    syncButtons();
})();
