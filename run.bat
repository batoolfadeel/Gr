@echo off
echo Installing dependencies...
pip install -r requirements.txt
echo.
echo Starting Delhivery Delivery Predictor...
streamlit run app.py
pause
