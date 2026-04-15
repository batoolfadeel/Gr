"""
Flask Application - Delhivery Delivery Prediction System
========================================================
Roles: Manager, Driver, Customer (each with separate login)
Dashboards: Weather+Plan Performance, Shipment Operations
Plus: Prediction tool, Analytics dashboard
"""

import os, json, datetime, functools
import numpy as np
import pandas as pd
import joblib
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from app.data import (generate_shipments, generate_weather_by_state, compute_dashboard_stats,
                      extract_real_dates, SELECTED_STATES)

# ── Paths ──
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, 'model', 'saved', 'model.pkl')
METRICS_PATH = os.path.join(BASE_DIR, 'model', 'saved', 'metrics.json')

# ── Flask App ──
app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, 'templates'),
    static_folder=os.path.join(BASE_DIR, 'static'),
)
app.secret_key = 'delhivery-grad-project-group3-2024'

# ── Load Model & Metrics ──
model = joblib.load(MODEL_PATH)
with open(METRICS_PATH, 'r') as f:
    DATA = json.load(f)

# Use only the 10 selected states (filtered from real data)
STATES = sorted(SELECTED_STATES)
STATE_ENC = DATA['state_enc']
DEST_ENC = DATA['dest_enc']
ROUTES = DATA['routes']
WEATHER = DATA['weather_lookup']
FEATURE_NAMES = DATA['feature_names']

# Real dates extracted from delhivery_data.csv cutoff_timestamp column
REAL_DATES = extract_real_dates()  # ['2018-09-12', ..., '2018-10-06']

# ── Generate operational data from real filtered dataset ──
SHIPMENTS = generate_shipments()
WEATHER_BY_STATE = generate_weather_by_state()

# ── User credentials ──
USERS = {
    'manager':  {'password': 'manager123',  'role': 'manager',  'name': 'Operations Manager'},
    'driver':   {'password': 'driver123',   'role': 'driver',   'name': 'Ahmed Al-Farsi'},
    'customer': {'password': 'customer123', 'role': 'customer', 'name': 'Customer'},
}

CITY_MAP = {
    'Haryana': 'Delhi', 'Maharashtra': 'Mumbai', 'Karnataka': 'Bangalore',
    'Tamil Nadu': 'Chennai', 'Gujarat': 'Ahmedabad', 'Uttar Pradesh': 'Lucknow',
    'Telangana': 'Hyderabad', 'West Bengal': 'Kolkata', 'Andhra Pradesh': 'Hyderabad',
    'Rajasthan': 'Jaipur', 'Delhi': 'Delhi', 'Punjab': 'Delhi', 'Bihar': 'Kolkata',
    'Madhya Pradesh': 'Jaipur', 'Assam': 'Kolkata', 'Jharkhand': 'Kolkata',
    'Kerala': 'Chennai', 'Orissa': 'Kolkata', 'Uttarakhand': 'Delhi',
    'Himachal Pradesh': 'Delhi', 'Goa': 'Mumbai', 'Chandigarh': 'Delhi',
    'Arunachal Pradesh': 'Kolkata', 'Chhattisgarh': 'Kolkata',
    'Jammu & Kashmir': 'Delhi', 'Meghalaya': 'Kolkata', 'Pondicherry': 'Chennai',
    'Nagaland': 'Kolkata', 'Dadra and Nagar Haveli': 'Mumbai',
    'Mizoram': 'Kolkata', 'Tripura': 'Kolkata',
}

DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


# ── Auth helpers ──

def require_role(role):
    """Decorator to protect routes by role."""
    def decorator(f):
        @functools.wraps(f)
        def wrapper(*args, **kwargs):
            if 'role' not in session or session['role'] != role:
                return redirect(url_for('login', role=role))
            return f(*args, **kwargs)
        return wrapper
    return decorator


# ── Feature engineering ──

