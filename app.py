import streamlit as st
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score, mean_absolute_error
import datetime, warnings
warnings.filterwarnings('ignore')

st.set_page_config(page_title="Delhivery Estimate", page_icon="📦", layout="centered")
if 'lang' not in st.session_state: st.session_state.lang = 'en'

T = {
'en': dict(
    title='Shipment Estimate', sub='AI-powered transit time prediction',
    section_route='ROUTE DETAILS', section_result='ESTIMATE RESULT',
    section_weather='WEATHER CONDITIONS', section_summary='ROUTE SUMMARY',
    fr='From', to='To', date='Ship Date', type='Service',
    local='Standard', long='Express',
    btn='Calculate Estimate',
    transit_time='Transit Time', distance='Distance',
    day_label='Day', service_label='Service', route_label='Route',
    hrs='h', mins='min', km='km',
    temp='Temp', rain='Rain', wind='Wind',
    clear='Clear', light_rain='Light Rain', heavy_rain='Heavy Rain',
    no_delay='No weather delays expected', minor_delay='Light rain — minor delays possible',
    major_delay='Heavy weather — delays likely',
    accuracy='Accuracy', error='Avg Error',
    same='Intrastate', diff='Interstate', weekday='Weekday', weekend='Weekend',
    footnote='AI model trained on 144,867 Delhivery shipments + weather data',
    loading='Analyzing route...',
    day_names={0:'Monday',1:'Tuesday',2:'Wednesday',3:'Thursday',4:'Friday',5:'Saturday',6:'Sunday'},
),
'ar': dict(
    title='تقدير الشحن', sub='تنبؤ بوقت النقل مدعوم بالذكاء الاصطناعي',
    section_route='تفاصيل المسار', section_result='نتيجة التقدير',
    section_weather='حالة الطقس', section_summary='ملخص المسار',
    fr='من', to='إلى', date='تاريخ الشحن', type='الخدمة',
    local='عادي', long='سريع',
    btn='احسب التقدير',
    transit_time='وقت النقل', distance='المسافة',
    day_label='اليوم', service_label='الخدمة', route_label='المسار',
    hrs='س', mins='د', km='كم',
    temp='الحرارة', rain='المطر', wind='الرياح',
    clear='صافي', light_rain='مطر خفيف', heavy_rain='مطر غزير',
    no_delay='لا تأخيرات بسبب الطقس', minor_delay='أمطار خفيفة — تأخير بسيط',
    major_delay='طقس سيئ — تأخيرات محتملة',
    accuracy='الدقة', error='هامش الخطأ',
    same='داخل الولاية', diff='بين ولايتين', weekday='يوم عمل', weekend='عطلة',
    footnote='نموذج ذكاء اصطناعي مدرب على 144,867 شحنة من Delhivery مع بيانات الطقس',
    loading='جارٍ تحليل المسار...',
    day_names={0:'الاثنين',1:'الثلاثاء',2:'الأربعاء',3:'الخميس',4:'الجمعة',5:'السبت',6:'الأحد'},
)}

