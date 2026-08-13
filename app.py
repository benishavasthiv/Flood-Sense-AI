"""
FloodSense AI — Flask backend
Serves the web UI and a /predict API endpoint that looks up a city's
environmental readings and returns a flood-probability prediction from
the pre-trained RandomForestRegressor model.
"""

import pickle
import random

import pandas as pd
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# ---- Load data & model once at startup ----
DATA = pd.read_csv("flood_data.csv")
DATA_BY_CITY = {row["City"].lower(): row for row in DATA.to_dict(orient="records")}

with open("flood_model.pkl", "rb") as f:
    bundle = pickle.load(f)
    MODEL = bundle["model"]
    FEATURE_COLS = bundle["feature_cols"]

CITY_LIST = sorted(DATA["City"].tolist())

TIPS = {
    "HIGH": [
        "Evacuate low-lying areas and move to higher ground immediately.",
        "Unplug electrical appliances and shut off the main power supply.",
        "Keep an emergency kit ready: water, food, torch, medicines, documents.",
        "Avoid walking or driving through moving flood water.",
        "Monitor official alerts and local authority instructions continuously.",
    ],
    "MODERATE": [
        "Move valuables and important documents to upper floors.",
        "Keep mobile phones charged and emergency contacts handy.",
        "Avoid unnecessary travel through known waterlogging spots.",
        "Check drainage around your property and clear blockages if safe to do so.",
        "Stay tuned to weather updates for the next 24–48 hours.",
    ],
    "LOW": [
        "No immediate action required — conditions are within safe limits.",
        "Keep a basic emergency kit ready as routine preparedness.",
        "Stay informed through local weather bulletins during monsoon months.",
        "Report any unusual water accumulation to local authorities.",
    ],
}


def classify_risk(prob: float):
    if prob >= 70:
        return "HIGH", "🔴"
    elif prob >= 40:
        return "MODERATE", "🟡"
    else:
        return "LOW", "🟢"


def build_env_display(row: dict):
    return {
        "Rainfall": f"{row['Rainfall_mm']} mm",
        "River Level": f"{row['River_Level_m']} m",
        "Humidity": f"{row['Humidity_pct']} %",
        "Temperature": f"{row['Temperature_C']} °C",
        "Wind Speed": f"{row['Wind_Speed_kmh']} km/h",
        "Soil Moisture": f"{row['Soil_Moisture_pct']} %",
        "Elevation": f"{row['Elevation_m']} m",
        "Drainage Index": f"{row['Drainage_Index']}",
        "Historical Flood Frequency": f"{row['Historical_Flood_Freq']} /decade",
    }


@app.route("/")
def index():
    return render_template("index.html", cities=CITY_LIST)


@app.route("/predict", methods=["POST"])
def predict():
    payload = request.get_json(silent=True) or {}
    location = (payload.get("location") or "").strip()

    if not location:
        return jsonify({"error": "Please provide a 'location'."}), 400

    row = DATA_BY_CITY.get(location.lower())
    if row is None:
        return jsonify({
            "error": f"'{location}' is not in the dataset. "
                     f"Try one of the {len(CITY_LIST)} listed cities."
        }), 404

    features = [[row[col] for col in FEATURE_COLS]]
    probability = float(MODEL.predict(features)[0])
    probability = round(max(1.0, min(99.0, probability)), 1)

    risk, icon = classify_risk(probability)
    tips = TIPS[risk]

    return jsonify({
        "location": row["City"],
        "probability": probability,
        "risk": risk,
        "icon": icon,
        "env": build_env_display(row),
        "tips": tips,
    })


@app.route("/cities", methods=["GET"])
def cities():
    return jsonify({"cities": CITY_LIST})


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
