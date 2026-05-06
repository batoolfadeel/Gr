/**
 * Driver View — frontend port of static/js/driver.js
 * Replaces fetch('/api/driver/tasks') with getDriverTasks(name).
 */

const TASKS_PER_PAGE = 3;
let allCards = [];
let currentPage = 1;
let totalPages = 1;

document.addEventListener('DOMContentLoaded', () => {
    const session = AUTH.require('driver');
    if (!session) return;
    loadTasks(session.display_name);
});

function loadTasks(driverName) {
    document.getElementById('driver-loading').style.display = 'flex';
    document.getElementById('driver-tasks').innerHTML = '';
    document.getElementById('driver-pg').innerHTML = '';
    document.getElementById('driver-empty').style.display = 'none';

    setTimeout(() => {
        const data = getDriverTasks(driverName);
        document.getElementById('driver-loading').style.display = 'none';

        if (data.tasks.length === 0) {
            document.getElementById('driver-empty').style.display = 'block';
            return;
        }

        allCards = data.tasks.map(t => buildCard(t));
        totalPages = Math.ceil(allCards.length / TASKS_PER_PAGE);
        currentPage = 1;
        showPage(1);
    }, 150);
}

function buildCard(t) {
    let planClass, planText;
    if (!t.selected_plan) {
        planClass = 'task-card-plan--pending';
        planText = 'Awaiting Assignment';
    } else if (t.selected_plan === 'none') {
        planClass = 'task-card-plan--none';
        planText = 'No Plan';
    } else if (t.selected_plan === 'Green') {
        planClass = 'task-card-plan--green';
        planText = 'Green Plan';
    } else if (t.selected_plan === 'Red') {
        planClass = 'task-card-plan--red';
        planText = 'Red Plan';
    } else {
        planClass = 'task-card-plan--amber';
        planText = 'Amber Plan';
    }

    const timeH = Math.floor(t.predicted_time / 60);
    const timeM = Math.round(t.predicted_time % 60);
    const timeStr = timeH > 0 ? `${timeH}h ${timeM}min` : `${timeM}min`;

    const statusBadge = t.status === 'delayed' ? 'badge--red' :
                        t.status === 'in_transit' ? 'badge--blue' : 'badge--gray';

    const riskBadge = t.risk_level === 'Red Level' ? 'badge--red' :
                      t.risk_level === 'Amber Level' ? 'badge--amber-solid' :
                      t.risk_level === 'Green Level' ? 'badge--green' : 'badge--green';

    let wxInstruction = '';
    if (t.weather.condition === 'Heavy Rain') {
        wxInstruction = 'Heavy rain expected. Drive cautiously, use main roads, allow extra time.';
    } else if (t.weather.condition === 'Light Rain') {
        wxInstruction = 'Light rain in area. Reduce speed where needed, maintain safe distance.';
    } else {
        wxInstruction = 'Clear conditions. Proceed on standard route.';
    }

    return `
    <div class="task-card">
        <div class="task-card-header">
            <div class="task-card-id">${t.tracking_id}</div>
            <span class="task-card-plan ${planClass}">${planText}</span>
        </div>
        <div class="task-card-grid">
            <div class="task-card-field">
                <div class="task-card-field-label">Route</div>
                <div class="task-card-field-value">${t.origin} → ${t.destination}</div>
            </div>
            <div class="task-card-field">
                <div class="task-card-field-label">Expected Time</div>
                <div class="task-card-field-value">${timeStr}</div>
            </div>
            <div class="task-card-field">
                <div class="task-card-field-label">Distance</div>
                <div class="task-card-field-value">${t.distance_km} km</div>
            </div>
            <div class="task-card-field">
                <div class="task-card-field-label">Status</div>
                <div class="task-card-field-value"><span class="badge ${statusBadge}">${t.status.replace('_',' ')}</span></div>
            </div>
            <div class="task-card-field">
                <div class="task-card-field-label">Risk Level</div>
                <div class="task-card-field-value"><span class="badge ${riskBadge}">${t.risk_level}</span></div>
            </div>
            <div class="task-card-field">
                <div class="task-card-field-label">Weather</div>
                <div class="task-card-field-value">${t.weather.condition} · ${t.weather.temp}°C · ${t.weather.wind} km/h wind</div>
            </div>
        </div>
        <div class="task-card-instructions">
            <strong>Instructions:</strong> ${wxInstruction}
            ${t.selected_plan === 'Green' ? '<br><strong>Green Plan:</strong> Adjust route timing, allow buffer for delays.' : ''}
            ${t.selected_plan === 'Amber' ? '<br><strong>Amber Plan:</strong> Prepare alternate route, notify customer of possible delay.' : ''}
            ${t.selected_plan === 'Red' ? '<br><strong>Red Plan:</strong> Reschedule delivery, use safer route. Customer has been notified urgently.' : ''}
        </div>
    </div>`;
}

function showPage(page) {
    currentPage = page;
    const start = (page - 1) * TASKS_PER_PAGE;
    const slice = allCards.slice(start, start + TASKS_PER_PAGE);

    document.getElementById('driver-tasks').innerHTML = slice.join('');
    renderPagination();

    document.getElementById('driver-tasks').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPagination() {
    const el = document.getElementById('driver-pg');

    if (totalPages <= 1) {
        el.innerHTML = `<div class="dpg-info">${allCards.length} task${allCards.length !== 1 ? 's' : ''}</div>`;
        return;
    }

    let html = `<div class="dpg-info">Page ${currentPage} of ${totalPages} · ${allCards.length} tasks</div>`;
    html += '<div class="dpg-controls">';
    html += `<button class="dpg-btn dpg-btn--nav ${currentPage === 1 ? 'dpg-btn--disabled' : ''}" ${currentPage === 1 ? 'disabled' : ''} onclick="showPage(${currentPage - 1})">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        Prev
    </button>`;
    html += '<div class="dpg-pages">';
    const range = getPageRange(currentPage, totalPages);
    for (const n of range) {
        if (n === '...') html += '<span class="dpg-dots">…</span>';
        else html += `<button class="dpg-btn dpg-btn--num ${n === currentPage ? 'dpg-btn--active' : ''}" onclick="showPage(${n})">${n}</button>`;
    }
    html += '</div>';
    html += `<button class="dpg-btn dpg-btn--nav ${currentPage === totalPages ? 'dpg-btn--disabled' : ''}" ${currentPage === totalPages ? 'disabled' : ''} onclick="showPage(${currentPage + 1})">
        Next
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
    </button>`;
    html += '</div>';
    el.innerHTML = html;
}

function getPageRange(current, total) {
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
    const r = [1];
    if (current > 3) r.push('...');
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) r.push(i);
    if (current < total - 2) r.push('...');
    r.push(total);
    return r;
}
