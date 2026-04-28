/**
 * Customer Tracking - Simple shipment lookup
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('track-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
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

        try {
            const res = await fetch('/api/customer/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tracking_id: tid }),
            });
            const data = await res.json();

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
    });
});

function showResult(d) {
    document.getElementById('track-result').style.display = 'block';

    // Time
    const t = document.getElementById('cust-time');
    if (d.hours > 0) {
        t.innerHTML = `${d.hours}<span class="unit">h</span> ${d.minutes}<span class="unit">min</span>`;
    } else {
        t.innerHTML = `${d.minutes}<span class="unit">min</span>`;
    }

    // Route
    document.getElementById('cust-route').textContent = `${d.origin} \u2192 ${d.destination}`;

    // Tracking number
    document.getElementById('cust-tracking').textContent = d.tracking_id;

    // Status
    const statusEl = document.getElementById('cust-status');
    const iconEl = document.getElementById('cust-status-icon');
    const label = d.status.replace('_', ' ');
    statusEl.textContent = label.charAt(0).toUpperCase() + label.slice(1);

    iconEl.className = 'info-card-icon';
    if (d.status === 'delivered') {
        iconEl.classList.add('info-card-icon--green');
    } else if (d.status === 'delayed') {
        iconEl.classList.add('info-card-icon--amber');
    } else {
        iconEl.classList.add('info-card-icon--blue');
    }

    // Risk level
    const riskEl = document.getElementById('cust-risk');
    const riskIcon = document.getElementById('cust-risk-icon');
    riskEl.textContent = d.risk_level || '--';
    riskIcon.className = 'info-card-icon';
    if (d.risk_level === 'Red Level') {
        riskIcon.classList.add('info-card-icon--amber');
    } else if (d.risk_level === 'Amber Level') {
        riskIcon.classList.add('info-card-icon--amber');
    } else if (d.risk_level === 'Green Level') {
        riskIcon.classList.add('info-card-icon--green');
    } else {
        riskIcon.classList.add('info-card-icon--green');
    }

    // Delay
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
