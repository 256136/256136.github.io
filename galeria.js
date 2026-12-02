const podglad = document.querySelector("#podglad-zdjecia");
const obraz = document.querySelector("#duze-zdjecie");
const podpis = document.querySelector("#podglad-tytul");
const linkOpisu = document.querySelector("#galeria-opis");
const sekcjeGalerii = {"Słoneczna":"slonce","Wiatrowa":"wiatr","Wodna":"woda","Geotermalna":"geotermia","Biomasa":"biomasa","Biogaz":"biogaz"};
document.querySelectorAll(".galeria-zdjecie").forEach(przycisk => {
    przycisk.addEventListener("click", () => {
        const nazwa = przycisk.dataset.opis;
        obraz.src = przycisk.querySelector("img").src;
        obraz.alt = przycisk.querySelector("img").alt;
        podpis.textContent = nazwa;
        linkOpisu.href = "#" + sekcjeGalerii[nazwa];
        podglad.showModal();
    });
});
document.querySelector("#zamknij-podglad").addEventListener("click", () => podglad.close());
linkOpisu.addEventListener("click", () => podglad.close());
