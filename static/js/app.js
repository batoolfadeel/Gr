/**
 * Prediction Page - Clean AJAX form submission
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('predict-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const btn = document.getElementById('btn-predict');
        const btnText = btn.querySelector('.btn-text');
        const btnLoad = btn.querySelector('.btn-loading');

        btn.disabled = true;
        btnText.style.display = 'none';
        btnLoad.style.display = 'inline-flex';

        const payload = {
            origin: document.getElementById('origin').value,
            destination: document.getElementById('destination').value,
            date: document.getElementById('date').value,
            service: document.getElementById('service').value,
        };

        try {
            const res = await fetch('/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('Prediction failed');
            displayResults(await res.json());
        } catch (err) {
            alert('Error: ' + err.message);
        } finally {
            btn.disabled = false;
            btnText.style.display = 'inline';
            btnLoad.style.display = 'none';
        }
    });
});


function displayResults(data) {
    const el = document.getElementById('results');
    el.style.display = 'none';
    void el.offsetHeight;
    el.style.display = 'block';

    setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    // Time
    const t = document.getElementById('result-time');
    if (data.hours > 0) {
        t.innerHTML = `${data.hours}<span class="unit">h</span> ${data.minutes}<span class="unit">min</span>`;
    } else {
        t.innerHTML = `${Math.round(data.prediction_minutes)}<span class="unit">min</span>`;
    }

    // Route
    const r = data.route;
    document.getElementById('result-route').textContent =
        `${r.origin} \u2192 ${r.destination} \u00B7 ${r.day}, ${r.date}`;

    // Stats
    document.getElementById('stat-distance').textContent = `${data.distance_km} km`;
    document.getElementById('stat-accuracy').textContent = `${(data.model.r2 * 100).toFixed(1)}%`;
    document.getElementById('stat-error').textContent = `\u00B1${data.model.mae} min`;

    // Weather summary in info card
    const w = data.weather;
    document.getElementById('stat-weather').textContent = `${w.temp}\u00B0C \u00B7 ${w.status}`;

    // Weather details
    document.getElementById('weather-city').textContent = w.city;
    document.getElementById('wx-temp').textContent = `${w.temp}\u00B0C`;
    document.getElementById('wx-rain').textContent = `${w.rain} mm`;
    document.getElementById('wx-wind').textContent = `${w.wind} km/h`;

    // Weather alert
    const alertEl = document.getElementById('weather-alert');
    alertEl.className = 'wx-alert ' + w.alert;

    const icons = {
        good: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
        warning: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>',
        danger: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>',
    };

    const msgs = {
        good: 'No weather delays expected',
        warning: `Light rain (${w.rain}mm) \u2014 minor delays possible`,
        danger: `Heavy rain (${w.rain}mm) \u2014 significant delays likely`,
    };

    alertEl.innerHTML = `${icons[w.alert]} ${msgs[w.alert]}`;

    // Summary
    document.getElementById('sum-route').textContent = `${r.origin} \u2192 ${r.destination}`;
    document.getElementById('sum-distance').textContent = `${data.distance_km} km`;
    document.getElementById('sum-day').textContent = `${r.day} \u00B7 ${r.is_weekend ? 'Weekend' : 'Weekday'}`;
    document.getElementById('sum-service').textContent = r.service;
    document.getElementById('sum-accuracy').textContent = `${(data.model.r2 * 100).toFixed(1)}% R\u00B2`;
}
