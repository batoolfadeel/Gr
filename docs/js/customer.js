/**
 * Customer Tracking — frontend port of static/js/customer.js
 * Replaces fetch('/api/customer/track') with trackShipment(tid).
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('track-form');
    if (!form) return;

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const btn = form.querySelector('.btn-primary');
        const btnText = btn.querySelector('.btn-text');
        const btnLoad = btn.querySelector('.btn-loading');

        btn.disabled = true;
        btnText.style.display = 'none';
        btnLoad.style.display = 'inline-flex';

        document.getElementById('track-result').style.display = 'none';
        document.getElementById('track-notfound').style.display = 'none';

        const tid = document.getElementById('tracking-input').value.trim().toUpperCase();

        setTimeout(() => {
            try {
                const data = trackShipment(tid);
                if (!data.found) {
                    document.getElementById('track-notfound').style.display = 'block';
                } else {
                    showResult(data);
                }
            } catch (err) {
                alert('Error: ' + err.message);
            } finally {
                btn.disabled = false;
                btnText.style.display = 'inline';
                btnLoad.style.display = 'none';
            }
        }, 200);
    });
});

function showResult(d) {
    document.getElementById('track-result').style.display = 'block';

    const t = document.getElementById('cust-time');
    if (d.hours > 0) {
        t.innerHTML = `${d.hours}<span class="unit">h</span> ${d.minutes}<span class="unit">min</span>`;
    } else {
        t.innerHTML = `${d.minutes}<span class="unit">min</span>`;
    }

    document.getElementById('cust-route').textContent = `${d.origin} → ${d.destination}`;
    document.getElementById('cust-tracking').textContent = d.tracking_id;

    const statusEl = document.getElementById('cust-status');
    const iconEl = document.getElementById('cust-status-icon');
    const label = d.status.replace('_', ' ');
    statusEl.textContent = label.charAt(0).toUpperCase() + label.slice(1);

    iconEl.className = 'info-card-icon';
    if (d.status === 'delivered')      iconEl.classList.add('info-card-icon--green');
    else if (d.status === 'delayed')   iconEl.classList.add('info-card-icon--amber');
    else                                iconEl.classList.add('info-card-icon--blue');

    const riskEl = document.getElementById('cust-risk');
    const riskIcon = document.getElementById('cust-risk-icon');
    riskEl.textContent = d.risk_level || '--';
    riskIcon.className = 'info-card-icon';
    if (d.risk_level === 'Red Level' || d.risk_level === 'Amber Level') riskIcon.classList.add('info-card-icon--amber');
    else                                                                  riskIcon.classList.add('info-card-icon--green');

    const delayEl = document.getElementById('cust-delay');
    if (d.has_delay && d.delay_reason) {
        delayEl.style.display = 'block';
        document.getElementById('cust-delay-reason').textContent = d.delay_reason;
    } else {
        delayEl.style.display = 'none';
    }

    setTimeout(() => {
        document.getElementById('track-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
}