def engineer_features(X):
    X = X.copy()
    X['osrm_speed'] = X['osrm_distance'] / (X['osrm_time'] + 1)
    X['dist_x_rain'] = X['osrm_distance'] * X['src_rain_sum']
    X['time_x_severity'] = X['osrm_time'] * X['src_weather_severity']
    X['dist_x_wind'] = X['osrm_distance'] * X['src_wind_speed_10m_max']
    X['hour_sin'] = np.sin(2 * np.pi * X['cutoff_hour'] / 24)
    X['hour_cos'] = np.cos(2 * np.pi * X['cutoff_hour'] / 24)
    X['dow_sin'] = np.sin(2 * np.pi * X['cutoff_dow'] / 7)
    X['dow_cos'] = np.cos(2 * np.pi * X['cutoff_dow'] / 7)
    return X


def get_weather(state, dow):
    city = CITY_MAP.get(state, 'Delhi')
    for w in WEATHER:
        if w['source_weather_city'] == city and w['cutoff_dow'] == dow:
            return {
                'city': city,
                'temp': round(w['src_temperature_2m_max'], 1),
                'temp_min': round(w['src_temperature_2m_min'], 1),
                'precip': round(w['src_precipitation_sum'], 1),
                'rain': round(w['src_rain_sum'], 1),
                'wind': round(w['src_wind_speed_10m_max'], 1),
                'gust': round(w['src_wind_gusts_10m_max'], 1),
                'temp_range': round(w['src_temp_range'], 1),
                'is_rainy': w['src_is_rainy'],
                'is_heavy_rain': w['src_is_heavy_rain'],
                'severity': round(w['src_weather_severity'], 2),
            }
    return {
        'city': city, 'temp': 32, 'temp_min': 24, 'precip': 0, 'rain': 0,
        'wind': 15, 'gust': 25, 'temp_range': 8, 'is_rainy': 0,
        'is_heavy_rain': 0, 'severity': 0.1,
    }


def get_route_distance(src, dst, route_type):
    for r in ROUTES:
        if (r['source_state'] == src and r['destination_state'] == dst
                and r['route_type_encoded'] == route_type):
            return r['dist'], r['time']
    dists = [r['dist'] for r in ROUTES if r['route_type_encoded'] == route_type]
    times = [r['time'] for r in ROUTES if r['route_type_encoded'] == route_type]
    if dists:
        return float(np.median(dists)), float(np.median(times))
    return 300.0, 350.0


# =============================================
#  AUTH: Login / Logout
# =============================================

@app.route('/')
def home():
    if 'role' in session:
        return redirect(url_for(session['role']))
    return render_template('home.html')


@app.route('/login/<role>', methods=['GET', 'POST'])
def login(role):
    if role not in ('manager', 'driver', 'customer'):
        return redirect(url_for('home'))

    error = None
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')
        if username in USERS and USERS[username]['password'] == password and USERS[username]['role'] == role:
            session['role'] = role
            session['username'] = username
            session['display_name'] = USERS[username]['name']
            return redirect(url_for(role))
        error = 'Invalid username or password'

    return render_template('login.html', role=role, error=error)


@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('home'))


# =============================================
#  MANAGER
# =============================================

@app.route('/manager')
@require_role('manager')
def manager():
    return render_template('manager.html', user=session)


@app.route('/api/manager/data')
@require_role('manager')
def api_manager_data():
    stats = compute_dashboard_stats(SHIPMENTS)
    comparison = []
    for s in SHIPMENTS:
        comparison.append({
            'tracking_id': s['tracking_id'],
            'origin': s['origin_state'],
            'destination': s['destination_state'],
            'ideal_time': s['ideal_time'],
            'predicted_time': s['predicted_time'],
            'delay_diff': s['delay_diff'],
            'risk_level': s['risk_level'],
            'real_date': s['real_date'],
            'recommended_plan': s['recommended_plan'],
            'recommended_reason': s['recommended_reason'],
            'selected_plan': s['selected_plan'],
            'status': s['status'],
            'driver': s['driver'],
            'weather': s['weather'],
        })
    return jsonify({
        'stats': stats,
        'weather_by_state': WEATHER_BY_STATE,
        'shipments': comparison,
    })


