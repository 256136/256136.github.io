const wyborMiasta = document.querySelector("#wybor-miasta");
const kontenerMiast = document.querySelector("#miasta");
const statusPogody = document.querySelector("#status-pogody");
const przyciskOdswiez = document.querySelector("#odswiez-pogode");
let danePogodowe = null;
let trwaPobieranie = false;

miasta.forEach(function (miasto, indeks) {
    const opcja = document.createElement("option");
    opcja.value = String(indeks);
    opcja.textContent = miasto.nazwa;
    wyborMiasta.appendChild(opcja);
});

function pokazPogode() {
    if (!danePogodowe) return;
    kontenerMiast.innerHTML = miasta.map(function (miasto, indeks) {
        if (wyborMiasta.value !== "wszystkie" && wyborMiasta.value !== String(indeks)) return "";
        const aktualna = danePogodowe[indeks].current || {};
        const slonce = ocenaSlonca(aktualna.shortwave_radiation, aktualna.is_day);
        const wiatr = ocenaWiatru(aktualna.wind_speed_10m);
        return `<article class="karta-pogody">
            <div class="pogoda-naglowek">
                <div><h3>${miasto.nazwa}</h3><p class="warunki">${opisPogody(aktualna.weather_code)} · ${pokazLiczbe(aktualna.temperature_2m, "°C", 1)}</p></div>
                ${ilustracjaPogody(aktualna.weather_code, aktualna.is_day)}
            </div>
            <div class="parametr"><div class="parametr-naglowek"><strong>Słońce</strong><span>${pokazLiczbe(aktualna.shortwave_radiation, "W/m²", 1)}</span></div><span class="ocena ${slonce.klasa}">${slonce.tekst}</span></div>
            <div class="parametr parametr-wiatrowy">
                <div class="wiatr-opis"><div class="parametr-naglowek"><strong>Wiatr na 10 m</strong><span>${pokazLiczbe(aktualna.wind_speed_10m, "m/s", 1)}</span></div><span class="ocena ${wiatr.klasa}">${wiatr.tekst}</span></div>
                ${ilustracjaWiatraka(aktualna.wind_speed_10m)}
            </div>
            <p class="karta-czas">Dane z: ${czasDanych(aktualna.time)}</p>
        </article>`;
    }).join("");
}

async function pobierzPogode() {
    if (trwaPobieranie) return;
    trwaPobieranie = true;
    przyciskOdswiez.disabled = true;
    statusPogody.textContent = "Pobieranie aktualnych danych pogodowych…";
    const parametry = new URLSearchParams({
        latitude: miasta.map(function (miasto) { return miasto.lat; }).join(","),
        longitude: miasta.map(function (miasto) { return miasto.lon; }).join(","),
        current: "temperature_2m,wind_speed_10m,shortwave_radiation,is_day,weather_code",
        wind_speed_unit: "ms",
        timezone: "Europe/Warsaw"
    });
    const kontroler = new AbortController();
    const limit = window.setTimeout(function () { kontroler.abort(); }, 15000);
    try {
        const odpowiedz = await fetch(`https://api.open-meteo.com/v1/forecast?${parametry}`, {signal: kontroler.signal});
        if (!odpowiedz.ok) throw new Error("Błąd odpowiedzi");
        const wynik = await odpowiedz.json();
        if (!Array.isArray(wynik) || wynik.length !== miasta.length) throw new Error("Niepełne dane");
        danePogodowe = wynik.map(function (pozycja) { return pozycja || {}; });
        statusPogody.textContent = "Dane modelowe Open-Meteo · czas lokalny w Polsce";
        pokazPogode();
    } catch (blad) {
        statusPogody.textContent = danePogodowe
            ? "Nie udało się odświeżyć pogody. Poniżej pozostają ostatnie pobrane dane — sprawdź ich godzinę."
            : "Nie udało się pobrać pogody. Sprawdź połączenie z internetem i spróbuj ponownie.";
    } finally {
        window.clearTimeout(limit);
        trwaPobieranie = false;
        przyciskOdswiez.disabled = false;
    }
}

wyborMiasta.addEventListener("change", pokazPogode);
przyciskOdswiez.addEventListener("click", pobierzPogode);
pobierzPogode();
window.setInterval(pobierzPogode, 15 * 60 * 1000);
