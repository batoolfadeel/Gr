"""
Entry point - Run the Delhivery Delivery Time Predictor
=======================================================
Usage:
    python run.py

Then open http://localhost:5000 in your browser.
"""

from app.main import app

if __name__ == '__main__':
    print("=" * 50)
    print("  Delhivery Delivery Time Predictor")
    print("  http://localhost:8050")
    print("  http://localhost:8050/dashboard")
    print("=" * 50)
    app.run(debug=True, port=8050)
