const litery = {slonce: "S", wiatr: "W", woda: "H", biomasa: "B", biogaz: "G", geotermia: "T"};
const filtrEnergii = document.querySelector("#filtr-energii");
const statusMapy = document.querySelector("#status-mapy");
let obiekty = [];
let mapa;
let warstwaObiektow;
const znaczniki = new Map();
const powrotMapy = document.querySelector("#widok-polski");
const pokazNaMapie = document.querySelector("#pokaz-na-mapie");


function pasujaceObiekty() {
    return obiekty.filter(function (obiekt) {
        return filtrEnergii.value === "wszystkie" || obiekt.rodzaj === filtrEnergii.value || (obiekt.inneRodzaje || []).includes(filtrEnergii.value);
    });
}

function aktualizujMape() {
    const widoczne = pasujaceObiekty();
    if (!mapa || !warstwaObiektow) return;
    warstwaObiektow.clearLayers();
    znaczniki.clear();
    widoczne.forEach(function (obiekt) {
        const ikona = L.divIcon({
            className: "ikona-mapy",
            html: `<span class="znacznik znacznik--${obiekt.rodzaj}"><span>${litery[obiekt.rodzaj]}</span></span>`,
            iconSize: [31, 31],
            iconAnchor: [4, 27],
            popupAnchor: [11, -24]
        });
        const znacznik = L.marker([obiekt.lat, obiekt.lon], {icon: ikona, title: obiekt.nazwa, alt: obiekt.nazwa, keyboard: true})
            .bindPopup(`<strong>${bezpiecznyTekst(obiekt.nazwa)}</strong><p>${bezpiecznyTekst(obiekt.etykieta)}<br>${bezpiecznyTekst(obiekt.miejsce)}</p><p><b>Moc / rodzaj:</b> ${bezpiecznyTekst(obiekt.moc)}</p><p>${bezpiecznyTekst(obiekt.opis)}</p><a href="#pogoda-obiektu">Pogoda w okolicy</a>`)
            .on("click", function () { wybierzObiekt(obiekt); })
            .addTo(warstwaObiektow);
        znaczniki.set(obiekt.id, znacznik);
    });
    const liczba = widoczne.length;
    const forma = liczba === 1 ? "obiekt" : (liczba % 10 >= 2 && liczba % 10 <= 4 && (liczba % 100 < 12 || liczba % 100 > 14) ? "obiekty" : "obiektów");
    statusMapy.textContent = `Na mapie: ${liczba} ${forma}.`;
}

try {
    if (typeof L === "undefined") throw new Error("Brak biblioteki mapy");
    mapa = L.map("mapa", {scrollWheelZoom: false}).setView([52.35, 19.05], 6);
    mapa.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapa);
    warstwaObiektow = L.layerGroup().addTo(mapa);
} catch (blad) {
    statusMapy.textContent = "Nie udało się wczytać mapy. Sprawdź połączenie z internetem i odśwież stronę.";
    document.querySelector("#mapa").hidden = true;
}
function widokGrupy(grupa) {
    if (!mapa || !grupa.length) return;
    mapa.closePopup();
    mapa.fitBounds(grupa.map(o => [o.lat, o.lon]), {padding: [28, 30], maxZoom: grupa.length === 1 ? 9 : 7, animate: false});
}

function pokazLokalizacje(obiekt) {
    if (!mapa) return;
    mapa.closePopup();
    mapa.setView([obiekt.lat, obiekt.lon], 10, {animate: false});
    const znacznik = znaczniki.get(obiekt.id);
    if (znacznik) znacznik.openPopup();
}

function przejdzDoMapy(obiekt) {
    if (!mapa) return;
    if (!znaczniki.has(obiekt.id)) {
        filtrEnergii.value = "wszystkie";
        aktualizujMape();
        przygotujListeObiektow();
    }
    wybierzObiekt(obiekt);
    document.querySelector("#mapa-tytul").focus({preventScroll: true});
    document.querySelector("#mapa-tytul").scrollIntoView({block: "start"});
}

function zmienFiltr() {
    const grupa = pasujaceObiekty();
    aktualizujMape();
    przygotujListeObiektow();
    widokGrupy(grupa);
    if (grupa.length && !grupa.includes(wybranyObiekt)) wybierzObiekt(grupa[0], false);
    else zaznaczNaLiscie();
}