@app.route('/api/manager/assign-plan', methods=['POST'])
@require_role('manager')
def assign_plan():
    data = request.get_json()
    ship_id = data.get('tracking_id')
    plan = data.get('plan')
    for s in SHIPMENTS:
        if s['tracking_id'] == ship_id:
            s['selected_plan'] = plan
            return jsonify({'ok': True, 'tracking_id': ship_id, 'plan': plan})
    return jsonify({'ok': False, 'error': 'Shipment not found'}), 404


# =============================================
#  DRIVER
# =============================================

@app.route('/driver')
@require_role('driver')
def driver():
    return render_template('driver.html', user=session)


@app.route('/api/driver/tasks')
@require_role('driver')
def api_driver_tasks():
    driver_name = request.args.get('driver', session.get('display_name', 'Ahmed Al-Farsi'))
    tasks = []
    for s in SHIPMENTS:
        if s['driver'] == driver_name and s['status'] in ('in_transit', 'delayed', 'pending'):
            tasks.append({
                'tracking_id': s['tracking_id'],
                'origin': s['origin_state'],
                'destination': s['destination_state'],
                'origin_name': s['origin_name'],
                'destination_name': s['destination_name'],
                'distance_km': s['distance_km'],
                'predicted_time': s['predicted_time'],
                'risk_level': s['risk_level'],
                'status': s['status'],
                'selected_plan': s['selected_plan'],
                'recommended_reason': s['recommended_reason'],
                'route_type': s['route_type'],
                'real_date': s['real_date'],
                'weather': s['weather'],
            })
    drivers = sorted(set(s['driver'] for s in SHIPMENTS))
    return jsonify({'tasks': tasks, 'drivers': drivers, 'current_driver': driver_name})


# =============================================
#  CUSTOMER
# =============================================

@app.route('/customer')
@require_role('customer')
def customer():
    return render_template('customer.html', user=session)


