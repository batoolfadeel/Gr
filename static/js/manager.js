/**
 * Manager Dashboard
 * Tab switching, data loading, plan assignment, client-side pagination
 */

let DATA = null;
const PER_PAGE = 8;

/* ── Pagination engine ── */
const pages = {};  // { tableId: { rows: [...htmlStrings], page: 1, total: N } }

function paginate(tableId, pgId, allRows) {
    const total = Math.ceil(allRows.length / PER_PAGE);
    pages[tableId] = { rows: allRows, page: 1, total };
    renderPage(tableId, pgId, 1);
}

function renderPage(tableId, pgId, page) {
    const p = pages[tableId];
    p.page = page;
    const start = (page - 1) * PER_PAGE;
    const slice = p.rows.slice(start, start + PER_PAGE);

    document.querySelector(`#${tableId} tbody`).innerHTML = slice.join('');
    document.getElementById(pgId).innerHTML = buildPgControls(tableId, pgId, page, p.total, p.rows.length);
}

function buildPgControls(tableId, pgId, current, total, rowCount) {
    if (total <= 1) {
        return `<div class="pg-info">${rowCount} record${rowCount !== 1 ? 's' : ''}</div>`;
    }

    let html = `<div class="pg-info">Page ${current} of ${total} &middot; ${rowCount} records</div><div class="pg-btns">`;

    // Previous
    html += `<button class="pg-btn ${current === 1 ? 'pg-btn--disabled' : ''}" ${current === 1 ? 'disabled' : ''} onclick="renderPage('${tableId}','${pgId}',${current - 1})">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
    </button>`;

    // Page numbers
    const range = pageRange(current, total);
    for (const n of range) {
        if (n === '...') {
            html += `<span class="pg-dots">&hellip;</span>`;
        } else {
            html += `<button class="pg-btn pg-num ${n === current ? 'pg-num--active' : ''}" onclick="renderPage('${tableId}','${pgId}',${n})">${n}</button>`;
        }
    }

    // Next
    html += `<button class="pg-btn ${current === total ? 'pg-btn--disabled' : ''}" ${current === total ? 'disabled' : ''} onclick="renderPage('${tableId}','${pgId}',${current + 1})">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
    </button>`;

    html += '</div>';
    return html;
}

function pageRange(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const r = [];
    r.push(1);
    if (current > 3) r.push('...');
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) r.push(i);
    if (current < total - 2) r.push('...');
    r.push(total);
    return r;
}


/* ── Init ── */
document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    try {
        const res = await fetch('/api/manager/data');
        DATA = await res.json();
        document.getElementById('mgr-loading').style.display = 'none';
        renderDash1();
        renderDash2();
        renderAssign();
        document.getElementById('tab-dash1').style.display = 'block';
    } catch (e) {
        document.getElementById('mgr-loading').innerHTML = '<span style="color:#ef4444">Failed to load data</span>';
    }
});

function initTabs() {
    document.querySelectorAll('.tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
            btn.classList.add('active');
            document.getElementById('tab-' + btn.dataset.tab).style.display = 'block';
        });
    });
}

/* ── Metric card builder ── */
function mc(icon, value, label, sub, accent) {
    return `
    <div class="mc" style="--mc-accent:${accent};">
        <div class="mc-icon">${icon}</div>
        <div class="mc-body">
            <div class="mc-val">${value}</div>
            <div class="mc-label">${label}</div>
            ${sub ? `<div class="mc-sub">${sub}</div>` : ''}
        </div>
        <div class="mc-bar"></div>
    </div>`;
}

const I = {
    planA: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
    planB: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>',
    noPlan: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    total: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/></svg>',
    onTime: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    low: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>',
    med: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    high: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    states: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    delivered: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    transit: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
    pending: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
};

/* ── Chart builders (pure SVG, no library) ── */