filtrEnergii.addEventListener("change", zmienFiltr);
powrotMapy.addEventListener("click", function () {
    filtrEnergii.value = "wszystkie";
    zmienFiltr();
});
pokazNaMapie.addEventListener("click", function (e) {
    e.preventDefault();
    if (wybranyObiekt) przejdzDoMapy(wybranyObiekt);
});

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

const listaObiektow = document.querySelector("#lista-obiektow");
const statusListyObiektow = document.querySelector("#status-listy-obiektow");
const statusPogodyObiektu = document.querySelector("#status-pogody-obiektu");
const wynikPogodyObiektu = document.querySelector("#wynik-pogody-obiektu");
let wybranyObiekt = null;
let kontrolerObiektu = null;
let numerPobraniaObiektu = 0;

function bezpiecznyTekst(wartosc) {
    return String(wartosc ?? "brak danych").replace(/[&<>"']/g, function (znak) {
        return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[znak];
    });
}

function formatujDzien(dataISO) {
    if (typeof dataISO !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return "Brak daty";
    const data = new Date(`${dataISO}T12:00:00Z`);
    if (Number.isNaN(data.getTime())) return "Brak daty";
    return new Intl.DateTimeFormat("pl-PL", {
        weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Warsaw"
    }).format(data);
}

function przygotujListeObiektow() {
    listaObiektow.textContent = "";
    const grupa = pasujaceObiekty();
    grupa.forEach(function (obiekt) {
        const pozycja = document.createElement("li");
        const przycisk = document.createElement("button");
        const nazwa = document.createElement("strong");
        const rodzaj = document.createElement("span");
        przycisk.type = "button";
        przycisk.className = "wybor-obiektu";
        przycisk.dataset.id = String(obiekt.id);
        przycisk.setAttribute("aria-pressed", "false");
        nazwa.textContent = obiekt.nazwa;
        rodzaj.textContent = obiekt.etykieta;
        przycisk.appendChild(nazwa);
        przycisk.appendChild(rodzaj);
        przycisk.addEventListener("click", function () { wybierzObiekt(obiekt); });
        pozycja.appendChild(przycisk);
        listaObiektow.appendChild(pozycja);
    });
    statusListyObiektow.textContent = `Dostępne obiekty: ${grupa.length}.`;
}

function zaznaczNaLiscie() {
    listaObiektow.querySelectorAll("button").forEach(function (przycisk) {
        przycisk.setAttribute("aria-pressed", String(przycisk.dataset.id === String(wybranyObiekt?.id)));
    });
}

function wybierzObiekt(obiekt, przybliz = true) {
    wybranyObiekt = obiekt;
    zaznaczNaLiscie();
    if (przybliz) pokazLokalizacje(obiekt);
    pobierzPogodeObiektu(obiekt);
}

function prognozaObiektu(daily) {
    if (!daily || !Array.isArray(daily.time) || !daily.time.length) return "<p>Prognoza jest chwilowo niedostępna.</p>";
    const wiersze = daily.time.slice(0, 3).map(function (data, indeks) {
        const min = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[indeks] : null;
        const max = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[indeks] : null;
        const opady = Array.isArray(daily.precipitation_sum) ? daily.precipitation_sum[indeks] : null;
        return `<tr><th scope="row">${bezpiecznyTekst(formatujDzien(data))}</th><td>${pokazLiczbe(min, "°C", 1)}</td><td>${pokazLiczbe(max, "°C", 1)}</td><td>${pokazLiczbe(opady, "mm", 1)}</td></tr>`;
    }).join("");
    return `<div class="prognoza-scroll"><table class="prognoza-obiektu"><thead><tr><th scope="col">Dzień</th><th scope="col">Min.</th><th scope="col">Maks.</th><th scope="col">Opady</th></tr></thead><tbody>${wiersze}</tbody></table></div>`;
}

function pokazPogodeObiektu(obiekt, wynik) {
    const aktualna = wynik.current || {};
    const slonce = ocenaSlonca(aktualna.shortwave_radiation, aktualna.is_day);
    const wiatr = ocenaWiatru(aktualna.wind_speed_10m);
    wynikPogodyObiektu.innerHTML = `<article class="karta-obiektu">
        <div class="pogoda-naglowek">
            <div><h3>${bezpiecznyTekst(obiekt.nazwa)}</h3><p class="warunki-obiektu">${bezpiecznyTekst(obiekt.miejsce)}</p></div>
            ${ilustracjaPogody(aktualna.weather_code, aktualna.is_day)}
        </div>
        <p class="szczegoly-obiektu">${bezpiecznyTekst(obiekt.etykieta)} · ${bezpiecznyTekst(obiekt.moc)}</p>
        <h4>Aktualna pogoda w okolicy</h4>
        <p class="opis-pogody-obiektu">${opisPogody(aktualna.weather_code)} · ${pokazLiczbe(aktualna.temperature_2m, "°C", 1)}</p>
        <div class="parametr"><div class="parametr-naglowek"><strong>Słońce</strong><span>${pokazLiczbe(aktualna.shortwave_radiation, "W/m²", 1)}</span></div><span class="ocena ${slonce.klasa}">${slonce.tekst}</span></div>
        <div class="parametr parametr-wiatrowy">
            <div class="wiatr-opis"><div class="parametr-naglowek"><strong>Wiatr na 10 m</strong><span>${pokazLiczbe(aktualna.wind_speed_10m, "m/s", 1)}</span></div><span class="ocena ${wiatr.klasa}">${wiatr.tekst}</span></div>
            ${ilustracjaWiatraka(aktualna.wind_speed_10m)}
        </div>
        <p class="karta-czas">Dane z: ${czasDanych(aktualna.time)} · lokalizacja przybliżona</p>
        <h4 class="tytul-prognozy">Prognoza na 3 dni</h4>
        ${prognozaObiektu(wynik.daily)}
    </article>`;
}

async function pobierzPogodeObiektu(obiekt) {
    if (kontrolerObiektu) kontrolerObiektu.abort();
    const numer = ++numerPobraniaObiektu;
    const kontroler = new AbortController();
    kontrolerObiektu = kontroler;
    const limit = window.setTimeout(function () { kontroler.abort(); }, 15000);
    wynikPogodyObiektu.innerHTML = "";
    statusPogodyObiektu.textContent = "Ładowanie danych pogodowych…";
    const parametry = new URLSearchParams({
        latitude: obiekt.lat,
        longitude: obiekt.lon,
        current: "temperature_2m,wind_speed_10m,shortwave_radiation,is_day,weather_code",
        daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
        forecast_days: "3",
        wind_speed_unit: "ms",
        timezone: "Europe/Warsaw"
    });
    try {
        const odpowiedz = await fetch(`https://api.open-meteo.com/v1/forecast?${parametry}`, {signal: kontroler.signal});
        if (!odpowiedz.ok) throw new Error("Błąd odpowiedzi");
        const wynik = await odpowiedz.json();
        if (!wynik || !wynik.current) throw new Error("Brak danych");
        if (numer !== numerPobraniaObiektu) return;
        pokazPogodeObiektu(obiekt, wynik);
        statusPogodyObiektu.textContent = "";
    } catch (blad) {
        if (numer !== numerPobraniaObiektu) return;
        statusPogodyObiektu.textContent = "Nie udało się pobrać pogody. Sprawdź połączenie i wybierz obiekt ponownie.";
    } finally {
        window.clearTimeout(limit);
        if (numer === numerPobraniaObiektu) kontrolerObiektu = null;
    }
}

async function wczytajObiekty() {
    try {
        obiekty = await pobierzObiekty();
        filtrEnergii.disabled = false;
        przygotujListeObiektow();
        aktualizujMape();
        widokGrupy(obiekty);
        powrotMapy.hidden = !mapa;
        pokazNaMapie.hidden = !mapa;
        wybierzObiekt(obiekty[0], false);
    } catch (blad) {
        statusListyObiektow.textContent = "Nie udało się wczytać obiektów. Odśwież stronę i spróbuj ponownie.";
        statusPogodyObiektu.textContent = "Pogoda dla obiektu jest niedostępna.";
        if (mapa) statusMapy.textContent = "Nie udało się wczytać obiektów na mapie.";
        document.querySelector("#status-wykresu").textContent = "Nie udało się wczytać danych do porównania mocy.";
        return;
    }
    pokazWykresMocy(obiekty, function (obiekt) {
        if (mapa) { przejdzDoMapy(obiekt); return; }
        filtrEnergii.value = "wszystkie";
        przygotujListeObiektow();
        wybierzObiekt(obiekt, false);
        document.querySelector("#pogoda-obiektu").scrollIntoView({block: "start"});
    });
}

wczytajObiekty();
window.setInterval(function () {
    if (wybranyObiekt) pobierzPogodeObiektu(wybranyObiekt);
}, 15 * 60 * 1000);

wyborMiasta.addEventListener("change", pokazPogode);
przyciskOdswiez.addEventListener("click", pobierzPogode);
pobierzPogode();
window.setInterval(pobierzPogode, 15 * 60 * 1000);
