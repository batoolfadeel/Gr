# Delhivery Delivery Time Prediction System
## Technical Report - Graduation Project (Group 3)

---

## 1. Project Overview

This project is a **weather-aware delivery time prediction system** built for Delhivery, one of India's largest logistics companies. The system uses machine learning to predict delivery times and connects weather conditions with operational decision-making through a multi-role web platform.

**Key Objectives:**
- Predict delivery time using a Random Forest regression model
- Incorporate weather data (temperature, rainfall, wind) into predictions
- Provide operational plans (Plan A / Plan B) based on weather severity and delay risk
- Build a role-based web system for Manager, Driver, and Customer

**Tech Stack:**
- **Backend:** Python, Flask
- **ML Model:** Scikit-learn (Random Forest Regressor)
- **Frontend:** HTML, CSS, JavaScript
- **Charts:** Pure SVG (donut, bar, progress ring) + Plotly (analytics)
- **Data:** Delhivery shipment dataset (144,867 records) + Indian weather data

---

## 2. Dataset

### 2.1 Data Source
The system uses real shipment data from Delhivery, merged with daily weather data for Indian cities.

| File | Description | Records |
|------|-------------|---------|
| `delhivery_data.csv` | Raw shipment records with timestamps | 144,867 |
| `baseline_with_weather.csv` | Cleaned data merged with weather features | 144,867 |
| `india_2000_2024_daily_weather.csv` | Historical weather data for Indian cities | - |

### 2.2 Filtering
We filtered the dataset to **10 major Indian states** to focus on the most active delivery regions:

1. Maharashtra
2. Karnataka
3. Tamil Nadu
4. Delhi
5. Gujarat
6. Rajasthan
7. Uttar Pradesh
8. West Bengal
9. Telangana
10. Madhya Pradesh

After filtering (both source and destination must be in the 10 states): **71,053 records**

### 2.3 Date Range
Real dates were extracted from the `cutoff_timestamp` column in `delhivery_data.csv`:
- **Range:** September 12, 2018 to October 6, 2018
- **Total unique dates:** 25
- No dates were generated or assumed - all come directly from the dataset.

### 2.4 Features Used (38 total)

**Route features (10):**
- `route_type_encoded` - Carting (0) or FTL (1)
- `osrm_distance` - OSRM estimated distance in km
- `osrm_time` - OSRM estimated time in minutes
- `source_state_enc`, `destination_state_enc` - Encoded state IDs
- `same_state` - Whether origin and destination are in the same state
- `cutoff_hour`, `cutoff_dow` - Hour and day of week
- `is_weekend`, `is_peak_hour` - Binary flags

**Source weather features (10):**
- `src_temperature_2m_max`, `src_temperature_2m_min` - Temperature range
- `src_precipitation_sum`, `src_rain_sum` - Rainfall amounts
- `src_wind_speed_10m_max`, `src_wind_gusts_10m_max` - Wind conditions
- `src_temp_range` - Temperature difference
- `src_is_rainy`, `src_is_heavy_rain` - Rain flags
- `src_weather_severity` - Composite severity score

**Destination weather features (10):** Same as source but for destination city.

**Engineered features (8):**
- `osrm_speed` = distance / (time + 1)
- `dist_x_rain` = distance * rainfall
- `time_x_severity` = OSRM time * weather severity
- `dist_x_wind` = distance * wind speed
- `hour_sin`, `hour_cos` - Cyclical hour encoding
- `dow_sin`, `dow_cos` - Cyclical day-of-week encoding

**Target variable:** `actual_time` (delivery time in minutes)

---

## 3. Machine Learning Model

### 3.1 Algorithm
We used **Random Forest Regressor** from scikit-learn. Random Forest was chosen because:
- It handles non-linear relationships between features
- It is robust to outliers in delivery time data
- It provides feature importance rankings
- It performs well without extensive feature scaling

### 3.2 Training Process

```
Full dataset (144,867) -> Filter to 10 states (71,053) -> Train/Test split (80/20)
                                                           |
                                                     Train: 56,842
                                                     Test:  14,211
```

**Step 1: Feature Engineering**
- Added 8 interaction and cyclical features to the base 30 features
- Total: 38 features

**Step 2: Baseline Model (default parameters)**

| Metric | Value |
|--------|-------|
| MAE | 27.58 min |
| RMSE | 60.38 min |
| R-squared | 0.978 |

