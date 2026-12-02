const formatMocy = new Intl.NumberFormat("pl-PL", {maximumFractionDigits: 3});
const odcienieMocy = {slonce: "#986419", wiatr: "#257b83", woda: "#42699b", biomasa: "#587734", biogaz: "#78508b"};

function rysujSlupki(canvas, etykiety, liczby, jednostka, os, kolory, wybierz) {
    const liczbyNaWykresie = {
        id: "liczbyNaWykresie",
        afterDatasetsDraw(wykres) {
            const ctx = wykres.ctx;
            ctx.save();
            ctx.fillStyle = "#223e36";
            ctx.font = "bold 12px Arial, sans-serif";
            ctx.textBaseline = "middle";
            wykres.getDatasetMeta(0).data.forEach(function (slupek, i) {
                ctx.fillText(formatMocy.format(liczby[i]), slupek.x + 5, slupek.y);
            });
            ctx.restore();
        }
    };
    return new Chart(canvas, {
        type: "bar",
        data: {labels: etykiety, datasets: [{label: os, data: liczby, backgroundColor: kolory, borderRadius: 4, maxBarThickness: 19}]},
        plugins: [liczbyNaWykresie],
        options: {
            indexAxis: "y", locale: "pl-PL", responsive: true, maintainAspectRatio: false, animation: false,
            layout: {padding: {right: 29}},
            interaction: {mode: "index", axis: "y", intersect: false},
            plugins: {
                legend: {display: false},
                tooltip: {displayColors: false, callbacks: {label: ctx => formatMocy.format(ctx.parsed.x) + " " + jednostka}}
            },
            scales: {
                x: {beginAtZero: true, grid: {color: "#dfe9e4"}, ticks: {maxTicksLimit: 4, color: "#445e54"},
                    title: {display: true, text: os, color: "#334e43"}},
                y: {grid: {display: false}, ticks: {autoSkip: false, color: "#253b3a", font: {size: 12}}}
            },
            onClick(e, elementy, wykres) {
                if (wybierz && elementy.length && wykres.isPointInArea(e)) wybierz(elementy[0].index);
            },
            onHover(e, elementy, wykres) {
                if (wybierz) canvas.style.cursor = elementy.length && wykres.isPointInArea(e) ? "pointer" : "default";
            }
        }
    });
}

function pokazWykresEnergii() {
    const canvas = document.querySelector("#wykres-energii");
    const przyklad = document.querySelector("#tabela-stala");
    if (typeof Chart === "undefined") {
        canvas.parentElement.hidden = true;
        return;
    }
    let wykres;
    function pokazPrzyklad() {
        if (przyklad.open && !wykres) wykres = rysujSlupki(canvas, ["1 godz.", "3 godz.", "6 godz."], [2, 6, 12], "MWh", "Energia [MWh]", "#387964");
    }
    przyklad.addEventListener("toggle", pokazPrzyklad);
    pokazPrzyklad();
}

function pokazWykresMocy(obiekty, pokazObiekt) {
    const porownanie = obiekty.filter(o => Number.isFinite(o.mocElektrycznaMW)).sort((a, b) => b.mocElektrycznaMW - a.mocElektrycznaMW);
    const status = document.querySelector("#status-wykresu");
    if (!porownanie.length) {
        status.textContent = "Brak danych liczbowych do porównania.";
        return;
    }
    const tabela = document.querySelector("#tabela-mocy");
    const wiersze = document.querySelector("#wiersze-mocy");
    tabela.hidden = false;
    for (const obiekt of porownanie) {
        const tr = document.createElement("tr");
        const nazwa = document.createElement("th");
        nazwa.scope = "row";
        const link = document.createElement("a");
        link.href = "#mapa-tytul";
        link.textContent = obiekt.nazwa;
        link.addEventListener("click", e => { e.preventDefault(); pokazObiekt(obiekt); });
        nazwa.append(link);
        const moc = document.createElement("td");
        moc.textContent = formatMocy.format(obiekt.mocElektrycznaMW);
        tr.append(nazwa, moc);
        wiersze.append(tr);
    }
    if (typeof Chart === "undefined") {
        tabela.open = true;
        status.textContent = "Wykres jest niedostępny. Wartości znajdziesz w tabeli.";
        return;
    }
    const canvas = document.querySelector("#wykres-mocy");
    canvas.parentElement.hidden = false;
    canvas.parentElement.style.height = (90 + 31 * porownanie.length) + "px";
    rysujSlupki(canvas, porownanie.map(o => o.skrot || o.nazwa), porownanie.map(o => o.mocElektrycznaMW),
        "MW", "Moc elektryczna [MW]", porownanie.map(o => odcienieMocy[o.rodzaj] || "#387964"), i => pokazObiekt(porownanie[i]));
    status.textContent = "";
}

