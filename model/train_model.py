"""
Model Training & Hyperparameter Tuning Script
==============================================
Trains a Random Forest model for delivery time prediction.
Performs hyperparameter tuning using RandomizedSearchCV.
Saves: trained model, metrics (before/after), feature importances, sample predictions.
"""

import os, sys, json, warnings
import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split, RandomizedSearchCV
from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error

warnings.filterwarnings('ignore')

# ── Paths ──
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE_DIR, 'archive', 'baseline_with_weather.csv')
SAVE_DIR = os.path.join(BASE_DIR, 'model', 'saved')
os.makedirs(SAVE_DIR, exist_ok=True)


# ── Feature Engineering (same as existing app) ──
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


# ── Base feature list ──
BASE_FEATURES = [
    'route_type_encoded', 'osrm_distance', 'osrm_time',
    'source_state_enc', 'destination_state_enc', 'same_state',
    'cutoff_hour', 'cutoff_dow', 'is_weekend', 'is_peak_hour',
    'src_temperature_2m_max', 'src_temperature_2m_min',
    'src_precipitation_sum', 'src_rain_sum',
    'src_wind_speed_10m_max', 'src_wind_gusts_10m_max',
    'src_temp_range', 'src_is_rainy', 'src_is_heavy_rain', 'src_weather_severity',
    'dst_temperature_2m_max', 'dst_temperature_2m_min',
    'dst_precipitation_sum', 'dst_rain_sum',
    'dst_wind_speed_10m_max', 'dst_wind_gusts_10m_max',
    'dst_temp_range', 'dst_is_rainy', 'dst_is_heavy_rain', 'dst_weather_severity',
]


SELECTED_STATES = [
    'Maharashtra', 'Karnataka', 'Tamil Nadu', 'Delhi', 'Gujarat',
    'Rajasthan', 'Uttar Pradesh', 'West Bengal', 'Telangana', 'Madhya Pradesh',
]


def load_and_prepare():
    print("Loading data...")
    df_raw = pd.read_csv(DATA_PATH).dropna(subset=['actual_time'])
    print(f"  Full dataset: {df_raw.shape[0]:,} rows")

    # Filter to 10 selected states only
    df = df_raw[
        (df_raw['source_state'].isin(SELECTED_STATES)) &
        (df_raw['destination_state'].isin(SELECTED_STATES))
    ].copy().reset_index(drop=True)
    print(f"  Filtered (10 states): {df.shape[0]:,} rows x {df.shape[1]} columns")
    print(f"  States: {sorted(df['source_state'].unique().tolist())}")

    available = [c for c in BASE_FEATURES if c in df.columns]
    X_raw = df[available].fillna(df[available].median())
    X = engineer_features(X_raw)
    y = df['actual_time']

    feature_names = list(X.columns)
    print(f"  Features: {len(feature_names)} (base + engineered)")
    return df, X, y, feature_names


def evaluate_model(model, X_test, y_test):
    pred = model.predict(X_test)
    return {
        'MAE': round(mean_absolute_error(y_test, pred), 2),
        'RMSE': round(np.sqrt(mean_squared_error(y_test, pred)), 2),
        'R2': round(r2_score(y_test, pred), 4),
    }


