const litery = {slonce: "S", wiatr: "W", woda: "H", biomasa: "B", biogaz: "G", geotermia: "T"};
const filtrEnergii = document.querySelector("#filtr-energii");
const wyborInstalacji = document.querySelector("#wybor-instalacji");
const statusMapy = document.querySelector("#status-mapy");
let obiekty = [];
let mapa;
let warstwaObiektow;
let zoomPolski = null;
const znaczniki = new Map();
const powrotMapy = document.querySelector("#widok-polski");
const pokazNaMapie = document.querySelector("#pokaz-na-mapie");


function pasujeRodzaj(obiekt) {
    return filtrEnergii.value === "wszystkie" || obiekt.rodzaj === filtrEnergii.value || (obiekt.inneRodzaje || []).includes(filtrEnergii.value);
}

function uzupelnijWyborInstalacji() {
    const poprzedniWybor = wyborInstalacji.value;
    wyborInstalacji.replaceChildren(new Option("Wszystkie instalacje", ""));
    obiekty.filter(pasujeRodzaj).sort((a, b) => a.nazwa.localeCompare(b.nazwa, "pl")).forEach(function (obiekt) {
        wyborInstalacji.add(new Option(obiekt.nazwa, String(obiekt.id)));
    });
    if (Array.from(wyborInstalacji.options).some(opcja => opcja.value === poprzedniWybor)) {
        wyborInstalacji.value = poprzedniWybor;
    }
}

function pasujaceObiekty() {
    return obiekty.filter(obiekt => pasujeRodzaj(obiekt) && (!wyborInstalacji.value || String(obiekt.id) === wyborInstalacji.value));
}

function aktualizujMape() {
    const widoczne = pasujaceObiekty();
    if (!mapa || !warstwaObiektow) return;
    warstwaObiektow.clearLayers();
    znaczniki.clear();
    const geojson = {type: "FeatureCollection", features: widoczne.map(obiekt => ({type: "Feature", geometry: {type: "Point", coordinates: [obiekt.lon, obiekt.lat]}, properties: {id: obiekt.id}}))};
    L.geoJSON(geojson, {pointToLayer: function (feature, latlng) {
        const obiekt = obiekty.find(o => o.id === feature.properties.id);
        const ikona = L.divIcon({
            className: "ikona-mapy",
            html: `<span class="znacznik znacznik--${obiekt.rodzaj}"><span>${litery[obiekt.rodzaj]}</span></span>`,
            iconSize: [31, 31],
            iconAnchor: [4, 27],
            popupAnchor: [11, -24]
        });
        const znacznik = L.marker(latlng, {icon: ikona, title: obiekt.nazwa, alt: obiekt.nazwa, keyboard: true})
            .bindPopup(`<strong>${bezpiecznyTekst(obiekt.nazwa)}</strong><p>${bezpiecznyTekst(obiekt.etykieta)}<br>${bezpiecznyTekst(obiekt.miejsce)}</p><p><b>Moc / rodzaj:</b> ${bezpiecznyTekst(obiekt.moc)}</p><p>${bezpiecznyTekst(obiekt.opis)}</p><a href="#pogoda-obiektu">Pogoda w okolicy</a>`)
            .on("click", function () { wybierzObiekt(obiekt); });
        znacznik.on("add", function () { znacznik.getElement().setAttribute("aria-label", obiekt.nazwa); });
        znaczniki.set(obiekt.id, znacznik);
        return znacznik;
    }}).addTo(warstwaObiektow);
    statusMapy.textContent = "";
}

try {
    if (typeof L === "undefined") throw new Error("Brak biblioteki mapy");
    mapa = utworzMapeOZE("mapa").setView([52.35, 19.05], 6);
    mapa.attributionControl.setPrefix(false);
    dodajPodkladOZE(mapa);
    warstwaObiektow = L.layerGroup().addTo(mapa);
    mapa.on("zoomend", aktualizujPrzyciskPowrotu);
} catch (blad) {
    statusMapy.textContent = "Nie udało się wczytać mapy. Sprawdź połączenie z internetem i odśwież stronę.";
    document.querySelector("#mapa").hidden = true;
}
function aktualizujPrzyciskPowrotu() {
    powrotMapy.hidden = !mapa || zoomPolski === null || mapa.getZoom() <= zoomPolski;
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
    if (!mapa) {
        wybierzObiekt(obiekt, false);
        document.querySelector("#pogoda-obiektu").scrollIntoView({block: "start"});
        return;
    }
    if (!znaczniki.has(obiekt.id)) {
        filtrEnergii.value = "wszystkie";
        wyborInstalacji.value = "";
        uzupelnijWyborInstalacji();
        aktualizujMape();
        przygotujListeObiektow();
        pokazWykresMocy(obiekty, przejdzDoMapy);
    }
    wybierzObiekt(obiekt);
    document.querySelector("#mapa-tytul").focus({preventScroll: true});
    document.querySelector("#mapa-tytul").scrollIntoView({block: "start"});
}

