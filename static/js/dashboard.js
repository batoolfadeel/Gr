/**
 * Dashboard - Plotly charts with clean neutral theme
 */

const C = {
    accent: '#3b6cf5',
    purple: '#7c3aed',
    green: '#10b981',
    red: '#ef4444',
    gray300: '#d1d5db',
    gray500: '#6b7280',
    gray100: '#f3f4f6',
    border: '#e5e7eb',
    text: '#374151',
    textMuted: '#9ca3af',
};

const BASE = {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, sans-serif', color: C.text, size: 12 },
    margin: { t: 24, r: 16, b: 48, l: 56 },
    xaxis: { gridcolor: C.gray100, zerolinecolor: C.border, linecolor: C.border },
    yaxis: { gridcolor: C.gray100, zerolinecolor: C.border, linecolor: C.border },
};

const CFG = { responsive: true, displayModeBar: false };

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch('/api/metrics');
        const data = await res.json();
        render(data);
    } catch (err) {
        document.getElementById('dash-loading').innerHTML =
            '<span style="color:' + C.red + '">Failed to load data</span>';
    }
});

function render(data) {
    document.getElementById('dash-loading').style.display = 'none';
    document.getElementById('dash-content').style.display = 'block';

    metricsCards(data);
    perfChart(data);
    featChart(data);
    scatterChart(data);
    distChart(data);
    errorChart(data);
    paramsNote(data);
}

function metricsCards(data) {
    const b = data.metrics_before, a = data.metrics_after;
    const el = document.getElementById('metrics-cards');

    const items = [
        { label: 'MAE', bv: b.MAE, av: a.MAE, lower: true, u: ' min' },
        { label: 'RMSE', bv: b.RMSE, av: a.RMSE, lower: true, u: ' min' },
        { label: 'R\u00B2', bv: b.R2, av: a.R2, lower: false, u: '' },
    ];

    let h = '';
    for (const m of items) {
        const d = m.av - m.bv;
        const ok = m.lower ? d < 0 : d > 0;
        const s = d > 0 ? '+' : '';

        h += `
        <div class="metric-card before">
            <div class="mc-label">${m.label} (Before)</div>
            <div class="mc-value">${m.bv}${m.u}</div>
        </div>
        <div class="metric-card after">
            <div class="mc-label">${m.label} (After)</div>
            <div class="mc-value">${m.av}${m.u}</div>
            <div class="mc-change ${ok ? 'improved' : 'worsened'}">${s}${d.toFixed(4)}</div>
        </div>`;
    }
    el.innerHTML = h;
    el.style.gridTemplateColumns = 'repeat(6, 1fr)';
}

function perfChart(data) {
    const b = data.metrics_before, a = data.metrics_after;

    Plotly.newPlot('chart-performance', [
        {
            x: ['MAE', 'RMSE', 'R\u00B2 \u00D7100'],
            y: [b.MAE, b.RMSE, b.R2 * 100],
            name: 'Before Tuning',
            type: 'bar',
            marker: { color: C.gray300, line: { color: C.border, width: 1 } },
        },
        {
            x: ['MAE', 'RMSE', 'R\u00B2 \u00D7100'],
            y: [a.MAE, a.RMSE, a.R2 * 100],
            name: 'After Tuning',
            type: 'bar',
            marker: {
                color: [C.accent, C.purple, C.green],
                line: { width: 0 },
            },
        },
    ], {
        ...BASE,
        barmode: 'group',
        legend: { orientation: 'h', y: -0.18, font: { size: 11 } },
        yaxis: { ...BASE.yaxis, title: { text: 'Value', font: { size: 12 } } },
    }, CFG);
}

function featChart(data) {
    const feats = data.feature_importances.slice().reverse();

    Plotly.newPlot('chart-features', [{
        type: 'bar',
        orientation: 'h',
        x: feats.map(f => f[1]),
        y: feats.map(f => f[0]),
        marker: {
            color: feats.map((_, i) => {
                const t = i / (feats.length - 1);
                return `rgba(59, ${Math.round(108 + 80 * t)}, 245, ${0.45 + 0.45 * t})`;
            }),
        },
    }], {
        ...BASE,
        margin: { t: 8, r: 16, b: 40, l: 170 },
        xaxis: { ...BASE.xaxis, title: { text: 'Importance', font: { size: 12 } } },
    }, CFG);
}

function scatterChart(data) {
    const p = data.predictions;
    const acts = p.map(x => x.actual), preds = p.map(x => x.predicted);
    const mx = Math.max(...acts, ...preds);

    Plotly.newPlot('chart-scatter', [
        {
            x: acts, y: preds,
            mode: 'markers',
            type: 'scatter',
            marker: { color: C.accent, opacity: 0.45, size: 5 },
            name: 'Predictions',
        },
        {
            x: [0, mx], y: [0, mx],
            mode: 'lines',
            type: 'scatter',
            line: { color: C.red, dash: 'dash', width: 1.5 },
            name: 'Perfect',
        },
    ], {
        ...BASE,
        xaxis: { ...BASE.xaxis, title: { text: 'Actual (min)', font: { size: 12 } } },
        yaxis: { ...BASE.yaxis, title: { text: 'Predicted (min)', font: { size: 12 } } },
        legend: { orientation: 'h', y: -0.18, font: { size: 11 } },
    }, CFG);
}

function distChart(data) {
    Plotly.newPlot('chart-dist', [{
        x: data.time_distribution,
        type: 'histogram',
        nbinsx: 50,
        marker: { color: 'rgba(59,108,245,0.35)', line: { color: C.accent, width: 0.5 } },
    }], {
        ...BASE,
        margin: { t: 16, r: 12, b: 44, l: 48 },
        xaxis: { ...BASE.xaxis, title: { text: 'Delivery Time (min)', font: { size: 11 } } },
        yaxis: { ...BASE.yaxis, title: { text: 'Count', font: { size: 11 } } },
    }, CFG);
}

function errorChart(data) {
    Plotly.newPlot('chart-error', [{
        x: data.error_distribution,
        type: 'histogram',
        nbinsx: 60,
        marker: { color: 'rgba(124,58,237,0.3)', line: { color: C.purple, width: 0.5 } },
    }], {
        ...BASE,
        margin: { t: 16, r: 12, b: 44, l: 48 },
        xaxis: { ...BASE.xaxis, title: { text: 'Error (min)', font: { size: 11 } } },
        yaxis: { ...BASE.yaxis, title: { text: 'Count', font: { size: 11 } } },
        shapes: [{
            type: 'line', x0: 0, x1: 0, y0: 0, y1: 1, yref: 'paper',
            line: { color: C.red, dash: 'dash', width: 1.5 },
        }],
    }, CFG);
}

function paramsNote(data) {
    const p = data.best_params;
    const parts = Object.entries(p).map(([k, v]) => `<b>${k}</b>: ${v}`).join(' &middot; ');
    document.getElementById('best-params').innerHTML =
        `<strong>Best Parameters:</strong> ${parts}<br>` +
        `Dataset: ${data.dataset_size.toLocaleString()} shipments &middot; RandomizedSearchCV (20 iterations, 3-fold CV)`;
}
