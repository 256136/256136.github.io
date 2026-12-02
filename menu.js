(() => {
    const przycisk = document.querySelector("#menu-toggle");
    const menu = document.querySelector("#menu-glowne");
    const waskiEkran = window.matchMedia("(max-width: 768px)");
    function ustawMenu(otwarte) {
        menu.classList.toggle("active", otwarte);
        przycisk.setAttribute("aria-expanded", String(otwarte));
        przycisk.setAttribute("aria-label", otwarte ? "Zamknij menu" : "Otwórz menu");
    }
    menu.classList.add("js-gotowe");
    przycisk.hidden = false;
    przycisk.addEventListener("click", () => ustawMenu(!menu.classList.contains("active")));
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && menu.classList.contains("active")) {
            ustawMenu(false);
            przycisk.focus();
        }
    });
    waskiEkran.addEventListener("change", () => ustawMenu(false));
})();