# ━━━ DATA ━━━
@st.cache_data
def load_all():
    df = pd.read_csv("archive/baseline_with_weather.csv").dropna(subset=['actual_time'])
    feats = [
        'route_type_encoded','osrm_distance','osrm_time',
        'source_state_enc','destination_state_enc','same_state',
        'cutoff_hour','cutoff_dow','is_weekend','is_peak_hour',
        'src_temperature_2m_max','src_temperature_2m_min',
        'src_precipitation_sum','src_rain_sum',
        'src_wind_speed_10m_max','src_wind_gusts_10m_max',
        'src_temp_range','src_is_rainy','src_is_heavy_rain','src_weather_severity',
        'dst_temperature_2m_max','dst_temperature_2m_min',
        'dst_precipitation_sum','dst_rain_sum',
        'dst_wind_speed_10m_max','dst_wind_gusts_10m_max',
        'dst_temp_range','dst_is_rainy','dst_is_heavy_rain','dst_weather_severity',
    ]
    av = [c for c in feats if c in df.columns]
    X = df[av].fillna(df[av].median()); y = df['actual_time']
    Xtr,Xte,ytr,yte = train_test_split(X,y,test_size=.2,random_state=42)
    mdl = RandomForestRegressor(n_estimators=100,max_depth=15,random_state=42,n_jobs=-1)
    mdl.fit(Xtr,ytr); pred=mdl.predict(Xte)
    routes = df.groupby(['source_state','destination_state','route_type_encoded']).agg(
        dist=('osrm_distance','median'), time=('osrm_time','median')).reset_index()
    se = df.groupby('source_state')['source_state_enc'].first().to_dict()
    de = df.groupby('destination_state')['destination_state_enc'].first().to_dict()
    wx = df.groupby(['source_weather_city','cutoff_dow']).agg({
        'src_temperature_2m_max':'mean','src_temperature_2m_min':'mean',
        'src_precipitation_sum':'mean','src_rain_sum':'mean',
        'src_wind_speed_10m_max':'mean','src_wind_gusts_10m_max':'mean',
        'src_temp_range':'mean','src_is_rainy':'mean',
        'src_is_heavy_rain':'mean','src_weather_severity':'mean',
    }).reset_index()
    return df, mdl, av, r2_score(yte,pred), mean_absolute_error(yte,pred), routes, se, de, wx

df, model, fcols, r2, mae, routes, se_map, de_map, wx_lk = load_all()
states = sorted(df['source_state'].dropna().unique())
CITY = {
    'Haryana':'Delhi','Maharashtra':'Mumbai','Karnataka':'Bangalore',
    'Tamil Nadu':'Chennai','Gujarat':'Ahmedabad','Uttar Pradesh':'Lucknow',
    'Telangana':'Hyderabad','West Bengal':'Kolkata','Andhra Pradesh':'Hyderabad',
    'Rajasthan':'Jaipur','Delhi':'Delhi','Punjab':'Delhi','Bihar':'Kolkata',
    'Madhya Pradesh':'Jaipur','Assam':'Kolkata','Jharkhand':'Kolkata',
    'Kerala':'Chennai','Orissa':'Kolkata','Uttarakhand':'Delhi',
    'Himachal Pradesh':'Delhi','Goa':'Mumbai','Chandigarh':'Delhi',
    'Arunachal Pradesh':'Kolkata','Chhattisgarh':'Kolkata',
    'Jammu & Kashmir':'Delhi','Meghalaya':'Kolkata','Pondicherry':'Chennai',
    'Nagaland':'Kolkata','Dadra and Nagar Haveli':'Mumbai',
    'Mizoram':'Kolkata','Tripura':'Kolkata',
}
def get_wx(state, dow):
    city = CITY.get(state,'Delhi')
    m = wx_lk[(wx_lk['source_weather_city']==city)&(wx_lk['cutoff_dow']==dow)]
    if len(m)>0:
        r=m.iloc[0]
        return dict(temp=r['src_temperature_2m_max'],tmin=r['src_temperature_2m_min'],
            precip=r['src_precipitation_sum'],rain=r['src_rain_sum'],
            wind=r['src_wind_speed_10m_max'],gust=r['src_wind_gusts_10m_max'],
            trange=r['src_temp_range'],rainy=r['src_is_rainy'],
            heavy=r['src_is_heavy_rain'],sev=r['src_weather_severity'],city=city)
    return dict(temp=32,tmin=24,precip=0,rain=0,wind=15,gust=25,trange=8,rainy=0,heavy=0,sev=.1,city=city)

# ━━━ SIDEBAR ━━━
with st.sidebar:
    lp = st.radio("🌐", ['English','العربية'], horizontal=True,
        index=0 if st.session_state.lang=='en' else 1, label_visibility='collapsed')
    st.session_state.lang = 'ar' if lp=='العربية' else 'en'