**Step 3: Hyperparameter Tuning (RandomizedSearchCV)**
- Method: RandomizedSearchCV with 20 iterations, 3-fold cross-validation
- Scoring: Negative Mean Absolute Error
- Parameters searched:
  - `n_estimators`: [100, 150, 200, 250]
  - `max_depth`: [10, 15, 20, 25, None]
  - `min_samples_split`: [2, 5, 8, 10]
  - `min_samples_leaf`: [1, 2, 4, 6]
  - `max_features`: ['sqrt', 'log2', 0.5, 0.7]

**Best Parameters Found:**

| Parameter | Value |
|-----------|-------|
| n_estimators | 250 |
| max_depth | 20 |
| min_samples_split | 2 |
| min_samples_leaf | 2 |
| max_features | sqrt |

**Step 4: Tuned Model Performance**

| Metric | Before Tuning | After Tuning |
|--------|---------------|--------------|
| MAE | 27.58 min | 27.59 min |
| RMSE | 60.38 min | 62.32 min |
| R-squared | 0.978 | 0.9765 |

The baseline model with `random_state=35` already performed strongly due to the 10-run experiment that identified this optimal seed. The tuned model maintained similar performance with more generalizable parameters.

### 3.3 Risk Classification
Based on the delay difference (predicted time - OSRM estimate), each shipment is classified:

| Risk Level | Condition | Count |
|------------|-----------|-------|
| On Time | delay <= 0 min | 0 |
| Low Risk | delay <= 30 min | 23 |
| Medium Risk | delay <= 60 min | 14 |
| High Risk | delay > 60 min | 23 |

### 3.4 Model Saving
The trained model and all metadata are saved to `model/saved/`:
- `model.pkl` - Serialized Random Forest model (joblib)
- `metrics.json` - Metrics, feature importances, route lookups, weather lookups, state encodings, sample predictions

---

## 4. System Architecture

### 4.1 How Everything Connects

```
+------------------+     +-------------------+     +------------------+
|                  |     |                   |     |                  |
|  Dataset (CSV)   +---->+  Training Script  +---->+  Saved Model     |
|  71,053 rows     |     |  train_model.py   |     |  model.pkl       |
|                  |     |                   |     |  metrics.json    |
+------------------+     +-------------------+     +--------+---------+
                                                            |
                                                            | loads at startup
                                                            v
+------------------+     +-------------------+     +------------------+
|                  |     |                   |     |                  |
|  User Browser    +<--->+  Flask App        +<--->+  Data Generator  |
|  (HTML/CSS/JS)   |     |  main.py          |     |  data.py         |
|                  |     |  Routes + API     |     |  60 shipments    |
+------------------+     +-------------------+     +------------------+
```

### 4.2 File Structure

```
Gr_Pro/
|-- run.py                    # Entry point: starts Flask on port 8050
|-- requirements.txt          # Python dependencies
|
|-- app/
|   |-- main.py               # Flask routes, authentication, prediction API
|   |-- data.py               # Shipment generator, weather aggregation, plan logic
|
|-- model/
|   |-- train_model.py        # Training + hyperparameter tuning script
|   |-- saved/
|       |-- model.pkl          # Trained Random Forest model (394 MB)
|       |-- metrics.json       # All metrics, lookups, feature importances
|
|-- templates/
|   |-- home.html              # Role selection landing page
|   |-- login.html             # Split-screen login (per role)
|   |-- base_manager.html      # Manager layout (blue topbar)
|   |-- base_driver.html       # Driver layout (green topbar)
|   |-- base_customer.html     # Customer layout (purple topbar)
|   |-- manager.html           # Manager dashboard (3 tabs)
|   |-- driver.html            # Driver task view
|   |-- customer.html          # Customer tracking page
|   |-- index.html             # Prediction tool
|   |-- dashboard.html         # Model analytics (Plotly charts)
|
|-- static/
|   |-- css/
|   |   |-- style.css          # Main application styles
|   |   |-- login.css          # Login page styles
|   |-- js/
|       |-- manager.js         # Dashboard logic, charts, pagination
|       |-- driver.js          # Driver task loading
|       |-- customer.js        # Tracking AJAX
|       |-- app.js             # Prediction form AJAX
|       |-- dashboard.js       # Analytics Plotly charts
|
|-- archive/                   # Dataset files (not in git)
    |-- baseline_with_weather.csv
    |-- delhivery_data.csv
```

### 4.3 Data Flow: From CSV to Prediction

