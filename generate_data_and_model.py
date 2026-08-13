"""
generate_data_and_model.py
Generates flood_data.csv (50 Indian cities with environmental sensor readings)
and trains a RandomForestRegressor to predict flood probability, saved as flood_model.pkl.

Run once during project setup:
    python generate_data_and_model.py
"""

import numpy as np
import pandas as pd
import pickle
from sklearn.ensemble import RandomForestRegressor

np.random.seed(42)

# 50 Indian cities with a rough "base flood-proneness" (0-1) reflecting
# coastal exposure, monsoon intensity, river-basin location, and drainage
# infrastructure. This is a simplified illustrative prior, not official data.
CITIES = {
    "Mumbai": 0.92, "Chennai": 0.90, "Kolkata": 0.88, "Guwahati": 0.87,
    "Patna": 0.85, "Surat": 0.83, "Kochi": 0.86, "Bhubaneswar": 0.80,
    "Varanasi": 0.78, "Prayagraj": 0.76, "Cuttack": 0.82, "Vijayawada": 0.79,
    "Visakhapatnam": 0.74, "Thiruvananthapuram": 0.75, "Panaji": 0.77,
    "Kolhapur": 0.72, "Nagpur": 0.60, "Ahmedabad": 0.58, "Hyderabad": 0.55,
    "Bengaluru": 0.52, "Pune": 0.54, "Lucknow": 0.63, "Kanpur": 0.61,
    "Ranchi": 0.50, "Raipur": 0.57, "Bhopal": 0.53, "Indore": 0.48,
    "Gorakhpur": 0.81, "Siliguri": 0.84, "Agartala": 0.79, "Imphal": 0.73,
    "Dibrugarh": 0.83, "Malda": 0.78, "Howrah": 0.89, "Puri": 0.76,
    "Mangaluru": 0.70, "Nashik": 0.45, "Aurangabad": 0.42,
    "Jamshedpur": 0.49, "Amritsar": 0.38, "Chandigarh": 0.40, "Delhi": 0.47,
    "Jaipur": 0.28, "Jodhpur": 0.18, "Bikaner": 0.12, "Udaipur": 0.30,
    "Coimbatore": 0.44, "Madurai": 0.51, "Trichy": 0.56, "Shimla": 0.35,
}

rows = []
for city, prone in CITIES.items():
    rainfall = np.clip(np.random.normal(60 + prone * 220, 30), 5, 400)          # mm (recent 24h)
    river_level = np.clip(np.random.normal(1.5 + prone * 6.5, 0.8), 0.3, 12)     # m
    humidity = np.clip(np.random.normal(50 + prone * 40, 8), 25, 99)            # %
    temperature = np.clip(np.random.normal(30 - prone * 4, 3), 12, 42)          # C
    wind_speed = np.clip(np.random.normal(10 + prone * 25, 8), 2, 70)           # km/h
    soil_moisture = np.clip(np.random.normal(30 + prone * 55, 10), 10, 100)     # %
    elevation = np.clip(np.random.normal(500 - prone * 450, 150), 2, 900)       # m
    drainage_index = np.clip(np.random.normal(0.75 - prone * 0.45, 0.12), 0.05, 0.95)  # 0-1, higher=better
    hist_freq = np.clip(np.random.normal(prone * 9, 1.5), 0, 10)                # events/decade

    rows.append({
        "City": city,
        "Rainfall_mm": round(rainfall, 1),
        "River_Level_m": round(river_level, 2),
        "Humidity_pct": round(humidity, 1),
        "Temperature_C": round(temperature, 1),
        "Wind_Speed_kmh": round(wind_speed, 1),
        "Soil_Moisture_pct": round(soil_moisture, 1),
        "Elevation_m": round(elevation, 1),
        "Drainage_Index": round(drainage_index, 2),
        "Historical_Flood_Freq": round(hist_freq, 1),
    })

df = pd.DataFrame(rows)

# ---- Build a synthetic target (flood probability %) from a physically-plausible
# ---- weighted formula plus noise, which the RandomForest will then learn to
# ---- approximate from the raw features (so the model generalizes to inputs
# ---- outside the exact training rows too).
def synth_probability(r):
    score = (
        0.32 * (r.Rainfall_mm / 400) +
        0.22 * (r.River_Level_m / 12) +
        0.12 * (r.Soil_Moisture_pct / 100) +
        0.10 * (r.Humidity_pct / 100) +
        0.10 * (1 - r.Drainage_Index) +
        0.08 * (r.Historical_Flood_Freq / 10) +
        0.06 * (1 - min(r.Elevation_m, 900) / 900)
    )
    score -= 0.03 * (r.Wind_Speed_kmh / 70)  # small negative/confound term for variety
    prob = np.clip(score * 100 + np.random.normal(0, 4), 1, 99)
    return round(prob, 1)

df["Flood_Probability"] = df.apply(synth_probability, axis=1)

df.to_csv("flood_data.csv", index=False)
print(f"Saved flood_data.csv with {len(df)} cities")

# ---- Train RandomForestRegressor on the environmental features ----
feature_cols = [
    "Rainfall_mm", "River_Level_m", "Humidity_pct", "Temperature_C",
    "Wind_Speed_kmh", "Soil_Moisture_pct", "Elevation_m",
    "Drainage_Index", "Historical_Flood_Freq",
]
X = df[feature_cols].values
y = df["Flood_Probability"].values

model = RandomForestRegressor(
    n_estimators=300,
    max_depth=8,
    min_samples_leaf=2,
    random_state=42,
)
model.fit(X, y)

with open("flood_model.pkl", "wb") as f:
    pickle.dump({"model": model, "feature_cols": feature_cols}, f)

print("Saved flood_model.pkl")
print("Training R^2 (in-sample):", round(model.score(X, y), 3))