t = T[st.session_state.lang]; ar = st.session_state.lang=='ar'
d = 'rtl' if ar else 'ltr'; al = 'right' if ar else 'left'

# ━━━ NEON COLORS ━━━
NEON = '#00d4ff'      # cyan neon
NEON2 = '#7b61ff'     # purple neon
NEON_G = '#00ff88'    # green neon
NEON_W = '#ffaa00'    # warm neon
NEON_R = '#ff3366'    # red neon

st.markdown(f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700&display=swap');
*{{font-family:'Inter',-apple-system,sans-serif!important}}
#MainMenu,footer,header{{visibility:hidden}}

/* ── Dark space background with grid ── */
.stApp {{
    background: #060918;
    background-image:
        radial-gradient(ellipse at 20% 50%, rgba(0,212,255,.06) 0%, transparent 50%),
        radial-gradient(ellipse at 80% 20%, rgba(123,97,255,.06) 0%, transparent 50%),
        radial-gradient(ellipse at 50% 80%, rgba(0,255,136,.04) 0%, transparent 50%),
        linear-gradient(rgba(255,255,255,.02) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,.02) 1px, transparent 1px);
    background-size: 100% 100%, 100% 100%, 100% 100%, 40px 40px, 40px 40px;
}}

.main .block-container {{
    direction:{d}; text-align:{al};
    max-width:680px; padding:2rem 1.2rem 3rem;
}}

section[data-testid="stSidebar"] {{
    background: #0a0d1a; border-right: 1px solid rgba(0,212,255,.15);
}}
section[data-testid="stSidebar"] * {{ direction:{d}; text-align:{al}; }}

/* ── Floating 3D Card ── */
.card3d {{
    background: rgba(12,16,36,.85);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid rgba(0,212,255,.15);
    border-radius: 16px;
    padding: 24px;
    margin-bottom: 20px;
    box-shadow:
        0 0 20px rgba(0,212,255,.05),
        0 8px 32px rgba(0,0,0,.4),
        inset 0 1px 0 rgba(255,255,255,.05);
    transform: translateZ(0);
    transition: border-color .3s, box-shadow .3s;
}}
.card3d:hover {{
    border-color: rgba(0,212,255,.3);
    box-shadow:
        0 0 30px rgba(0,212,255,.08),
        0 12px 40px rgba(0,0,0,.5),
        inset 0 1px 0 rgba(255,255,255,.05);
}}

/* ── Section Header ── */
.sec-h {{
    font-size: 11px; font-weight: 700; color: {NEON};
    text-transform: uppercase; letter-spacing: .12em;
    margin-bottom: 18px;
    text-shadow: 0 0 20px rgba(0,212,255,.3);
}}

/* ── Title ── */
.title-area {{ text-align: center; margin-bottom: 32px; }}
.title-icon {{ font-size: 40px; margin-bottom: 8px; filter: drop-shadow(0 0 12px rgba(0,212,255,.4)); }}
.title-text {{
    font-size: 28px; font-weight: 800; color: #fff;
    text-shadow: 0 0 30px rgba(0,212,255,.2);
    margin: 0;
}}
.title-sub {{
    font-size: 14px; color: rgba(255,255,255,.45);
    margin-top: 6px;
}}