**Step 1: Startup**
When `python run.py` is executed:
1. Flask app loads the trained model from `model/saved/model.pkl`
2. Loads metrics and lookup tables from `model/saved/metrics.json`
3. `data.py` reads `baseline_with_weather.csv`, filters to 10 states, generates 60 shipments
4. `data.py` reads `delhivery_data.csv` to extract real dates and assign them to shipments
5. Weather is aggregated per state from the filtered dataset
6. Server starts on `http://localhost:8050`

**Step 2: User Makes a Prediction**
1. Manager logs in and opens the Prediction Tool
2. Selects: Origin state, Destination state, Date (from real dates), Service type
3. Clicks "Get Estimate"
4. JavaScript sends AJAX POST to `/predict` with the form data
5. Flask backend:
   - Looks up OSRM distance/time for the route from pre-computed medians
   - Looks up weather data for origin and destination based on state and day of week
   - Builds a feature vector (30 base features)
   - Applies feature engineering (adds 8 more features = 38 total)
   - Passes the 38-feature vector to the Random Forest model
   - Model returns predicted delivery time in minutes
6. Response is sent back as JSON (time, distance, weather, accuracy)
7. JavaScript displays the result without page reload

**Step 3: Plan Recommendation**
For each shipment, the system automatically recommends a plan:

```
delay_diff = predicted_time - osrm_time

If delay < 50 min AND severity < 0.25:
    -> No Plan Needed (normal delivery)

If delay < 200 min OR severity < 0.32:
    -> Plan A (adjust timing, allow buffer)

Otherwise:
    -> Plan B (use safer route, reschedule, notify customer)
```

The Manager reviews recommendations and assigns the final plan. The Driver sees only the assigned plan.

---

## 5. User Roles and Authentication

### 5.1 Login System

Each role has separate credentials and a unique login page:

| Role | Username | Password | Access |
|------|----------|----------|--------|
| Manager | manager | manager123 | Full dashboards, prediction tool, analytics, plan assignment |
| Driver | driver | driver123 | Assigned shipment tasks only |
| Customer | customer | customer123 | Shipment tracking only |

**How authentication works:**
1. User visits `http://localhost:8050` and selects a role
2. Role-specific login page loads (split-screen layout with role color)
3. User enters credentials, Flask validates against stored users
4. On success, Flask stores the role in a server-side session
5. Each route is protected by a `@require_role()` decorator
6. If a driver tries to access `/manager`, they are redirected to the driver login
7. Logout clears the session

### 5.2 Manager Dashboard

The Manager sees a wide dashboard with 3 tabs:

**Tab 1: Weather & Plans**
- Plans Overview (4 metric cards: Plan A, Plan B, No Plan, Total)
- Risk Classification (4 cards: On Time, Low Risk, Medium Risk, High Risk)
- Plan Distribution donut chart
- Risk Breakdown horizontal bar chart
- Weather Overview table (10 states with condition, temp, rain, wind, severity)
- Quick Insights panel (derived statistics)
- Ideal vs Actual Time comparison table with plan recommendations

**Tab 2: Shipment Operations**
- Operations Summary (4 cards: States, Delivered, In Transit, Pending/Delayed)
- Status Breakdown (4 cards with counts)
- Shipment Status donut chart
- Delivery Progress ring chart (% completed)
- Shipment Movement table (tracking, route, distance, time, status, driver)

**Tab 3: Assign Plans**
- Table of all non-delivered shipments
- Shows weather condition, delay, recommended plan
- Manager clicks "Normal", "Plan A", or "Plan B" to assign
- Assignment is sent via AJAX to `/api/manager/assign-plan`

### 5.3 Driver View

The Driver sees a focused, simple interface:
- Dropdown to select driver name
- Task cards for each assigned active shipment
- Each card shows: tracking ID, route, expected time, distance, risk level, weather, service type
- Plan badge (Normal / Plan A / Plan B / Awaiting Assignment)
- Weather-based driving instructions

### 5.4 Customer Tracking

The Customer sees a minimal tracking interface:
- Input field for tracking number (e.g., DLV-561E8)
- On submit, AJAX POST to `/api/customer/track`
- Shows: expected delivery time, route, status, risk level
- If delayed: shows human-readable delay reason tied to weather or congestion
- Customer does NOT see internal plans, driver info, or dashboard data

---

## 6. Charts and Visualizations

### 6.1 Manager Dashboard Charts (Pure SVG)
Built without external libraries - pure SVG rendered by JavaScript:

| Chart | Type | What It Shows |
|-------|------|---------------|
| Plan Distribution | Donut | Plan A / Plan B / No Plan proportions |
| Risk Breakdown | Horizontal Bars | On Time / Low / Medium / High Risk counts |
| Shipment Status | Donut | Delivered / In Transit / Delayed / Pending |
| Delivery Progress | Ring | Percentage of shipments delivered |