def train_baseline(X_train, y_train, X_test, y_test):
    print("\n" + "=" * 55)
    print("  STEP 1: BASELINE MODEL (default Random Forest)")
    print("=" * 55)

    model = RandomForestRegressor(
        n_estimators=100,
        random_state=35,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    metrics = evaluate_model(model, X_test, y_test)
    print(f"  MAE:  {metrics['MAE']}")
    print(f"  RMSE: {metrics['RMSE']}")
    print(f"  R2:   {metrics['R2']}")
    return model, metrics


def tune_model(X_train, y_train, X_test, y_test):
    print("\n" + "=" * 55)
    print("  STEP 2: HYPERPARAMETER TUNING (RandomizedSearchCV)")
    print("=" * 55)

    param_distributions = {
        'n_estimators': [100, 150, 200, 250],
        'max_depth': [10, 15, 20, 25, None],
        'min_samples_split': [2, 5, 8, 10],
        'min_samples_leaf': [1, 2, 4, 6],
        'max_features': ['sqrt', 'log2', 0.5, 0.7],
    }

    print("  Searching over parameter space...")
    print(f"  Parameters: {list(param_distributions.keys())}")

    search = RandomizedSearchCV(
        RandomForestRegressor(random_state=35, n_jobs=-1),
        param_distributions=param_distributions,
        n_iter=20,
        cv=3,
        scoring='neg_mean_absolute_error',
        random_state=35,
        verbose=1,
        n_jobs=1,
    )
    search.fit(X_train, y_train)

    best_params = search.best_params_
    print(f"\n  Best parameters found:")
    for k, v in best_params.items():
        print(f"    {k}: {v}")

    best_model = search.best_estimator_
    metrics = evaluate_model(best_model, X_test, y_test)
    print(f"\n  Tuned Model Performance:")
    print(f"  MAE:  {metrics['MAE']}")
    print(f"  RMSE: {metrics['RMSE']}")
    print(f"  R2:   {metrics['R2']}")
    return best_model, metrics, best_params


def save_artifacts(model, feature_names, metrics_before, metrics_after,
                   best_params, X_test, y_test, df):
    print("\n" + "=" * 55)
    print("  STEP 3: SAVING ARTIFACTS")
    print("=" * 55)

    # 1. Save model
    model_path = os.path.join(SAVE_DIR, 'model.pkl')
    joblib.dump(model, model_path)
    print(f"  Model saved: {model_path}")

    # 2. Feature importances
    importances = model.feature_importances_
    feat_imp = sorted(
        zip(feature_names, importances.tolist()),
        key=lambda x: x[1], reverse=True
    )

    # 3. Sample predictions (200 random test samples)
    np.random.seed(35)
    idx = np.random.choice(len(X_test), size=min(200, len(X_test)), replace=False)
    X_sample = X_test.iloc[idx]
    y_sample = y_test.iloc[idx]
    pred_sample = model.predict(X_sample)

    predictions = []
    for actual, predicted in zip(y_sample.values, pred_sample):
        predictions.append({
            'actual': round(float(actual), 1),
            'predicted': round(float(predicted), 1),
            'error': round(float(predicted - actual), 1),
        })

    # 4. Delivery time distribution (sample from full dataset)
    time_dist = df['actual_time'].dropna().sample(n=min(5000, len(df)), random_state=35).tolist()

    # 5. Full test set errors for error distribution
    full_pred = model.predict(X_test)
    errors = (full_pred - y_test.values).tolist()
    error_sample = [round(e, 1) for e in np.random.choice(errors, size=min(2000, len(errors)), replace=False)]

    # 6. Route lookup data
    routes = df.groupby(['source_state', 'destination_state', 'route_type_encoded']).agg(
        dist=('osrm_distance', 'median'), time=('osrm_time', 'median')
    ).reset_index()
    routes_list = routes.to_dict('records')

    # 7. State encoding maps
    se_map = df.groupby('source_state')['source_state_enc'].first().to_dict()
    de_map = df.groupby('destination_state')['destination_state_enc'].first().to_dict()

    # 8. Weather lookup
    wx_data = df.groupby(['source_weather_city', 'cutoff_dow']).agg({
        'src_temperature_2m_max': 'mean', 'src_temperature_2m_min': 'mean',
        'src_precipitation_sum': 'mean', 'src_rain_sum': 'mean',
        'src_wind_speed_10m_max': 'mean', 'src_wind_gusts_10m_max': 'mean',
        'src_temp_range': 'mean', 'src_is_rainy': 'mean',
        'src_is_heavy_rain': 'mean', 'src_weather_severity': 'mean',
    }).reset_index()
    wx_list = wx_data.to_dict('records')

    # 9. States list
    states = sorted(df['source_state'].dropna().unique().tolist())

    # Save all metrics
    best_params_serializable = {}
    for k, v in best_params.items():
        if isinstance(v, (np.integer,)):
            best_params_serializable[k] = int(v)
        elif isinstance(v, (np.floating,)):
            best_params_serializable[k] = float(v)
        else:
            best_params_serializable[k] = v

    all_data = {
        'metrics_before': metrics_before,
        'metrics_after': metrics_after,
        'best_params': best_params_serializable,
        'feature_importances': feat_imp,
        'predictions': predictions,
        'time_distribution': [round(t, 1) for t in time_dist],
        'error_distribution': error_sample,
        'feature_names': feature_names,
        'routes': routes_list,
        'state_enc': {k: int(v) for k, v in se_map.items()},
        'dest_enc': {k: int(v) for k, v in de_map.items()},
        'weather_lookup': wx_list,
        'states': states,
        'dataset_size': len(df),
    }

    metrics_path = os.path.join(SAVE_DIR, 'metrics.json')
    with open(metrics_path, 'w') as f:
        json.dump(all_data, f, indent=2)
    print(f"  Metrics saved: {metrics_path}")
    print(f"  Feature importances: {len(feat_imp)} features")
    print(f"  Sample predictions: {len(predictions)}")
    print(f"  States: {len(states)}")


def main():
    print("=" * 55)
    print("  DELHIVERY DELIVERY TIME PREDICTOR")
    print("  Model Training & Hyperparameter Tuning")
    print("=" * 55)

    df, X, y, feature_names = load_and_prepare()

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=35
    )
    print(f"  Train: {len(X_train):,} | Test: {len(X_test):,}")

    # Step 1: Baseline
    baseline_model, metrics_before = train_baseline(X_train, y_train, X_test, y_test)

    # Step 2: Tuned
    tuned_model, metrics_after, best_params = tune_model(X_train, y_train, X_test, y_test)

    # Step 3: Comparison
    print("\n" + "=" * 55)
    print("  COMPARISON: BEFORE vs AFTER TUNING")
    print("=" * 55)
    print(f"  {'Metric':<8} {'Before':>10} {'After':>10} {'Change':>10}")
    print(f"  {'-'*38}")
    for m in ['MAE', 'RMSE', 'R2']:
        b, a = metrics_before[m], metrics_after[m]
        diff = a - b
        sign = '+' if diff > 0 else ''
        print(f"  {m:<8} {b:>10} {a:>10} {sign}{diff:>9.4f}")

    # Step 4: Save
    save_artifacts(tuned_model, feature_names, metrics_before, metrics_after,
                   best_params, X_test, y_test, df)

    print("\n" + "=" * 55)
    print("  TRAINING COMPLETE!")
    print("=" * 55)


if __name__ == '__main__':
    main()
