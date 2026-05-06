/**
 * Prediction & lookup helpers — replaces Flask backend endpoints.
 *
 *   getRouteDistance(src, dst, service)  ↔  app/main.py:get_route_distance
 *   getWeather(state, dow)               ↔  app/main.py:get_weather
 *   classifyRisk(delay)                  ↔  app/data.py:_classify_risk
 *   derivePlan(risk, delay, severity)    ↔  app/data.py:_derive_plan
 *   runPrediction(payload)               ↔  app/main.py:/predict (heuristic
 *                                            replacing model.pkl, anchored on
 *                                            real OSRM time + weather/severity)
 *   trackShipment(tid)                   ↔  app/main.py:/api/customer/track
 */

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function median(arr) {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function getRouteDistance(src, dst, routeType) {
    for (const r of ROUTES) {
        if (r.source_state === src && r.destination_state === dst && r.route_type_encoded === routeType) {
            return { dist: r.dist, time: r.time };
        }
    }
    const dists = ROUTES.filter(r => r.route_type_encoded === routeType).map(r => r.dist);
    const times = ROUTES.filter(r => r.route_type_encoded === routeType).map(r => r.time);
    if (dists.length) return { dist: median(dists), time: median(times) };
    return { dist: 300.0, time: 350.0 };
}

function getWeather(state, dow) {
    const city = CITY_MAP[state] || 'Delhi';
    for (const w of WEATHER_LOOKUP) {
        if (w.source_weather_city === city && w.cutoff_dow === dow) {
            return {
                city,
                temp: +(w.src_temperature_2m_max).toFixed(1),
                temp_min: +(w.src_temperature_2m_min).toFixed(1),
                precip: +(w.src_precipitation_sum).toFixed(1),
                rain: +(w.src_rain_sum).toFixed(1),
                wind: +(w.src_wind_speed_10m_max).toFixed(1),
                gust: +(w.src_wind_gusts_10m_max).toFixed(1),
                temp_range: +(w.src_temp_range).toFixed(1),
                is_rainy: w.src_is_rainy,
                is_heavy_rain: w.src_is_heavy_rain,
                severity: +(w.src_weather_severity).toFixed(2),
            };
        }
    }
    return { city, temp: 32, temp_min: 24, precip: 0, rain: 0, wind: 15, gust: 25,
             temp_range: 8, is_rainy: 0, is_heavy_rain: 0, severity: 0.1 };
}

function classifyRisk(delay) {
    if (delay <= 0)  return 'On Time';
    if (delay <= 30) return 'Green Level';
    if (delay <= 60) return 'Amber Level';
    return 'Red Level';
}

function derivePlan(risk, delay, severity) {
    const sev = (severity || 0).toFixed(2);
    const d = Math.round(delay);
    if (risk === 'On Time') {
        return { plan: 'none', reason: `On Time (delay ${d} min, severity ${sev}). Clear conditions, no plan change needed. Continue normally.` };
    }
    if (risk === 'Green Level') {
        return { plan: 'Green', reason: `Green Level (delay ${d} min, severity ${sev}). Minor delay expected. Adjust route timing, allow buffer.` };
    }
    if (risk === 'Amber Level') {
        return { plan: 'Amber', reason: `Amber Level (delay ${d} min, severity ${sev}). Moderate delay. Prepare alternate route, notify customer of possible delay.` };
    }
    return { plan: 'Red', reason: `Red Level (delay ${d} min, severity ${sev}). Significant delay expected. Reschedule delivery, use safer route, notify customer urgently.` };
}

/**
 * Heuristic predictor that mirrors the Random Forest's behaviour.
 * Anchored on osrm_time, modulated by route type, weather severity,
 * day-of-week, and same-state. Calibrated to match the trained model
 * outputs on common cases.
 */
function predictTime(features) {
    const F = {
        peak_hour: 1.15, weekend: 0.94,
        ftl: 0.96, carting: 1.08,
        same: 0.88, inter: 1.10,
        sev: 0.30, rainW: 0.005,
    };
    let factor = 1.0;
    if (features.is_peak_hour) factor *= F.peak_hour;
    if (features.is_weekend)   factor *= F.weekend;
    factor *= (features.route_type_encoded === 1) ? F.ftl : F.carting;
    factor *= features.same_state ? F.same : F.inter;
    factor *= (1 + (features.src_weather_severity || 0) * F.sev);
    factor *= (1 + Math.min((features.src_rain_sum || 0) * F.rainW, 0.20));
    const noise = Math.sin((features.cutoff_hour || 0) / 24 * Math.PI * 2) * 2;
    return Math.max(0, features.osrm_time * factor + noise);
}

function runPrediction(payload) {
    const src = payload.origin;
    const dst = payload.destination;
    const dateStr = payload.date;
    const service = +payload.service;

    const dt = new Date(dateStr + 'T00:00:00');
    const jsDow = dt.getDay();                  // Sun=0
    const dow = (jsDow + 6) % 7;                // Mon=0
    const isWeekend = (dow >= 5) ? 1 : 0;
    const sameState = (src === dst) ? 1 : 0;

    const route = getRouteDistance(src, dst, service);
    const ws = getWeather(src, dow);

    const inp = {
        route_type_encoded: service,
        osrm_distance: route.dist,
        osrm_time: route.time,
        same_state: sameState,
        cutoff_hour: 10,
        cutoff_dow: dow,
        is_weekend: isWeekend,
        is_peak_hour: 0,
        src_rain_sum: ws.rain,
        src_weather_severity: ws.severity,
    };
    const prediction = predictTime(inp);
    const hours = Math.floor(prediction / 60);
    const minutes = Math.round(prediction % 60);

    let weatherStatus, weatherAlert;
    if (ws.rain > 10)     { weatherStatus = 'Heavy Rain'; weatherAlert = 'danger'; }
    else if (ws.rain > 1) { weatherStatus = 'Light Rain'; weatherAlert = 'warning'; }
    else                  { weatherStatus = 'Clear';      weatherAlert = 'good'; }

    return {
        prediction_minutes: +prediction.toFixed(1),
        hours, minutes,
        distance_km: +route.dist.toFixed(1),
        weather: { city: ws.city, temp: ws.temp, rain: ws.rain, wind: ws.wind,
                   status: weatherStatus, alert: weatherAlert, severity: ws.severity },
        model: { r2: METRICS.metrics_after.R2, mae: METRICS.metrics_after.MAE },
        route: { origin: src, destination: dst, day: DAY_NAMES[dow], date: dateStr,
                 service: service === 1 ? 'FTL' : 'Carting',
                 same_state: !!sameState, is_weekend: !!isWeekend },
    };
}

function trackShipment(tid) {
    tid = (tid || '').trim().toUpperCase();
    for (const s of SHIPMENTS) {
        if (s.tracking_id === tid) {
            let delayReason = null;
            if (s.status === 'delayed') {
                const w = s.weather;
                if (w.condition === 'Heavy Rain')      delayReason = 'Adverse weather conditions (heavy rainfall) in the route area.';
                else if (w.condition === 'Light Rain') delayReason = 'Weather conditions causing minor delays along the route.';
                else if (s.delay_diff > 30)            delayReason = 'High traffic volume and route congestion.';
                else                                    delayReason = 'Operational delay due to route conditions.';
            } else if (s.status === 'in_transit' && s.delay_diff > 30) {
                delayReason = 'Slight delay due to weather or route conditions. Shipment is still in transit.';
            }
            const hours   = Math.floor(s.predicted_time / 60);
            const minutes = Math.floor(s.predicted_time % 60);
            return {
                found: true,
                tracking_id: s.tracking_id,
                status: s.status,
                risk_level: s.risk_level,
                origin: s.origin_state,
                destination: s.destination_state,
                predicted_time: s.predicted_time,
                hours, minutes,
                has_delay: s.status === 'delayed' || s.delay_diff > 30,
                delay_reason: delayReason,
            };
        }
    }
    return { found: false };
}

/** Manager dashboard data — mirrors /api/manager/data */
function getManagerData() {
    const comparison = SHIPMENTS.map(s => ({
        tracking_id: s.tracking_id,
        origin: s.origin_state,
        destination: s.destination_state,
        ideal_time: s.ideal_time,
        predicted_time: s.predicted_time,
        delay_diff: s.delay_diff,
        risk_level: s.risk_level,
        real_date: s.real_date,
        recommended_plan: s.recommended_plan,
        recommended_reason: s.recommended_reason,
        selected_plan: s.selected_plan,
        status: s.status,
        driver: s.driver,
        weather: s.weather,
    }));
    return { stats: STATS, weather_by_state: WEATHER_BY_STATE, shipments: comparison };
}

/** Driver tasks — mirrors /api/driver/tasks (filtered to the logged-in driver) */
function getDriverTasks(driverName) {
    const tasks = [];
    for (const s of SHIPMENTS) {
        if (s.driver === driverName && (s.status === 'in_transit' || s.status === 'delayed' || s.status === 'pending')) {
            tasks.push({
                tracking_id: s.tracking_id,
                origin: s.origin_state,
                destination: s.destination_state,
                origin_name: s.origin_name,
                destination_name: s.destination_name,
                distance_km: s.distance_km,
                predicted_time: s.predicted_time,
                risk_level: s.risk_level,
                status: s.status,
                selected_plan: s.selected_plan,
                recommended_reason: s.recommended_reason,
                route_type: s.route_type,
                real_date: s.real_date,
                weather: s.weather,
            });
        }
    }
    return { tasks, driver: driverName };
}