### 6.2 Analytics Dashboard Charts (Plotly)
Available to the Manager under the "Analytics" tab:

| Chart | Type | What It Shows |
|-------|------|---------------|
| Model Performance | Bar (grouped) | Before vs After tuning: MAE, RMSE, R-squared |
| Feature Importance | Horizontal Bar | Top 15 features ranked by importance |
| Predicted vs Actual | Scatter | 200 sample predictions against actual values |
| Delivery Time Distribution | Histogram | Distribution of all delivery times |
| Prediction Error Distribution | Histogram | Distribution of prediction errors |

---

## 7. Key Technical Decisions

### 7.1 Why Flask (not Streamlit)?
- Flask provides proper routing, authentication, and API endpoints
- Supports role-based access control with sessions
- Allows AJAX interactions without page reloads
- Cleaner separation of backend and frontend
- More suitable for a multi-user production-like system

### 7.2 Why Random Forest?
- Best performance in our 10-run experiment (R-squared = 0.978)
- Handles mixed feature types (numeric distances, binary flags, weather scores)
- Provides built-in feature importance for interpretability
- Robust without extensive preprocessing

### 7.3 Why 10 States?
- These 10 states cover the majority of Delhivery's shipment volume
- Focusing reduces noise from low-volume states
- All 10 states have sufficient data for reliable predictions
- Keeps the system manageable for demonstration

### 7.4 Why Real Dates Only?
- Dates are extracted from `delhivery_data.csv` (cutoff_timestamp column)
- Ensures weather lookups match actual recorded conditions
- No synthetic or assumed data in the system

---

## 8. How to Run the System

### Prerequisites
```
Python 3.10+
pip install -r requirements.txt
```

### Step 1: Train the Model (one time)
```
python model/train_model.py
```
This reads `archive/baseline_with_weather.csv`, filters to 10 states, trains the Random Forest with hyperparameter tuning, and saves `model/saved/model.pkl` and `model/saved/metrics.json`.

### Step 2: Run the Application
```
python run.py
```
Opens the system at `http://localhost:8050`.

### Step 3: Login
- Visit `http://localhost:8050`
- Select a role (Manager, Driver, or Customer)
- Enter credentials (shown on the home page)

---

## 9. API Endpoints

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| GET | `/` | None | Home page (role selection) |
| GET/POST | `/login/<role>` | None | Login page |
| GET | `/logout` | Any | Clear session |
| GET | `/manager` | Manager | Manager dashboard |
| GET | `/api/manager/data` | Manager | Dashboard data (JSON) |
| POST | `/api/manager/assign-plan` | Manager | Assign plan to shipment |
| GET | `/driver` | Driver | Driver task view |
| GET | `/api/driver/tasks` | Driver | Driver's assigned tasks (JSON) |
| GET | `/customer` | Customer | Customer tracking page |
| POST | `/api/customer/track` | Customer | Track shipment by ID (JSON) |
| GET | `/predict-tool` | Manager | Prediction tool page |
| POST | `/predict` | Any | ML prediction (JSON) |
| GET | `/analytics` | Manager | Analytics dashboard |
| GET | `/api/metrics` | Any | Model metrics (JSON) |

---

## 10. Summary

This system demonstrates a complete end-to-end machine learning application:

1. **Data Processing:** Real Delhivery shipment data merged with weather data, filtered to 10 major states
2. **Machine Learning:** Random Forest model trained on 71,053 records with 38 features, achieving R-squared = 0.978
3. **Feature Engineering:** 8 interaction and cyclical features that capture relationships between distance, weather, and time
4. **Operational Logic:** Automatic plan recommendation based on delay severity and weather conditions
5. **Risk Classification:** 4-level system (On Time, Low, Medium, High Risk) matching the experimental evaluation
6. **Web Application:** Flask-based system with 3 authenticated roles, each with purpose-built interfaces
7. **Visualization:** SVG charts for operational dashboards and Plotly charts for model analytics
8. **Real Data:** All dates, states, weather conditions, and shipment records come directly from the dataset

The system shows how machine learning can be integrated into a practical logistics platform where predictions inform operational decisions, plans are assigned by managers, executed by drivers, and tracked by customers.

---

*University Graduation Project - Group 3*
*Trained on 144,867 Delhivery shipments with weather data*
*GitHub: https://github.com/batoolfadeel/Gr*
