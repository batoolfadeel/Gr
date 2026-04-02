# ============================================
# MERGE BASELINE + WEATHER DATA (Sep 2018)
# Run this in Google Colab
# ============================================

from google.colab import files
import pandas as pd
import numpy as np
import datetime

# ---- Step 1: Upload baseline file ----
print("Upload baseline_features_data_1.xlsx:")
uploaded = files.upload()
baseline_file = list(uploaded.keys())[0]
df_baseline = pd.read_excel(baseline_file)
print(f"Baseline loaded: {df_baseline.shape}")
print(f"Columns: {df_baseline.columns.tolist()}")

# ---- Step 2: Map ALL 31 states to nearest weather city ----
state_to_weather_city = {
    'Haryana': 'Delhi',
    'Maharashtra': 'Mumbai',
    'Karnataka': 'Bangalore',
    'Tamil Nadu': 'Chennai',
    'Gujarat': 'Ahmedabad',
    'Uttar Pradesh': 'Lucknow',
    'Telangana': 'Hyderabad',
    'West Bengal': 'Kolkata',
    'Andhra Pradesh': 'Hyderabad',
    'Rajasthan': 'Jaipur',
    'Delhi': 'Delhi',
    'Punjab': 'Delhi',
    'Bihar': 'Kolkata',
    'Madhya Pradesh': 'Jaipur',
    'Assam': 'Kolkata',
    'Jharkhand': 'Kolkata',
    'Kerala': 'Chennai',
    'Orissa': 'Kolkata',
    'Uttarakhand': 'Delhi',
    'Himachal Pradesh': 'Delhi',
    'Goa': 'Mumbai',
    'Chandigarh': 'Delhi',
    'Arunachal Pradesh': 'Kolkata',
    'Chhattisgarh': 'Kolkata',
    'Jammu & Kashmir': 'Delhi',
    'Meghalaya': 'Kolkata',
    'Pondicherry': 'Chennai',
    'Nagaland': 'Kolkata',
    'Dadra and Nagar Haveli': 'Mumbai',
    'Mizoram': 'Kolkata',
    'Tripura': 'Kolkata',
}

state_col = 'source_state' if 'source_state' in df_baseline.columns else 'source_state_clean'
dest_state_col = 'destination_state' if 'destination_state' in df_baseline.columns else 'destination_state_clean'

df_baseline['source_weather_city'] = df_baseline[state_col].map(state_to_weather_city)
df_baseline['dest_weather_city'] = df_baseline[dest_state_col].map(state_to_weather_city)

mapped = df_baseline['source_weather_city'].notna().sum()
print(f"Source state mapping: {mapped}/{len(df_baseline)} ({mapped/len(df_baseline)*100:.1f}%)")

# ---- Step 3: Build weather lookup by (city, day_of_week) ----
# Baseline has cutoff_dow but no full date, so we average weather per dow
df_sep2018['dow'] = df_sep2018['date'].dt.dayofweek

numeric_cols = [c for c in df_sep2018.select_dtypes(include=[np.number]).columns if c != 'dow']
weather_by_city_dow = df_sep2018.groupby(['city', 'dow'])[numeric_cols].mean().reset_index()

print(f"Weather lookup table: {weather_by_city_dow.shape}")
print(f"Sample:\n{weather_by_city_dow.head()}")

# ---- Step 4: Prepare prefixed weather tables ----
weather_feat_cols = [c for c in weather_by_city_dow.columns if c not in ['city', 'dow']]

df_w_src = weather_by_city_dow.copy()
df_w_src = df_w_src.rename(columns={c: f'src_{c}' for c in weather_feat_cols})

df_w_dst = weather_by_city_dow.copy()
df_w_dst = df_w_dst.rename(columns={c: f'dst_{c}' for c in weather_feat_cols})

# ---- Step 5: Merge source weather ----
df_merged = df_baseline.merge(
    df_w_src,
    left_on=['source_weather_city', 'cutoff_dow'],
    right_on=['city', 'dow'],
    how='left'
).drop(columns=['city', 'dow'], errors='ignore')

# ---- Step 6: Merge destination weather ----
df_merged = df_merged.merge(
    df_w_dst,
    left_on=['dest_weather_city', 'cutoff_dow'],
    right_on=['city', 'dow'],
    how='left'
).drop(columns=['city', 'dow'], errors='ignore')

# ---- Step 7: Report ----
print(f"\n{'='*50}")
print("MERGE COMPLETE")
print(f"{'='*50}")
print(f"Before: {df_baseline.shape}")
print(f"After:  {df_merged.shape}")
print(f"New weather columns added: {df_merged.shape[1] - df_baseline.shape[1]}")

src_cols = [c for c in df_merged.columns if c.startswith('src_')]
dst_cols = [c for c in df_merged.columns if c.startswith('dst_')]
both = (df_merged[src_cols[0]].notna() & df_merged[dst_cols[0]].notna()).sum()
print(f"Rows with weather data: {both:,}/{len(df_merged):,} ({both/len(df_merged)*100:.1f}%)")

print(f"\nNew columns:")
for c in src_cols + dst_cols:
    print(f"  {c}")

df_merged.head()

# ---- Step 8: Save & download ----
df_merged.to_csv('/content/baseline_with_weather.csv', index=False)
files.download('/content/baseline_with_weather.csv')
print(f"\nSaved: {df_merged.shape[0]:,} rows x {df_merged.shape[1]} columns")
