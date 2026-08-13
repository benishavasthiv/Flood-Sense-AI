# 🌊 FloodSense AI — Web Version

AI-based flood prediction and alert system, built as a Flask website with a dark
deep-ocean UI, an animated tide gauge, and a RandomForestRegressor model trained
on environmental sensor data for 50 Indian cities.

## Folder structure

```
flood_web/
├── app.py                        ← Flask backend (run this)
├── flood_data.csv                ← Dataset (50 Indian cities)
├── flood_model.pkl               ← Pre-trained RandomForestRegressor model
├── generate_data_and_model.py    ← Script that produced the CSV + model (re-run to regenerate)
├── requirements.txt              ← Python dependencies
│
├── templates/
│   └── index.html                ← Main webpage
│
└── static/
    ├── css/
    │   └── style.css             ← Dark ocean-themed UI
    └── js/
        └── main.js                ← Prediction logic + animations
```

## How to run

```bash
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

## How to use

1. Type a city name in the search box (with live autocomplete) or click one of
   the 50 city chips.
2. Click **ANALYZE** (or press Enter).
3. The app looks up that city's environmental readings, runs them through the
   trained model, and shows:
   - An animated arc gauge with the flood probability
   - A colour-coded risk banner: 🔴 HIGH / 🟡 MODERATE / 🟢 LOW
   - A grid of the underlying sensor readings (rainfall, river level, humidity,
     etc.)
   - A set of recommended actions for that risk level

## API

**POST /predict**

```json
Request:  { "location": "Mumbai" }

Response: {
  "location": "Mumbai",
  "probability": 90.6,
  "risk": "HIGH",
  "icon": "🔴",
  "env": { "Rainfall": "220 mm", "...": "..." },
  "tips": ["Evacuate low-lying areas...", "..."]
}
```

**GET /cities** — returns the list of all 50 supported city names.

## Regenerating the dataset/model

The dataset and model are already included, but if you want to regenerate them
(e.g. with a different random seed or extra cities), edit and re-run:

```bash
python generate_data_and_model.py
```

This rewrites `flood_data.csv` and `flood_model.pkl`.

## Notes

This is an illustrative/educational project. The dataset and the underlying
"base flood-proneness" priors per city are simplified approximations, not
official hydrological or meteorological data, and the app should not be used
as a real early-warning system.