if (document.querySelector("#tabela-stala")) pokazWykresEnergii();

function symulujDobePV(moc, popyt, pojemnosc, dzien, profil) {
    const zima = dzien === "zima";
    const wschod = zima ? 8 : 5, zachod = zima ? 16 : 21;
    const garb = (h, s, szer) => Math.exp(-0.5 * ((h - s) / szer) ** 2);
    const wagi = Array.from({length: 24}, (_, h) => {
        if (profil === "rowno") return 1;
        if (profil === "dzien") return 0.4 + 1.8 * garb(h, 12.5, 3.1) + 0.6 * garb(h, 19, 1.7);
        return 0.35 + 1.3 * garb(h, 7, 1.3) + 2.3 * garb(h, 20, 1.8);
    });
    const sumaWag = wagi.reduce((a, b) => a + b, 0);
    const sprawnosc = 0.95, limit = 3;
    let stan = 0;
    return wagi.map((waga, h) => {
        const t = h + 0.5;
        const slonce = t <= wschod || t >= zachod ? 0 : Math.sin(Math.PI * (t - wschod) / (zachod - wschod)) ** 1.6;
        const pogoda = dzien === "chmury" ? 0.82 - 0.68 * garb(t, 12.5, 2.6) : zima ? 0.39 : 0.82;
        const pv = moc * slonce * pogoda, zuzycie = popyt * waga / sumaWag;
        const wprost = Math.min(pv, zuzycie), nadwyzka = pv - wprost, brak = zuzycie - wprost;
        const laduj = Math.min(nadwyzka, limit, Math.max(0, pojemnosc - stan) / sprawnosc);
        const rozladuj = Math.min(brak, limit, stan * sprawnosc);
        stan = Math.max(0, Math.min(pojemnosc, stan + laduj * sprawnosc - rozladuj / sprawnosc));
        return {pv, zuzycie, wprost, laduj, rozladuj, zakup: brak - rozladuj, oddanie: nadwyzka - laduj, stan};
    });
}