function donutChart(containerId, segments, centerLabel) {
    const size = 160, stroke = 22, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
    const total = segments.reduce((a, b) => a + b.value, 0);
    if (total === 0) { document.getElementById(containerId).innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:30px;">No data</div>'; return; }

    let offset = 0;
    const arcs = segments.map(seg => {
        const pct = seg.value / total;
        const dash = pct * circ;
        const gap = circ - dash;
        const html = `<circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${gap}" stroke-dashoffset="${-offset}" stroke-linecap="round" style="transition:stroke-dashoffset 0.6s ease;"/>`;
        offset += dash;
        return html;
    });

    const legend = segments.map(seg => {
        const pct = total > 0 ? Math.round(seg.value / total * 100) : 0;
        return `<div class="donut-legend-item"><span class="donut-legend-dot" style="background:${seg.color}"></span><span class="donut-legend-label">${seg.label}</span><span class="donut-legend-val">${seg.value} <span class="donut-legend-pct">(${pct}%)</span></span></div>`;
    }).join('');

    document.getElementById(containerId).innerHTML = `
        <div class="donut-wrap">
            <div class="donut-svg-wrap">
                <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
                    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--border-light)" stroke-width="${stroke}"/>
                    ${arcs.join('')}
                </svg>
                <div class="donut-center">
                    <div class="donut-center-val">${total}</div>
                    <div class="donut-center-label">${centerLabel}</div>
                </div>
            </div>
            <div class="donut-legend">${legend}</div>
        </div>`;
}

function hBarChart(containerId, bars) {
    const max = Math.max(...bars.map(b => b.value), 1);
    const html = bars.map(b => {
        const pct = Math.round(b.value / max * 100);
        return `<div class="hbar-row">
            <div class="hbar-label">${b.label}</div>
            <div class="hbar-track">
                <div class="hbar-fill" style="width:${pct}%;background:${b.color};"></div>
            </div>
            <div class="hbar-val">${b.value}</div>
        </div>`;
    }).join('');
    document.getElementById(containerId).innerHTML = `<div class="hbar-chart">${html}</div>`;
}

function progressRing(containerId, value, total, color, label) {
    const size = 140, stroke = 16, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
    const pct = total > 0 ? value / total : 0;
    const dash = pct * circ;

    document.getElementById(containerId).innerHTML = `
        <div class="ring-wrap">
            <div class="ring-svg-wrap">
                <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
                    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--border-light)" stroke-width="${stroke}"/>
                    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${circ * 0.25}" stroke-linecap="round" style="transition:stroke-dasharray 0.8s ease;"/>
                </svg>
                <div class="donut-center">
                    <div class="donut-center-val">${Math.round(pct * 100)}%</div>
                    <div class="donut-center-label">${label}</div>
                </div>
            </div>
            <div class="ring-stats">
                <div class="ring-stat"><span class="ring-stat-val" style="color:${color}">${value}</span> <span class="ring-stat-label">completed</span></div>
                <div class="ring-stat"><span class="ring-stat-val">${total - value}</span> <span class="ring-stat-label">remaining</span></div>
                <div class="ring-stat"><span class="ring-stat-val">${total}</span> <span class="ring-stat-label">total</span></div>
            </div>
        </div>`;
}

/* ── Dashboard 1 ── */
function renderDash1() {
    const s = DATA.stats;

    document.getElementById('plan-kpis').innerHTML =
        mc(I.planA, s.plan_a_count, 'Plan A', 'Moderate adjustment', '#3b6cf5') +
        mc(I.planB, s.plan_b_count, 'Plan B', 'Major intervention', '#f59e0b') +
        mc(I.noPlan, s.no_plan_count, 'No Plan Needed', 'Normal delivery', '#10b981') +
        mc(I.total, s.total, 'Total Shipments', 'All records', '#64748b');

    document.getElementById('risk-kpis').innerHTML =
        mc(I.onTime, s.on_time, 'On Time', '\u2264 0 min delay', '#10b981') +
        mc(I.low, s.low_risk, 'Low Risk', '\u2264 30 min delay', '#3b6cf5') +
        mc(I.med, s.medium_risk, 'Medium Risk', '\u2264 60 min delay', '#f59e0b') +
        mc(I.high, s.high_risk, 'High Risk', '> 60 min delay', '#ef4444');

    // Weather table — paginated
    const weatherRows = DATA.weather_by_state.map(w => {
        const sevBadge = w.severity > 0.35 ? 'badge--red' : w.severity > 0.2 ? 'badge--amber' : 'badge--green';
        const condBadge = w.condition === 'Heavy Rain' ? 'badge--red' : w.condition === 'Light Rain' ? 'badge--amber' : 'badge--green';
        return `<tr>
            <td><span style="font-weight:600">${w.state}</span></td>
            <td><span class="badge ${condBadge}">${w.condition}</span></td>
            <td class="text-right mono">${w.temp}\u00B0C</td>
            <td class="text-right mono">${w.rain} mm</td>
            <td class="text-right mono">${w.wind} km/h</td>
            <td><span class="badge ${sevBadge}">${w.severity}</span></td>
        </tr>`;
    });
    paginate('weather-table', 'pg-weather', weatherRows);

    // Comparison table — paginated
    const compRows = DATA.shipments.map(s => {
        const planBadge = s.recommended_plan === 'B' ? 'badge--red' : s.recommended_plan === 'A' ? 'badge--amber' : 'badge--green';
        const planLabel = s.recommended_plan === 'none' ? 'Normal' : 'Plan ' + s.recommended_plan;
        const riskBadge = s.risk_level === 'High Risk' ? 'badge--red' : s.risk_level === 'Medium Risk' ? 'badge--amber' : s.risk_level === 'Low Risk' ? 'badge--blue' : 'badge--green';
        return `<tr>
            <td><code>${s.tracking_id}</code></td>
            <td>${s.origin} \u2192 ${s.destination}</td>
            <td class="text-right mono">${s.ideal_time} min</td>
            <td class="text-right mono">${s.predicted_time} min</td>
            <td class="text-right mono" style="font-weight:600">${s.delay_diff > 0 ? '+' : ''}${s.delay_diff} min</td>
            <td><span class="badge ${riskBadge}">${s.risk_level}</span></td>
            <td><span class="badge ${planBadge}">${planLabel}</span></td>
            <td style="font-size:12px;color:var(--text-secondary);max-width:220px">${s.recommended_reason}</td>
        </tr>`;
    });
    paginate('comparison-table', 'pg-comparison', compRows);

    // Plan distribution donut
    donutChart('chart-plan', [
        { label: 'Plan A', value: s.plan_a_count, color: '#3b6cf5' },
        { label: 'Plan B', value: s.plan_b_count, color: '#f59e0b' },
        { label: 'No Plan', value: s.no_plan_count, color: '#10b981' },
    ], 'Total');

    // Risk breakdown bars
    hBarChart('chart-risk', [
        { label: 'On Time', value: s.on_time, color: '#10b981' },
        { label: 'Low Risk', value: s.low_risk, color: '#3b6cf5' },
        { label: 'Medium Risk', value: s.medium_risk, color: '#f59e0b' },
        { label: 'High Risk', value: s.high_risk, color: '#ef4444' },
    ]);

    // Quick Insights (derived from existing data)
    const rainyStates = DATA.weather_by_state.filter(w => w.condition !== 'Clear');
    const highRiskShipments = DATA.shipments.filter(s => s.risk_level === 'High Risk');
    const delayedShipments = DATA.shipments.filter(s => s.status === 'delayed');
    const avgDelay = DATA.shipments.length > 0
        ? Math.round(DATA.shipments.reduce((a, b) => a + b.delay_diff, 0) / DATA.shipments.length)
        : 0;
    const needsPlan = DATA.shipments.filter(s => s.status !== 'delivered' && !s.selected_plan);

    document.getElementById('insights-content').innerHTML = `
        <div class="insight-list">
            <div class="insight-item">
                <div class="insight-dot insight-dot--blue"></div>
                <div class="insight-text">Average delay across all shipments: <strong>${avgDelay} min</strong></div>
            </div>
            <div class="insight-item">
                <div class="insight-dot insight-dot--amber"></div>
                <div class="insight-text">${rainyStates.length} of ${DATA.weather_by_state.length} states reporting rain conditions</div>
            </div>
            <div class="insight-item">
                <div class="insight-dot insight-dot--red"></div>
                <div class="insight-text">${highRiskShipments.length} shipments classified as High Risk (&gt; 60 min delay)</div>
            </div>
            <div class="insight-item">
                <div class="insight-dot insight-dot--amber"></div>
                <div class="insight-text">${delayedShipments.length} shipments currently in delayed status</div>
            </div>
            <div class="insight-item">
                <div class="insight-dot ${needsPlan.length > 0 ? 'insight-dot--red' : 'insight-dot--green'}"></div>
                <div class="insight-text">${needsPlan.length > 0 ? needsPlan.length + ' shipments awaiting plan assignment' : 'All active shipments have assigned plans'}</div>
            </div>
            <div class="insight-item">
                <div class="insight-dot insight-dot--green"></div>
                <div class="insight-text">${s.delivered} of ${s.total} shipments successfully delivered (${Math.round(s.delivered / s.total * 100)}%)</div>
            </div>
        </div>
    `;
}

/* ── Dashboard 2 ── */
function renderDash2() {
    const s = DATA.stats;

    document.getElementById('ops-kpis').innerHTML =
        mc(I.states, s.states_count, 'States Covered', 'Active regions', '#64748b') +
        mc(I.delivered, s.delivered, 'Delivered', 'Completed shipments', '#10b981') +
        mc(I.transit, s.in_transit, 'In Transit', 'On the road', '#3b6cf5') +
        mc(I.pending, s.pending + s.delayed, 'Pending / Delayed', 'Needs attention', '#f59e0b');

    const st = DATA.stats;
    document.getElementById('status-grid').innerHTML =
        mc(I.delivered, st.delivered, 'Delivered', null, '#10b981') +
        mc(I.transit, st.in_transit, 'In Transit', null, '#3b6cf5') +
        mc(I.high, st.delayed, 'Delayed', null, '#ef4444') +
        mc(I.pending, st.pending, 'Pending', null, '#64748b');

    // Movement table — paginated
    const moveRows = DATA.shipments.map(s => {
        const sBadge = s.status === 'delivered' ? 'badge--green' : s.status === 'in_transit' ? 'badge--blue' : s.status === 'delayed' ? 'badge--red' : 'badge--gray';
        const dist = Math.round(s.ideal_time / 5);
        const timeH = Math.floor(s.predicted_time / 60);
        const timeM = Math.round(s.predicted_time % 60);
        const timeStr = timeH > 0 ? `${timeH}h ${timeM}m` : `${timeM}m`;
        return `<tr>
            <td><code>${s.tracking_id}</code></td>
            <td>${s.origin}</td>
            <td>${s.destination}</td>
            <td class="text-right mono">${dist} km</td>
            <td class="text-right mono">${timeStr}</td>
            <td><span class="badge ${sBadge}">${s.status.replace('_', ' ')}</span></td>
            <td style="font-size:12px">${s.driver}</td>
        </tr>`;
    });
    paginate('movement-table', 'pg-movement', moveRows);

    // Status donut
    donutChart('chart-status', [
        { label: 'Delivered', value: st.delivered, color: '#10b981' },
        { label: 'In Transit', value: st.in_transit, color: '#3b6cf5' },
        { label: 'Delayed', value: st.delayed, color: '#ef4444' },
        { label: 'Pending', value: st.pending, color: '#94a3b8' },
    ], 'Shipments');

    // Delivery progress ring
    progressRing('chart-delivery', st.delivered, st.total, '#10b981', 'Delivered');
}

/* ── Assign Plans — paginated ── */
function renderAssign() {
    const assignRows = DATA.shipments
        .filter(s => s.status !== 'delivered')
        .map(s => {
            const recLabel = s.recommended_plan === 'none' ? 'Normal' : 'Plan ' + s.recommended_plan;
            const recBadge = s.recommended_plan === 'B' ? 'badge--red' : s.recommended_plan === 'A' ? 'badge--amber' : 'badge--green';
            const selNone = s.selected_plan === 'none' ? 'selected' : '';
            const selA = s.selected_plan === 'A' ? 'selected' : '';
            const selB = s.selected_plan === 'B' ? 'selected' : '';
            return `<tr>
                <td><code>${s.tracking_id}</code></td>
                <td style="font-size:12px">${s.origin} \u2192 ${s.destination}</td>
                <td><span class="badge ${s.weather.condition === 'Heavy Rain' ? 'badge--red' : s.weather.condition === 'Light Rain' ? 'badge--amber' : 'badge--green'}">${s.weather.condition}</span></td>
                <td class="text-right mono" style="font-weight:600">${s.delay_diff > 0 ? '+' : ''}${s.delay_diff}m</td>
                <td><span class="badge ${recBadge}">${recLabel}</span></td>
                <td>
                    <div class="plan-btn-group">
                        <button class="plan-btn ${selNone}" onclick="assignPlan('${s.tracking_id}','none',this)">Normal</button>
                        <button class="plan-btn ${selA}" onclick="assignPlan('${s.tracking_id}','A',this)">Plan A</button>
                        <button class="plan-btn ${selB}" onclick="assignPlan('${s.tracking_id}','B',this)">Plan B</button>
                    </div>
                </td>
            </tr>`;
        });

    if (assignRows.length === 0) {
        document.querySelector('#assign-table tbody').innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">All shipments have been delivered.</td></tr>';
        document.getElementById('pg-assign').innerHTML = '';
        return;
    }
    paginate('assign-table', 'pg-assign', assignRows);
}

async function assignPlan(trackingId, plan, btn) {
    const group = btn.parentElement;
    group.querySelectorAll('.plan-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');

    try {
        await fetch('/api/manager/assign-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tracking_id: trackingId, plan }),
        });
    } catch (e) {
        // silent
    }
}
