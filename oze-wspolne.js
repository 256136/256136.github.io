async function pobierzObiekty() {
    const odpowiedz = await fetch("obiekty.json");
    if (!odpowiedz.ok) throw new Error("Nie udało się wczytać obiektów");
    const dane = await odpowiedz.json();
    if (!Array.isArray(dane) || dane.length === 0 || dane.some(function (obiekt) {
        return !obiekt || typeof obiekt.id !== "number" || typeof obiekt.nazwa !== "string" ||
            typeof obiekt.rodzaj !== "string" || !Number.isFinite(obiekt.lat) || !Number.isFinite(obiekt.lon);
    })) throw new Error("Nieprawidłowe dane obiektów");
    return dane;
}

const miasta = [
    {nazwa: "Warszawa", lat: 52.2297, lon: 21.0122},
    {nazwa: "Kraków", lat: 50.0647, lon: 19.9450},
    {nazwa: "Łódź", lat: 51.7592, lon: 19.4560},
    {nazwa: "Wrocław", lat: 51.1079, lon: 17.0385},
    {nazwa: "Poznań", lat: 52.4064, lon: 16.9252},
    {nazwa: "Gdańsk", lat: 54.3520, lon: 18.6466},
    {nazwa: "Szczecin", lat: 53.4285, lon: 14.5528},
    {nazwa: "Lublin", lat: 51.2465, lon: 22.5684},
    {nazwa: "Białystok", lat: 53.1325, lon: 23.1688},
    {nazwa: "Katowice", lat: 50.2649, lon: 19.0238},
    {nazwa: "Bydgoszcz", lat: 53.1235, lon: 18.0084},
    {nazwa: "Toruń", lat: 53.0138, lon: 18.5984},
    {nazwa: "Rzeszów", lat: 50.0412, lon: 21.9991},
    {nazwa: "Olsztyn", lat: 53.7784, lon: 20.4801},
    {nazwa: "Opole", lat: 50.6751, lon: 17.9213},
    {nazwa: "Kielce", lat: 50.8661, lon: 20.6286},
    {nazwa: "Gorzów Wielkopolski", lat: 52.7368, lon: 15.2288},
    {nazwa: "Zielona Góra", lat: 51.9356, lon: 15.5062}
];

function ocenaSlonca(promieniowanie, dzien) {
    if (dzien === 0) return {tekst: "Noc — brak produkcji PV", klasa: "slabiej"};
    if (typeof promieniowanie !== "number" || !Number.isFinite(promieniowanie)) return {tekst: "Brak danych", klasa: "slabiej"};
    if (promieniowanie < 150) return {tekst: "Słabe warunki", klasa: "slabiej"};
    if (promieniowanie < 500) return {tekst: "Umiarkowane warunki", klasa: ""};
    return {tekst: "Dobre warunki", klasa: ""};
}

function ocenaWiatru(wiatr) {
    if (typeof wiatr !== "number" || !Number.isFinite(wiatr)) return {tekst: "Brak danych", klasa: "slabiej"};
    if (wiatr < 2) return {tekst: "Słaby wiatr", klasa: "slabiej"};
    if (wiatr < 5) return {tekst: "Umiarkowany wiatr", klasa: ""};
    if (wiatr < 12) return {tekst: "Sprzyjający wiatr", klasa: ""};
    return {tekst: "Silny wiatr — możliwe ograniczenia", klasa: "uwaga"};
}

function opisPogody(kod) {
    if (kod === 0) return "Bezchmurnie";
    if (kod === 1) return "Przeważnie pogodnie";
    if (kod === 2) return "Częściowe zachmurzenie";
    if (kod === 3) return "Pochmurno";
    if ([45, 48].includes(kod)) return "Mgła";
    if ([51, 53, 55, 56, 57].includes(kod)) return "Mżawka";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(kod)) return "Deszcz";
    if ([71, 73, 75, 77, 85, 86].includes(kod)) return "Śnieg";
    if ([95, 96, 99].includes(kod)) return "Burza";
    return "Aktualne warunki";
}