/* ── Result Card (special glow) ── */
.result-card {{
    background: rgba(12,16,36,.9);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(0,212,255,.25);
    border-radius: 16px;
    padding: 32px;
    margin: 20px 0;
    text-align: center;
    box-shadow:
        0 0 40px rgba(0,212,255,.08),
        0 0 80px rgba(123,97,255,.05),
        0 12px 40px rgba(0,0,0,.4),
        inset 0 1px 0 rgba(255,255,255,.06);
}}
.result-label {{
    font-size: 11px; font-weight: 700; color: {NEON};
    text-transform: uppercase; letter-spacing: .12em;
    text-shadow: 0 0 15px rgba(0,212,255,.4);
}}
.result-value {{
    font-family: 'JetBrains Mono', monospace !important;
    font-size: 48px; font-weight: 700; color: #fff;
    text-shadow: 0 0 30px rgba(0,212,255,.3), 0 0 60px rgba(0,212,255,.1);
    margin: 10px 0 6px;
    line-height: 1;
}}
.result-unit {{
    font-family: 'Inter', sans-serif !important;
    font-size: 18px; font-weight: 500; color: rgba(0,212,255,.7);
}}
.result-route {{
    font-size: 13px; color: rgba(255,255,255,.4);
    margin-top: 10px;
}}

/* ── Stat Grid ── */
.stat-grid {{ display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin: 16px 0; }}
.stat-box {{
    background: rgba(255,255,255,.03);
    border: 1px solid rgba(255,255,255,.06);
    border-radius: 12px; padding: 16px; text-align: center;
}}
.stat-v {{ font-size: 20px; font-weight: 700; color: {NEON}; text-shadow: 0 0 15px rgba(0,212,255,.25); }}
.stat-l {{ font-size: 10px; color: rgba(255,255,255,.35); text-transform: uppercase; letter-spacing: .08em; margin-top: 4px; }}