function zmienFiltr() {
    const grupa = pasujaceObiekty();
    aktualizujMape();
    przygotujListeObiektow();
    pokazWykresMocy(grupa, przejdzDoMapy);
    widokGrupy(grupa);
    if (!grupa.length) {
        wybranyObiekt = null;
        if (kontrolerObiektu) kontrolerObiektu.abort();
        numerPobraniaObiektu++;
        wynikPogodyObiektu.textContent = "";
        szczegolyWybranego.textContent = "";
        statusPogodyObiektu.textContent = "Nie znaleziono pasujących instalacji. Zmień wybraną instalację lub rodzaj energii.";
        pokazNaMapie.hidden = true;
    } else {
        pokazNaMapie.hidden = !mapa;
        if (wyborInstalacji.value) wybierzObiekt(grupa[0]);
        else if (!grupa.includes(wybranyObiekt)) wybierzObiekt(grupa[0], false);
        else zaznaczNaLiscie();
    }
}

filtrEnergii.addEventListener("change", function () {
    uzupelnijWyborInstalacji();
    zmienFiltr();
});
wyborInstalacji.addEventListener("change", zmienFiltr);
powrotMapy.addEventListener("click", function () {
    filtrEnergii.value = "wszystkie";
    wyborInstalacji.value = "";
    uzupelnijWyborInstalacji();
    zmienFiltr();
});
pokazNaMapie.addEventListener("click", function (e) {
    e.preventDefault();
    if (wybranyObiekt) przejdzDoMapy(wybranyObiekt);
});

const listaObiektow = document.querySelector("#lista-obiektow");
const statusListyObiektow = document.querySelector("#status-listy-obiektow");
const statusPogodyObiektu = document.querySelector("#status-pogody-obiektu");
const wynikPogodyObiektu = document.querySelector("#wynik-pogody-obiektu");
const szczegolyWybranego = document.querySelector("#szczegoly-wybranego");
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
        const moc = document.createElement("span");
        przycisk.type = "button";
        przycisk.className = "wybor-obiektu";
        przycisk.dataset.id = String(obiekt.id);
        przycisk.setAttribute("aria-pressed", "false");
        nazwa.textContent = obiekt.nazwa;
        rodzaj.textContent = obiekt.etykieta;
        moc.className = "moc-obiektu";
        moc.textContent = "Moc / rodzaj: " + obiekt.moc + (obiekt.inneRodzaje?.length && Number.isFinite(obiekt.mocElektrycznaMW) ? " · razem " + obiekt.mocElektrycznaMW.toLocaleString("pl-PL") + " MW" : "");
        przycisk.appendChild(nazwa);
        przycisk.appendChild(rodzaj);
        przycisk.appendChild(moc);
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
    szczegolyWybranego.innerHTML = `<h4>${bezpiecznyTekst(obiekt.nazwa)}</h4><p>${bezpiecznyTekst(obiekt.etykieta)} · ${bezpiecznyTekst(obiekt.miejsce)}</p><p><strong>Moc / rodzaj:</strong> ${bezpiecznyTekst(obiekt.moc)}</p><p>${bezpiecznyTekst(obiekt.opis)}</p>`;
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
            <div><h4>Aktualna pogoda w okolicy</h4></div>
            ${ilustracjaPogody(aktualna.weather_code, aktualna.is_day)}
        </div>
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
        uzupelnijWyborInstalacji();
        wyborInstalacji.disabled = false;
        przygotujListeObiektow();
        aktualizujMape();
        widokGrupy(obiekty);
        zoomPolski = mapa ? mapa.getZoom() : null;
        aktualizujPrzyciskPowrotu();
        pokazNaMapie.hidden = !mapa;
        const parametr = new URLSearchParams(window.location.search).get("obiekt");
        const wskazany = obiekty.find(o => String(o.id) === parametr);
        wybierzObiekt(wskazany || obiekty[0], Boolean(wskazany));
    } catch (blad) {
        statusListyObiektow.textContent = "Nie udało się wczytać obiektów. Odśwież stronę i spróbuj ponownie.";
        statusPogodyObiektu.textContent = "Pogoda dla obiektu jest niedostępna.";
        if (mapa) statusMapy.textContent = "Nie udało się wczytać obiektów na mapie.";
        document.querySelector("#status-wykresu").textContent = "Nie udało się wczytać danych do porównania mocy.";
        return;
    }
    pokazWykresMocy(obiekty, function (obiekt) {
        if (mapa) przejdzDoMapy(obiekt);
        else {
            wybierzObiekt(obiekt, false);
            document.querySelector("#pogoda-obiektu").scrollIntoView({block: "start"});
        }
    });
}

wczytajObiekty();
window.setInterval(function () {
    if (wybranyObiekt) pobierzPogodeObiektu(wybranyObiekt);
}, 15 * 60 * 1000);

