/**
 * Driver View - Load and display assigned tasks
 */

document.addEventListener('DOMContentLoaded', () => {
    loadTasks('Ahmed Al-Farsi');
});

async function loadTasks(driverName) {
    document.getElementById('driver-loading').style.display = 'flex';
    document.getElementById('driver-tasks').innerHTML = '';
    document.getElementById('driver-empty').style.display = 'none';

    try {
        const res = await fetch(`/api/driver/tasks?driver=${encodeURIComponent(driverName)}`);
        const data = await res.json();

        // Populate driver selector
        const sel = document.getElementById('driver-select');
        if (sel.options.length === 0) {
            data.drivers.forEach(d => {
                const opt = document.createElement('option');
                opt.value = d;
                opt.textContent = d;
                if (d === data.current_driver) opt.selected = true;
                sel.appendChild(opt);
            });
            sel.addEventListener('change', () => loadTasks(sel.value));
        }

        document.getElementById('driver-loading').style.display = 'none';

        if (data.tasks.length === 0) {
            document.getElementById('driver-empty').style.display = 'block';
            return;
        }

        const container = document.getElementById('driver-tasks');
        container.innerHTML = data.tasks.map(t => {
            // Plan display
            let planClass, planText;
            if (!t.selected_plan) {
                planClass = 'task-card-plan--pending';
                planText = 'Awaiting Assignment';
            } else if (t.selected_plan === 'none') {
                planClass = 'task-card-plan--none';
                planText = 'Normal Delivery';
            } else if (t.selected_plan === 'A') {
                planClass = 'task-card-plan--a';
                planText = 'Plan A';
            } else {
                planClass = 'task-card-plan--b';
                planText = 'Plan B';
            }

            const timeH = Math.floor(t.predicted_time / 60);
            const timeM = Math.round(t.predicted_time % 60);
            const timeStr = timeH > 0 ? `${timeH}h ${timeM}min` : `${timeM}min`;

            const statusBadge = t.status === 'delayed' ? 'badge--red' :
                                t.status === 'in_transit' ? 'badge--blue' : 'badge--gray';

            // Weather instruction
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
                        <div class="task-card-field-value">${t.origin} \u2192 ${t.destination}</div>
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
                        <div class="task-card-field-value"><span class="badge ${t.risk_level === 'High Risk' ? 'badge--red' : t.risk_level === 'Medium Risk' ? 'badge--amber' : t.risk_level === 'Low Risk' ? 'badge--blue' : 'badge--green'}">${t.risk_level}</span></div>
                    </div>
                    <div class="task-card-field">
                        <div class="task-card-field-label">Weather</div>
                        <div class="task-card-field-value">${t.weather.condition} \u00B7 ${t.weather.temp}\u00B0C \u00B7 ${t.weather.wind} km/h wind</div>
                    </div>
                </div>
                <div class="task-card-instructions">
                    <strong>Instructions:</strong> ${wxInstruction}
                    ${t.selected_plan === 'A' ? '<br><strong>Plan A:</strong> Adjust route timing, allow buffer for delays.' : ''}
                    ${t.selected_plan === 'B' ? '<br><strong>Plan B:</strong> Use alternate safer route. Customer has been notified of delay.' : ''}
                </div>
            </div>`;
        }).join('');
    } catch (e) {
        document.getElementById('driver-loading').innerHTML = '<span style="color:#ef4444">Failed to load</span>';
    }
}