/* ── Weather Grid ── */
.wx-grid {{ display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; }}
.wx-box {{
    background: rgba(255,255,255,.03);
    border: 1px solid rgba(255,255,255,.06);
    border-radius: 12px; padding: 16px; text-align: center;
}}
.wx-ic {{ font-size: 24px; margin-bottom: 4px; }}
.wx-v {{ font-size: 16px; font-weight: 700; color: #fff; }}
.wx-l {{ font-size: 10px; color: rgba(255,255,255,.35); text-transform: uppercase; letter-spacing: .06em; margin-top: 3px; }}

/* ── Status Bar ── */
.sts {{
    display: flex; align-items: center; gap: 10px;
    padding: 12px 16px; border-radius: 10px;
    font-size: 13px; font-weight: 500; margin-top: 14px;
}}
.sts-ok {{ background: rgba(0,255,136,.06); color: {NEON_G}; border: 1px solid rgba(0,255,136,.15); }}
.sts-wrn {{ background: rgba(255,170,0,.06); color: {NEON_W}; border: 1px solid rgba(255,170,0,.15); }}
.sts-err {{ background: rgba(255,51,102,.06); color: {NEON_R}; border: 1px solid rgba(255,51,102,.15); }}

/* ── Summary Table ── */
.stbl {{ width: 100%; border-collapse: collapse; }}
.stbl td {{ padding: 10px 0; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,.06); }}
.stbl td:first-child {{ color: rgba(255,255,255,.4); font-weight: 500; }}
.stbl td:last-child {{ color: #fff; font-weight: 600; text-align: {'left' if ar else 'right'}; }}

/* ── Button ── */
.stButton > button[kind="primary"] {{
    background: linear-gradient(135deg, rgba(0,212,255,.15), rgba(123,97,255,.15));
    border: 1px solid rgba(0,212,255,.3);
    border-radius: 12px;
    font-weight: 700; font-size: 14px; padding: 14px 28px;
    color: {NEON}; width: 100%;
    letter-spacing: .04em; text-transform: uppercase;
    box-shadow: 0 0 20px rgba(0,212,255,.1);
    transition: all .2s;
}}
.stButton > button[kind="primary"]:hover {{
    background: linear-gradient(135deg, rgba(0,212,255,.25), rgba(123,97,255,.25));
    border-color: rgba(0,212,255,.5);
    box-shadow: 0 0 30px rgba(0,212,255,.15), 0 4px 20px rgba(0,0,0,.3);
    transform: translateY(-2px);
    color: #fff;
}}

/* ── Footer ── */
.ft {{ text-align: center; padding: 20px 0; margin-top: 12px; }}
.ft p {{ font-size: 11px; color: rgba(255,255,255,.2); margin: 0; }}

/* ── Input styling ── */
.stSelectbox > div > div {{
    background: rgba(255,255,255,.04) !important;
    border: 1px solid rgba(255,255,255,.1) !important;
    border-radius: 10px !important;
    color: #fff !important;
}}
.stSelectbox > div > div:hover {{
    border-color: rgba(0,212,255,.3) !important;
}}
.stDateInput > div > div {{
    background: rgba(255,255,255,.04) !important;
    border: 1px solid rgba(255,255,255,.1) !important;
    border-radius: 10px !important;
}}
.stSelectbox label, .stDateInput label {{
    color: rgba(255,255,255,.5) !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    text-transform: uppercase !important;
    letter-spacing: .06em !important;
}}
</style>
""", unsafe_allow_html=True)

H = lambda s: st.markdown(s, unsafe_allow_html=True)

# ━━━ TITLE ━━━
H(f"""
<div class="title-area">
    <div class="title-icon">📦</div>
    <div class="title-text">{t['title']}</div>
    <div class="title-sub">{t['sub']}</div>
</div>
""")

# ━━━ ROUTE FORM ━━━
H(f'<div class="card3d"><div class="sec-h">{t["section_route"]}</div>')
c1, c2 = st.columns(2)
with c1: src = st.selectbox(t['fr'], states, index=states.index('Maharashtra') if 'Maharashtra' in states else 0)
with c2: dst = st.selectbox(t['to'], states, index=states.index('Karnataka') if 'Karnataka' in states else 0)
c1, c2 = st.columns(2)
with c1: ship_date = st.date_input(t['date'], value=datetime.date(2018,9,20), min_value=datetime.date(2018,9,12), max_value=datetime.date(2018,9,30))
with c2: rtype = st.selectbox(t['type'], [t['local'], t['long']])
H('</div>')

# ━━━ BUTTON ━━━
clicked = st.button(f"⚡ {t['btn']}", type='primary', use_container_width=True)

# ━━━ RESULTS ━━━
if clicked:
    with st.spinner(t['loading']):
        renc = 0 if rtype==t['local'] else 1
        dow = ship_date.weekday(); same = 1 if src==dst else 0
        is_wk = 1 if dow>=5 else 0
        rm = routes[(routes['source_state']==src)&(routes['destination_state']==dst)&(routes['route_type_encoded']==renc)]
        if len(rm)>0: od,ot = rm.iloc[0]['dist'], rm.iloc[0]['time']
        else:
            fb = routes[routes['route_type_encoded']==renc]
            od,ot = fb['dist'].median(), fb['time'].median()
        ws = get_wx(src, dow); wd = get_wx(dst, dow)
        inp = {
            'route_type_encoded':renc,'osrm_distance':od,'osrm_time':ot,
            'source_state_enc':se_map.get(src,0),'destination_state_enc':de_map.get(dst,0),
            'same_state':same,'cutoff_hour':10,'cutoff_dow':dow,
            'is_weekend':is_wk,'is_peak_hour':0,
            'src_temperature_2m_max':ws['temp'],'src_temperature_2m_min':ws['tmin'],
            'src_precipitation_sum':ws['precip'],'src_rain_sum':ws['rain'],
            'src_wind_speed_10m_max':ws['wind'],'src_wind_gusts_10m_max':ws['gust'],
            'src_temp_range':ws['trange'],'src_is_rainy':ws['rainy'],
            'src_is_heavy_rain':ws['heavy'],'src_weather_severity':ws['sev'],
            'dst_temperature_2m_max':wd['temp'],'dst_temperature_2m_min':wd['tmin'],
            'dst_precipitation_sum':wd['precip'],'dst_rain_sum':wd['rain'],
            'dst_wind_speed_10m_max':wd['wind'],'dst_wind_gusts_10m_max':wd['gust'],
            'dst_temp_range':wd['trange'],'dst_is_rainy':wd['rainy'],
            'dst_is_heavy_rain':wd['heavy'],'dst_weather_severity':wd['sev'],
        }
        idf = pd.DataFrame([inp])[[c for c in fcols if c in inp]]
        pred = max(0, model.predict(idf)[0])

    hrs = int(pred//60); mins = int(pred%60)
    if hrs>0:
        tdisp = f'{hrs}<span class="result-unit">{t["hrs"]}</span> {mins}<span class="result-unit">{t["mins"]}</span>'
    else:
        tdisp = f'{int(pred)}<span class="result-unit">{t["mins"]}</span>'
    day_name = t['day_names'][dow]

    # ── RESULT ──
    H(f"""
    <div class="result-card">
        <div class="result-label">{t['transit_time']}</div>
        <div class="result-value">{tdisp}</div>
        <div class="result-route">{src} → {dst}  ·  {day_name}, {ship_date.strftime('%d %b %Y')}</div>
    </div>
    """)

    # ── STATS ──
    H(f"""
    <div class="stat-grid">
        <div class="stat-box"><div class="stat-v">{od:.0f} {t['km']}</div><div class="stat-l">{t['distance']}</div></div>
        <div class="stat-box"><div class="stat-v">{r2*100:.0f}%</div><div class="stat-l">{t['accuracy']}</div></div>
        <div class="stat-box"><div class="stat-v">±{mae:.0f}{t['mins']}</div><div class="stat-l">{t['error']}</div></div>
    </div>
    """)

    # ── WEATHER ──
    if ws['rain']>10: wi='🌧'; wl=t['heavy_rain']
    elif ws['rain']>1: wi='🌦'; wl=t['light_rain']
    else: wi='☀️'; wl=t['clear']

    if ws['sev']>.4: sc='sts-err'; sm=t['major_delay']
    elif ws['rain']>1: sc='sts-wrn'; sm=t['minor_delay']
    else: sc='sts-ok'; sm=t['no_delay']

    H(f"""
    <div class="card3d">
        <div class="sec-h">{t['section_weather']} — {ws['city']}</div>
        <div class="wx-grid">
            <div class="wx-box"><div class="wx-ic">🌡</div><div class="wx-v">{ws['temp']:.0f}°C</div><div class="wx-l">{t['temp']}</div></div>
            <div class="wx-box"><div class="wx-ic">{wi}</div><div class="wx-v">{ws['rain']:.1f}mm</div><div class="wx-l">{wl}</div></div>
            <div class="wx-box"><div class="wx-ic">💨</div><div class="wx-v">{ws['wind']:.0f}km/h</div><div class="wx-l">{t['wind']}</div></div>
        </div>
        <div class="sts {sc}">{'✓' if sc=='sts-ok' else '⚠'} {sm}</div>
    </div>
    """)

    # ── SUMMARY ──
    ss = t['same'] if same else t['diff']
    wk = t['weekend'] if is_wk else t['weekday']
    svc = t['local'] if renc==0 else t['long']

    H(f"""
    <div class="card3d">
        <div class="sec-h">{t['section_summary']}</div>
        <table class="stbl">
            <tr><td>{t['route_label']}</td><td>{src} → {dst}</td></tr>
            <tr><td>{t['distance']}</td><td>{od:.0f} {t['km']}</td></tr>
            <tr><td>{t['day_label']}</td><td>{day_name} · {wk}</td></tr>
            <tr><td>{t['service_label']}</td><td>{svc}</td></tr>
            <tr><td>{t['accuracy']}</td><td>{r2*100:.0f}%</td></tr>
        </table>
    </div>
    """)

# ━━━ FOOTER ━━━
H(f'<div class="ft"><p>{t["footnote"]}</p></div>')