function uruchomSymulatorPV() {
    const el = id => document.getElementById("pv-" + id);
    const pola = [["moc", "Moc paneli", 100], ["zuzycie", "Zużycie na dobę", 500], ["pojemnosc", "Pojemność magazynu", 200]];
    const liczba = n => n.toLocaleString("pl-PL", {maximumFractionDigits: 2});
    const energia = n => liczba(n) + " kWh";
    const godzina = h => String(h).padStart(2, "0") + ":00";
    let dane = [], wykres;

    function pokazGodzine() {
        if (!dane.length) return;
        const h = Number(el("godz").value), r = dane[h];
        const przedzial = godzina(h) + "–" + godzina(h + 1);
        el("przedzial").textContent = przedzial;
        el("godz").setAttribute("aria-valuetext", przedzial);
        const zrodla = [[r.wprost, "z paneli"], [r.rozladuj, "z magazynu"], [r.zakup, "z sieci"]]
            .filter(([v]) => v > 0).map(([v, opis]) => energia(v) + " " + opis);
        const bilans = zrodla.length ? "Dom pobiera " + zrodla.join(", ") + "." : "Dom nie pobiera energii.";
        const nadwyzki = [];
        if (r.laduj > 0.000001) nadwyzki.push(energia(r.laduj) + " na ładowanie");
        if (r.oddanie > 0.000001) nadwyzki.push(energia(r.oddanie) + " do sieci");
        el("odczyt").textContent = "Produkcja: " + energia(r.pv) + ". " + bilans + (nadwyzki.length ? " Nadwyżka: " + nadwyzki.join(", ") + "." : "") + " Stan magazynu na koniec godziny: " + energia(r.stan) + ".";
    }

    function rysuj() {
        const canvas = el("wykres");
        if (typeof Chart === "undefined") { canvas.parentElement.hidden = true; return; }
        const serie = [
            ["Prosto z paneli", "wprost", "#316b5b"], ["Z magazynu", "rozladuj", "#465e8c"],
            ["Z sieci", "zakup", "#ad613b"], ["Produkcja PV", "pv", "#83600a"]
        ];
        if (!wykres) {
            wykres = new Chart(canvas, {
                type: "bar",
                data: {labels: dane.map((_, h) => godzina(h)), datasets: serie.map(([label, klucz, kolor], i) => ({
                    label, type: i === 3 ? "line" : "bar", order: i === 3 ? 0 : 1, stack: i === 3 ? "pv" : "dom",
                    data: dane.map(d => d[klucz]), backgroundColor: kolor, borderColor: i === 3 ? kolor : "#ffffff",
                    borderWidth: i === 3 ? 3 : 1, borderSkipped: false, borderDash: i === 3 ? [6, 3] : [], pointRadius: 0, pointHoverRadius: 3
                }))},
                options: {
                    responsive: true, maintainAspectRatio: false, animation: false, locale: "pl-PL",
                    interaction: {mode: "index", intersect: false},
                    plugins: {legend: {display: false}, tooltip: {callbacks: {label: ctx => ctx.dataset.label + ": " + energia(ctx.parsed.y)}}},
                    scales: {
                        x: {stacked: true, grid: {display: false}, ticks: {maxTicksLimit: 6, maxRotation: 0}},
                        y: {stacked: true, beginAtZero: true, suggestedMax: 1, grid: {color: "#e1eae5"}, ticks: {maxTicksLimit: 5}, title: {display: true, text: "Energia [kWh]"}}
                    },
                    onClick(event, punkty) {
                        if (!punkty.length) return;
                        el("godz").value = String(punkty[0].index);
                        pokazGodzine();
                    }
                }
            });
        } else {
            serie.forEach((s, i) => { wykres.data.datasets[i].data = dane.map(d => d[s[1]]); });
            wykres.update("none");
        }
    }

    function przelicz() {
        const bledy = [];
        const wartosci = pola.map(([id, nazwa, maks]) => {
            const pole = el(id), tekst = pole.value.trim().replace(",", ".");
            const n = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(tekst) ? Number(tekst) : NaN;
            const blad = !Number.isFinite(n) || n > maks;
            pole.setAttribute("aria-invalid", String(blad));
            if (blad) bledy.push(nazwa + ": wpisz liczbę od 0 do " + maks + ".");
            return n;
        });
        el("blad").textContent = bledy.join(" ");
        el("wyniki").hidden = bledy.length > 0;
        if (bledy.length) { dane = []; return; }
        const [moc, zuzycie, pojemnosc] = wartosci;
        dane = symulujDobePV(moc, zuzycie, pojemnosc, el("dzien").value, el("profil").value);
        const suma = klucz => dane.reduce((s, r) => s + r[klucz], 0);
        const zakup = suma("zakup"), zMagazynu = suma("rozladuj");
        el("udzial").textContent = zuzycie ? Math.round(100 * (zuzycie - zakup) / zuzycie) + "%" : "—";
        el("import").textContent = energia(zakup);
        el("eksport").textContent = energia(suma("oddanie"));
        el("porownanie").textContent = pojemnosc === 0 ? "Magazyn odłączony. Nadwyżka z paneli trafia bezpośrednio do sieci."
            : zMagazynu < 0.000001 ? "W tym wariancie magazyn nie zmniejsza poboru z sieci w ciągu tej doby."
            : "Bez magazynu dom pobrałby z sieci " + energia(zakup + zMagazynu) + ". Magazyn zmniejsza ten pobór o " + energia(zMagazynu) + ".";
        pokazGodzine();
        rysuj();
    }
    pola.forEach(([id]) => el(id).addEventListener("input", przelicz));
    ["dzien", "profil"].forEach(id => el(id).addEventListener("change", przelicz));
    el("godz").addEventListener("input", pokazGodzine);
    przelicz();
}

if (document.querySelector("#pv-moc")) uruchomSymulatorPV();