function ilustracjaPogody(kod, dzien) {
    if (typeof kod !== "number" || !Number.isFinite(kod)) {
        return '<span class="brak-ikony" aria-hidden="true">—</span>';
    }
    const pogodne = [0, 1, 2].includes(kod);
    const slonce = dzien === 1 && pogodne;
    const ksiezyc = dzien === 0 && pogodne;
    const chmura = ![0, 1].includes(kod);
    if (!slonce && !ksiezyc && !chmura) return '<span class="brak-ikony" aria-hidden="true">—</span>';
    const deszcz = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(kod);
    const snieg = [71, 73, 75, 77, 85, 86].includes(kod);
    const mgla = [45, 48].includes(kod);
    const burza = [95, 96, 99].includes(kod);
    const tarcza = slonce ? `<g class="pogoda-slonce"><circle cx="29" cy="25" r="10"/><path d="M29 7v5 M29 38v5 M11 25h5 M42 25h5 M16.3 12.3l3.6 3.6 M38.1 34.1l3.6 3.6 M41.7 12.3l-3.6 3.6 M19.9 34.1l-3.6 3.6"/></g>` : "";
    const noc = ksiezyc ? `<g class="pogoda-ksiezyc"><path d="M32 12a14 14 0 1 0 14 19A13 13 0 0 1 32 12Z"/><circle cx="46" cy="13" r="1.6"/><circle cx="51" cy="20" r="1"/></g>` : "";
    const obloki = chmura ? `<g class="pogoda-chmura"><path d="M24 47h31a10 10 0 0 0 .2-20A15.5 15.5 0 0 0 26 25a11.1 11.1 0 0 0-2 22Z"/></g>` : "";
    const krople = deszcz ? `<g class="pogoda-deszcz"><path d="M29 52l-2 5 M42 52l-2 5 M55 52l-2 5"/></g>` : "";
    const platki = snieg ? `<g class="pogoda-snieg"><circle cx="28" cy="54" r="2"/><circle cx="41" cy="57" r="2"/><circle cx="54" cy="54" r="2"/></g>` : "";
    const mgielka = mgla ? `<g class="pogoda-mgla"><path d="M24 53h27 M30 58h24"/></g>` : "";
    const blysk = burza ? `<path class="pogoda-blysk" d="M43 45l-5 9h5l-2 6 8-11h-5l3-4Z"/>` : "";
    return `<svg class="ikona-pogody" viewBox="0 0 80 64" aria-hidden="true" focusable="false">${tarcza}${noc}${obloki}${krople}${platki}${mgielka}${blysk}</svg>`;
}

function czasObrotuWiatraka(wiatr) {
    if (typeof wiatr !== "number" || !Number.isFinite(wiatr) || wiatr <= 0) return null;
    return Math.max(1.2, Math.min(50, 18 / wiatr)).toFixed(2);
}

function ilustracjaWiatraka(wiatr) {
    const czas = czasObrotuWiatraka(wiatr);
    const bezRuchu = czas === null ? " bez-wiatru" : "";
    const tempo = czas === null ? "" : ` style="--czas-obrotu: ${czas}s"`;
    return `<svg class="ikona-wiatraka" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <path class="wiatrak-grunt" d="M17 60h30"/>
        <path class="wiatrak-wieza" d="M29 26h6l3.5 33h-13Z"/>
        <g class="wiatrak-wirnik${bezRuchu}"${tempo}>
            <path class="wiatrak-lopata" d="M31 23C28.2 18 28.5 7 31.7 3c3.4 4 3.5 15 .9 20Z"/>
            <path class="wiatrak-lopata" d="M31 23C28.2 18 28.5 7 31.7 3c3.4 4 3.5 15 .9 20Z" transform="rotate(120 32 24)"/>
            <path class="wiatrak-lopata" d="M31 23C28.2 18 28.5 7 31.7 3c3.4 4 3.5 15 .9 20Z" transform="rotate(240 32 24)"/>
            <circle class="wiatrak-srodek" cx="32" cy="24" r="3.3"/>
        </g>
    </svg>`;
}

function pokazLiczbe(wartosc, jednostka, miejsca) {
    if (typeof wartosc !== "number" || !Number.isFinite(wartosc)) return "brak danych";
    return wartosc.toLocaleString("pl-PL", {maximumFractionDigits: miejsca}) + " " + jednostka;
}

function czasDanych(czas) {
    if (typeof czas !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(czas)) return "brak danych";
    return `${czas.slice(8, 10)}.${czas.slice(5, 7)}.${czas.slice(0, 4)}, ${czas.slice(11, 16)}`;
}

