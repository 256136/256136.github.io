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
    if (typeof Chart !== "undefined") {
        rysujSlupki(canvas, ["1 godz.", "3 godz.", "6 godz."], [2, 6, 12], "MWh", "Energia [MWh]", "#387964");
    } else {
        canvas.parentElement.hidden = true;
        document.querySelector("#tabela-stala").open = true;
    }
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

pokazWykresEnergii();