@app.route('/api/customer/track', methods=['POST'])
@require_role('customer')
def customer_track():
    data = request.get_json()
    tid = data.get('tracking_id', '').strip().upper()
    for s in SHIPMENTS:
        if s['tracking_id'] == tid:
            delay_reason = None
            if s['status'] == 'delayed':
                w = s['weather']
                if w['condition'] == 'Heavy Rain':
                    delay_reason = 'Adverse weather conditions (heavy rainfall) in the route area.'
                elif w['condition'] == 'Light Rain':
                    delay_reason = 'Weather conditions causing minor delays along the route.'
                elif s['delay_diff'] > 30:
                    delay_reason = 'High traffic volume and route congestion.'
                else:
                    delay_reason = 'Operational delay due to route conditions.'
            elif s['status'] == 'in_transit' and s['delay_diff'] > 30:
                delay_reason = 'Slight delay due to weather or route conditions. Shipment is still in transit.'

            hours = int(s['predicted_time'] // 60)
            minutes = int(s['predicted_time'] % 60)

            return jsonify({
                'found': True,
                'tracking_id': s['tracking_id'],
                'status': s['status'],
                'risk_level': s['risk_level'],
                'origin': s['origin_state'],
                'destination': s['destination_state'],
                'predicted_time': s['predicted_time'],
                'hours': hours,
                'minutes': minutes,
                'has_delay': s['status'] == 'delayed' or s['delay_diff'] > 30,
                'delay_reason': delay_reason,
            })
    return jsonify({'found': False})


# =============================================
#  PREDICTION TOOL (manager access)
# =============================================

@app.route('/predict-tool')
@require_role('manager')
def predict_tool():
    return render_template('index.html', states=STATES, real_dates=REAL_DATES, user=session)


@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json()
    src = data['origin']
    dst = data['destination']
    date_str = data['date']
    service = int(data['service'])

    dt = datetime.datetime.strptime(date_str, '%Y-%m-%d')
    dow = dt.weekday()
    is_weekend = 1 if dow >= 5 else 0
    same_state = 1 if src == dst else 0

    osrm_dist, osrm_time = get_route_distance(src, dst, service)
    ws = get_weather(src, dow)
    wd = get_weather(dst, dow)

    inp = {
        'route_type_encoded': service, 'osrm_distance': osrm_dist, 'osrm_time': osrm_time,
        'source_state_enc': STATE_ENC.get(src, 0), 'destination_state_enc': DEST_ENC.get(dst, 0),
        'same_state': same_state, 'cutoff_hour': 10, 'cutoff_dow': dow,
        'is_weekend': is_weekend, 'is_peak_hour': 0,
        'src_temperature_2m_max': ws['temp'], 'src_temperature_2m_min': ws['temp_min'],
        'src_precipitation_sum': ws['precip'], 'src_rain_sum': ws['rain'],
        'src_wind_speed_10m_max': ws['wind'], 'src_wind_gusts_10m_max': ws['gust'],
        'src_temp_range': ws['temp_range'], 'src_is_rainy': ws['is_rainy'],
        'src_is_heavy_rain': ws['is_heavy_rain'], 'src_weather_severity': ws['severity'],
        'dst_temperature_2m_max': wd['temp'], 'dst_temperature_2m_min': wd['temp_min'],
        'dst_precipitation_sum': wd['precip'], 'dst_rain_sum': wd['rain'],
        'dst_wind_speed_10m_max': wd['wind'], 'dst_wind_gusts_10m_max': wd['gust'],
        'dst_temp_range': wd['temp_range'], 'dst_is_rainy': wd['is_rainy'],
        'dst_is_heavy_rain': wd['is_heavy_rain'], 'dst_weather_severity': wd['severity'],
    }

    idf = engineer_features(pd.DataFrame([inp]))
    idf = idf[[c for c in FEATURE_NAMES if c in idf.columns]]
    prediction = max(0, float(model.predict(idf)[0]))

    hours = int(prediction // 60)
    minutes = int(prediction % 60)

    if ws['rain'] > 10:
        weather_status, weather_alert = 'Heavy Rain', 'danger'
    elif ws['rain'] > 1:
        weather_status, weather_alert = 'Light Rain', 'warning'
    else:
        weather_status, weather_alert = 'Clear', 'good'

    return jsonify({
        'prediction_minutes': round(prediction, 1), 'hours': hours, 'minutes': minutes,
        'distance_km': round(osrm_dist, 1),
        'weather': {'city': ws['city'], 'temp': ws['temp'], 'rain': ws['rain'],
                    'wind': ws['wind'], 'status': weather_status, 'alert': weather_alert,
                    'severity': ws['severity']},
        'model': {'r2': DATA['metrics_after']['R2'], 'mae': DATA['metrics_after']['MAE']},
        'route': {'origin': src, 'destination': dst, 'day': DAY_NAMES[dow], 'date': date_str,
                  'service': 'FTL' if service == 1 else 'Carting',
                  'same_state': bool(same_state), 'is_weekend': bool(is_weekend)},
    })


# =============================================
#  ANALYTICS (manager access)
# =============================================

@app.route('/analytics')
@require_role('manager')
def analytics():
    return render_template('dashboard.html', user=session)


@app.route('/api/metrics')
def api_metrics():
    return jsonify({
        'metrics_before': DATA['metrics_before'], 'metrics_after': DATA['metrics_after'],
        'best_params': DATA['best_params'], 'feature_importances': DATA['feature_importances'][:15],
        'predictions': DATA['predictions'], 'time_distribution': DATA['time_distribution'],
        'error_distribution': DATA['error_distribution'], 'dataset_size': DATA['dataset_size'],
    })


if __name__ == '__main__':
    app.run(debug=True, port=8050)
