<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
    <title>Smart Money App</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>
    <style>
        body {
            background: radial-gradient(circle at top center, #11221e 0%, #0b0f14 45%, #07090d 100%);
            color: #ffffff;
            padding-bottom: 88px;
            min-height: 100vh;
        }
        .glass-card {
            background: rgba(20, 27, 36, 0.72);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
        }
        .notification {
            transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            transform: translateY(-160%);
        }
        .notification.show { transform: translateY(0); }

        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        @keyframes breathePlus {
            0%, 100% { transform: scale(1); box-shadow: 0 0 22px rgba(16, 185, 129, 0.45); }
            50% { transform: scale(1.03); box-shadow: 0 0 42px rgba(16, 185, 129, 0.85); }
        }
        @keyframes breatheMinus {
            0%, 100% { transform: scale(1); box-shadow: 0 0 22px rgba(239, 68, 68, 0.45); }
            50% { transform: scale(1.03); box-shadow: 0 0 42px rgba(239, 68, 68, 0.85); }
        }
        @keyframes breatheZero {
            0%, 100% { transform: scale(1); box-shadow: 0 0 18px rgba(148, 163, 184, 0.25); }
            50% { transform: scale(1.02); box-shadow: 0 0 32px rgba(148, 163, 184, 0.5); }
        }
    </style>
</head>
<body class="p-4 relative select-none font-sans">

    <!-- Всплывающее пуш-уведомление о новом сигнале -->
    <div id="notificationBanner" class="notification fixed top-4 left-4 right-4 bg-emerald-600/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl z-50 border border-emerald-400/60">
        <div class="flex justify-between items-center mb-1">
            <h3 class="font-bold text-xs uppercase tracking-wider text-emerald-100">🔥 Новый Сигнал</h3>
            <span class="text-[10px] bg-emerald-900/70 px-2 py-0.5 rounded-full text-emerald-200">Только что</span>
        </div>
        <p id="matchName" class="font-bold text-lg text-white leading-tight"></p>
        <div class="mt-2 bg-emerald-950/60 rounded-xl p-2.5 flex justify-between items-center">
            <p id="betDetails" class="text-sm font-semibold text-white"></p>
            <p id="betAmount" class="text-sm font-bold text-amber-300"></p>
        </div>
    </div>

    <!-- Шапка -->
    <div class="text-center mt-1 mb-5">
        <h1 class="text-xl font-extrabold tracking-wide text-white">Smart <span class="text-emerald-400">Money</span></h1>
        <p id="headerSubtitle" class="text-[11px] text-slate-400 tracking-wider uppercase mt-0.5">Пульс канала</p>
    </div>

    <!-- ВКЛАДКА 1: ПУЛЬС + МОЙ МАСШТАБ + ЛЕНТА НОВОСТЕЙ -->
    <div id="tabPulse" class="space-y-4">

        <!-- 1. ПУЛЬС КАНАЛА (Серия + Винрейт месяца) -->
        <div class="grid grid-cols-2 gap-2.5">
            <div class="glass-card rounded-2xl p-3.5 border border-slate-700/60">
                <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Текущая серия</div>
                <div id="pulseStreak" class="text-base font-extrabold text-white mt-1">⚖️ Ждем расчет</div>
            </div>
            <div class="glass-card rounded-2xl p-3.5 border border-slate-700/60">
                <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Проход за месяц</div>
                <div id="pulseWinrate" class="text-base font-extrabold text-emerald-400 mt-1">0%</div>
            </div>
        </div>

        <!-- 2. ЗАКРЕП: СЕЙЧАС В ИГРЕ -->
        <div id="pulseActiveWrap"></div>

        <!-- 3. МОЙ МАСШТАБ (АВТО-ИНТЕРПОЛЯЦИЯ ОТ БАЗЫ 4 000 ₽) -->
        <div class="glass-card rounded-2xl p-4 border border-emerald-500/30 shadow-lg space-y-3">
            <div class="flex justify-between items-center">
                <div>
                    <h2 class="text-xs font-bold uppercase tracking-wider text-emerald-400">⚖️ Мой масштаб ставок</h2>
                    <p class="text-[11px] text-slate-400 mt-0.5">Цель на макс. выход (база канала: 4 000 ₽)</p>
                </div>
                <span id="scaleMultiplierBadge" class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">×1.0</span>
            </div>

            <!-- Быстрые пресеты -->
            <div class="grid grid-cols-5 gap-1.5" id="scalePresets">
                <button onclick="setScaleBase(1000)" data-val="1000" class="scale-preset py-1.5 rounded-xl text-xs font-bold border transition">1к</button>
                <button onclick="setScaleBase(2000)" data-val="2000" class="scale-preset py-1.5 rounded-xl text-xs font-bold border transition">2к</button>
                <button onclick="setScaleBase(4000)" data-val="4000" class="scale-preset py-1.5 rounded-xl text-xs font-bold border transition">4к</button>
                <button onclick="setScaleBase(10000)" data-val="10000" class="scale-preset py-1.5 rounded-xl text-xs font-bold border transition">10к</button>
                <button onclick="setScaleBase(20000)" data-val="20000" class="scale-preset py-1.5 rounded-xl text-xs font-bold border transition">20к</button>
            </div>

            <!-- Поле для своей суммы -->
            <div class="flex items-center gap-2 bg-slate-950/60 rounded-xl px-3 py-2 border border-slate-800">
                <span class="text-xs text-slate-400 whitespace-nowrap">Своя цель:</span>
                <input
                    id="customScaleInput"
                    type="number"
                    inputmode="numeric"
                    min="100"
                    step="100"
                    placeholder="4000"
                    oninput="onCustomScaleInput(this.value)"
                    class="w-full bg-transparent text-right text-sm font-bold text-white outline-none"
                >
                <span class="text-xs font-bold text-slate-400">₽</span>
            </div>
        </div>

        <!-- 4. АВТО-ЛЕНТА НОВОСТЕЙ (ФУТБОЛ + КХЛ) -->
        <div class="space-y-3 pt-1">
            <div class="flex items-center justify-between">
                <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">📰 Лента спорта</h2>
                <div class="flex gap-1.5">
                    <button onclick="setNewsCategory('Все')" id="newsFilterAll" class="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-500 text-slate-950 border-emerald-400 transition">Все</button>
                    <button onclick="setNewsCategory('Футбол')" id="newsFilterFootball" class="px-2.5 py-1 rounded-full text-[11px] font-bold border glass-card text-slate-300 border-slate-700/70 transition">⚽ Футбол</button>
                    <button onclick="setNewsCategory('КХЛ')" id="newsFilterKhl" class="px-2.5 py-1 rounded-full text-[11px] font-bold border glass-card text-slate-300 border-slate-700/70 transition">🏒 КХЛ</button>
                </div>
            </div>

            <div id="newsList" class="space-y-2.5"></div>
        </div>
    </div>

    <!-- ВКЛАДКА 2: ИСТОРИЯ СИГНАЛОВ -->
    <div id="tabHistory" class="hidden space-y-4">
        <div class="glass-card p-1 rounded-xl border border-slate-700/60 flex">
            <button onclick="switchHistorySubTab('active')" id="subBtnActive" class="w-1/2 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 transition shadow">
                В игре (<span id="countActive">0</span>)
            </button>
            <button onclick="switchHistorySubTab('completed')" id="subBtnCompleted" class="w-1/2 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition">
                Завершенные (<span id="countCompleted">0</span>)
            </button>
        </div>

        <div id="historyList" class="space-y-3"></div>
    </div>

    <!-- ВКЛАДКА 3: СТАТИСТИКА -->
    <div id="tabStats" class="hidden space-y-5">
        <div class="flex items-center justify-center gap-3">
            <button onclick="changeMonth(-1)" class="w-9 h-9 rounded-full glass-card border border-slate-700/70 flex items-center justify-center text-slate-300 active:scale-95 transition">‹</button>
            <div id="currentMonthLabel" class="min-w-[140px] text-center text-sm font-bold text-white tracking-wide">Декабрь 2026</div>
            <button onclick="changeMonth(1)" id="nextMonthBtn" class="w-9 h-9 rounded-full glass-card border border-slate-700/70 flex items-center justify-center text-slate-300 active:scale-95 transition">›</button>
        </div>

        <div class="flex flex-col items-center">
            <div id="profitBubble" class="w-40 h-40 rounded-full overflow-hidden flex items-center justify-center bg-slate-800 border-4 border-slate-600 transition-colors duration-500 relative z-10" style="animation: breatheZero 3s infinite ease-in-out;">
                <video id="profitVideo" autoplay loop muted playsinline class="w-full h-full object-cover hidden"></video>
                <div id="zeroPlaceholder" class="flex flex-col items-center justify-center text-slate-400">
                    <span class="text-4xl mb-1">⚖️</span>
                    <span class="text-[10px] uppercase tracking-widest">Ноль</span>
                </div>
            </div>

            <div id="profitCard" class="-mt-5 w-full glass-card rounded-2xl pt-7 pb-4 px-5 border border-slate-700/70 shadow-2xl text-center transition-colors duration-500">
                <div class="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">Чистый профит</div>
                <div id="profitValue" class="text-3xl font-black text-white mt-0.5 tracking-tight">0 ₽</div>
                <div id="roiBadge" class="inline-block mt-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700">
                    0.0% ROI
                </div>
            </div>
        </div>

        <div class="space-y-3">
            <div class="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden flex border border-slate-700/50">
                <div id="barWin" class="bg-emerald-500 h-full transition-all duration-500" style="width: 0%"></div>
                <div id="barRefund" class="bg-sky-500 h-full transition-all duration-500" style="width: 0%"></div>
                <div id="barLoss" class="bg-rose-500 h-full transition-all duration-500" style="width: 0%"></div>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
                <div class="glass-card rounded-xl p-3 border border-emerald-500/20 text-center">
                    <div class="text-lg font-extrabold text-emerald-400" id="statWin">0</div>
                    <div class="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">В плюс</div>
                </div>
                <div class="glass-card rounded-xl p-3 border border-sky-500/20 text-center">
                    <div class="text-lg font-extrabold text-sky-400" id="statRefund">0</div>
                    <div class="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Возврат</div>
                </div>
                <div class="glass-card rounded-xl p-3 border border-rose-500/20 text-center">
                    <div class="text-lg font-extrabold text-rose-400" id="statLoss">0</div>
                    <div class="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Минус</div>
                </div>
            </div>
        </div>

        <div class="glass-card rounded-2xl border border-slate-700/60 overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300">Результаты за 4 месяца</h3>
                <span class="text-[10px] text-slate-500">Верификатор</span>
            </div>
            <table class="w-full text-left text-xs">
                <thead class="text-[10px] uppercase text-slate-500 bg-slate-900/50">
                    <tr>
                        <th class="py-2.5 px-4 font-semibold">Месяц</th>
                        <th class="py-2.5 px-2 font-semibold text-center">Ставки (✅/🔄/❌)</th>
                        <th class="py-2.5 px-4 font-semibold text-right">Профит</th>
                    </tr>
                </thead>
                <tbody id="monthlyTableBody" class="divide-y divide-slate-800/70"></tbody>
            </table>
        </div>
    </div>

    <!-- Нижняя панель навигации -->
    <div class="fixed bottom-0 left-0 right-0 bg-slate-950/90 backdrop-blur-lg border-t border-slate-800/80 flex justify-around p-2 z-40">
        <button onclick="switchTab('pulse')" id="btnPulse" class="flex flex-col items-center text-emerald-400 w-1/3 py-1 transition">
            <span class="text-xl">⚡</span>
            <span class="text-[10px] mt-1 font-semibold">Пульс</span>
        </button>
        <button onclick="switchTab('history')" id="btnHistory" class="flex flex-col items-center text-slate-500 w-1/3 py-1 transition relative">
            <span class="text-xl">📋</span>
            <span class="text-[10px] mt-1 font-semibold">История</span>
        </button>
        <button onclick="switchTab('stats')" id="btnStats" class="flex flex-col items-center text-slate-500 w-1/3 py-1 transition">
            <span class="text-xl">📈</span>
            <span class="text-[10px] mt-1 font-semibold">Статистика</span>
        </button>
    </div>

    <script>
        const tg = window.Telegram.WebApp;
        tg.expand();

        const socket = io();
        let allHistory = [];
        let monthlyArchive = {};
        let sportsNews = [];
        let selectedNewsCategory = 'Все';
        let historySubTab = 'active';
        let currentVideoFile = '';

        // База канала = 4 000 ₽ на максимальный выход
        const CHANNEL_BASE_RETURN = 4000;
        let userScaleBase = parseFloat(localStorage.getItem('smartMoneyScaleBase')) || CHANNEL_BASE_RETURN;

        const now = new Date();
        let selectedYear = now.getFullYear();
        let selectedMonth = now.getMonth();

        const MONTH_NAMES = [
            'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
            'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
        ];

        // --- СЛОВАРЬ ЛОГОТИПОВ (ТОП ФУТБОЛ + КХЛ) ---
        const SOCCER_CDN = 'https://a.espncdn.com/i/teamlogos/soccer/500/';

        const TEAM_LOGOS = {
            'арсенал': SOCCER_CDN + '359.png', 'астон вилла': SOCCER_CDN + '362.png', 'вилла': SOCCER_CDN + '362.png',
            'борнмут': SOCCER_CDN + '349.png', 'брентфорд': SOCCER_CDN + '337.png', 'брайтон': SOCCER_CDN + '331.png',
            'челси': SOCCER_CDN + '363.png', 'кристал пэлас': SOCCER_CDN + '384.png', 'пэлас': SOCCER_CDN + '384.png',
            'эвертон': SOCCER_CDN + '368.png', 'фулхэм': SOCCER_CDN + '370.png', 'ипсвич': SOCCER_CDN + '373.png',
            'лестер': SOCCER_CDN + '375.png', 'ливерпуль': SOCCER_CDN + '364.png',
            'манчестер сити': SOCCER_CDN + '382.png', 'ман сити': SOCCER_CDN + '382.png', 'мс': SOCCER_CDN + '382.png',
            'манчестер юнайтед': SOCCER_CDN + '360.png', 'ман юнайтед': SOCCER_CDN + '360.png', 'мю': SOCCER_CDN + '360.png',
            'ньюкасл': SOCCER_CDN + '361.png', 'ноттингем форест': SOCCER_CDN + '393.png', 'ноттингем': SOCCER_CDN + '393.png',
            'саутгемптон': SOCCER_CDN + '376.png', 'тоттенхэм': SOCCER_CDN + '367.png', 'шпоры': SOCCER_CDN + '367.png',
            'вест хэм': SOCCER_CDN + '371.png', 'вулверхэмптон': SOCCER_CDN + '380.png', 'вулвз': SOCCER_CDN + '380.png',
            'лидс': SOCCER_CDN + '357.png', 'бернли': SOCCER_CDN + '379.png', 'сандерленд': SOCCER_CDN + '366.png',

            'реал мадрид': SOCCER_CDN + '86.png', 'реал': SOCCER_CDN + '86.png',
            'барселона': SOCCER_CDN + '83.png', 'барса': SOCCER_CDN + '83.png',
            'атлетико мадрид': SOCCER_CDN + '1068.png', 'атлетико': SOCCER_CDN + '1068.png',
            'атлетик бильбао': SOCCER_CDN + '93.png', 'атлетик': SOCCER_CDN + '93.png', 'бильбао': SOCCER_CDN + '93.png',
            'реал сосьедад': SOCCER_CDN + '89.png', 'сосьедад': SOCCER_CDN + '89.png',
            'вильярреал': SOCCER_CDN + '102.png', 'бетис': SOCCER_CDN + '244.png', 'реал бетис': SOCCER_CDN + '244.png',
            'севилья': SOCCER_CDN + '243.png', 'валенсия': SOCCER_CDN + '94.png', 'жирона': SOCCER_CDN + '9812.png',
            'сельта': SOCCER_CDN + '85.png', 'осасуна': SOCCER_CDN + '97.png', 'хетафе': SOCCER_CDN + '2922.png',
            'мальорка': SOCCER_CDN + '84.png', 'райо вальекано': SOCCER_CDN + '101.png', 'райо': SOCCER_CDN + '101.png',
            'эспаньол': SOCCER_CDN + '88.png', 'алавес': SOCCER_CDN + '96.png',
            'лас-пальмас': SOCCER_CDN + '98.png', 'леганес': SOCCER_CDN + '17534.png', 'вальядолид': SOCCER_CDN + '95.png',

            'интер': SOCCER_CDN + '110.png', 'милан': SOCCER_CDN + '103.png',
            'ювентус': SOCCER_CDN + '111.png', 'юве': SOCCER_CDN + '111.png',
            'наполи': SOCCER_CDN + '114.png', 'аталанта': SOCCER_CDN + '105.png', 'рома': SOCCER_CDN + '104.png',
            'лацио': SOCCER_CDN + '112.png', 'фиорентина': SOCCER_CDN + '109.png', 'болонья': SOCCER_CDN + '107.png',
            'торино': SOCCER_CDN + '239.png', 'удинезе': SOCCER_CDN + '118.png', 'дженоа': SOCCER_CDN + '3263.png',
            'кальяри': SOCCER_CDN + '2925.png', 'верона': SOCCER_CDN + '119.png', 'эмполи': SOCCER_CDN + '2574.png',
            'лечче': SOCCER_CDN + '113.png', 'парма': SOCCER_CDN + '115.png', 'комо': SOCCER_CDN + '2572.png',
            'монца': SOCCER_CDN + '4007.png', 'венеция': SOCCER_CDN + '17530.png',

            'бавария': SOCCER_CDN + '132.png',
            'боруссия д': SOCCER_CDN + '124.png', 'боруссия дортмунд': SOCCER_CDN + '124.png', 'дортмунд': SOCCER_CDN + '124.png', 'боруссия': SOCCER_CDN + '124.png',
            'боруссия м': SOCCER_CDN + '268.png', 'менхенгладбах': SOCCER_CDN + '268.png',
            'байер': SOCCER_CDN + '131.png', 'леверкузен': SOCCER_CDN + '131.png',
            'лейпциг': SOCCER_CDN + '11420.png', 'рб лейпциг': SOCCER_CDN + '11420.png',
            'айнтрахт': SOCCER_CDN + '125.png', 'франкфурт': SOCCER_CDN + '125.png',
            'штутгарт': SOCCER_CDN + '134.png', 'вольфсбург': SOCCER_CDN + '138.png', 'фрайбург': SOCCER_CDN + '126.png',
            'вердер': SOCCER_CDN + '137.png', 'хоффенхайм': SOCCER_CDN + '7911.png', 'майнц': SOCCER_CDN + '2950.png',
            'аугсбург': SOCCER_CDN + '3841.png', 'унион': SOCCER_CDN + '598.png', 'бохум': SOCCER_CDN + '121.png',
            'санкт-паули': SOCCER_CDN + '270.png', 'хайденхайм': SOCCER_CDN + '6418.png',

            'псж': SOCCER_CDN + '160.png', 'пари сен-жермен': SOCCER_CDN + '160.png',
            'марсель': SOCCER_CDN + '176.png', 'монако': SOCCER_CDN + '174.png', 'лион': SOCCER_CDN + '167.png',
            'лилль': SOCCER_CDN + '166.png', 'ницца': SOCCER_CDN + '2502.png', 'ланс': SOCCER_CDN + '175.png',
            'ренн': SOCCER_CDN + '169.png', 'брест': SOCCER_CDN + '6997.png', 'страсбур': SOCCER_CDN + '180.png',
            'реймс': SOCCER_CDN + '3243.png', 'тулуза': SOCCER_CDN + '179.png', 'нант': SOCCER_CDN + '165.png',
            'монпелье': SOCCER_CDN + '274.png', 'осер': SOCCER_CDN + '172.png', 'сент-этьен': SOCCER_CDN + '178.png',

            'зенит': SOCCER_CDN + '2533.png', 'спартак': SOCCER_CDN + '1942.png', 'цска': SOCCER_CDN + '1970.png',
            'локомотив': SOCCER_CDN + '442.png', 'динамо москва': SOCCER_CDN + '596.png', 'динамо': SOCCER_CDN + '596.png',
            'краснодар': SOCCER_CDN + '10524.png', 'рубин': SOCCER_CDN + '3001.png', 'ростов': SOCCER_CDN + '2999.png',
            'крылья советов': SOCCER_CDN + '2997.png', 'крылья': SOCCER_CDN + '2997.png', 'ахмат': SOCCER_CDN + '3002.png',

            'олимпиакос': SOCCER_CDN + '435.png', 'панатинаикос': SOCCER_CDN + '436.png', 'аек': SOCCER_CDN + '887.png',
            'паок': SOCCER_CDN + '616.png', 'арис': SOCCER_CDN + '2979.png', 'бенфика': SOCCER_CDN + '1929.png',
            'порту': SOCCER_CDN + '437.png', 'спортинг': SOCCER_CDN + '2250.png', 'аякс': SOCCER_CDN + '139.png',
            'псв': SOCCER_CDN + '148.png', 'фейеноорд': SOCCER_CDN + '142.png', 'галатасарай': SOCCER_CDN + '432.png',
            'селтик': SOCCER_CDN + '256.png', 'рейнджерс': SOCCER_CDN + '257.png'
        };

        const KHL_BADGES = {
            'ска': { bg: '#0047AB', border: '#E31E24', text: 'СКА' },
            'ак барс': { bg: '#006A4E', border: '#D9232E', text: 'АБ' },
            'авангард': { bg: '#111111', border: '#D9232E', text: 'АВ' },
            'металлург': { bg: '#003876', border: '#E31E24', text: 'ММГ' },
            'магнитка': { bg: '#003876', border: '#E31E24', text: 'ММГ' },
            'салават юлаев': { bg: '#007A3D', border: '#0055A5', text: 'СЮ' },
            'салават': { bg: '#007A3D', border: '#0055A5', text: 'СЮ' },
            'трактор': { bg: '#1A1A1A', border: '#E5E7EB', text: 'ТР' },
            'автомобилист': { bg: '#B91C1C', border: '#111111', text: 'АВТ' },
            'торпедо': { bg: '#004B87', border: '#FFFFFF', text: 'ТОР' },
            'сибирь': { bg: '#005BAC', border: '#60A5FA', text: 'СИБ' },
            'динамо минск': { bg: '#0057B7', border: '#FFFFFF', text: 'ДМН' },
            'барыс': { bg: '#0057B7', border: '#38BDF8', text: 'БАР' },
            'северсталь': { bg: '#111111', border: '#FACC15', text: 'СЕВ' },
            'витязь': { bg: '#991B1B', border: '#FFFFFF', text: 'ВИТ' },
            'нефтехимик': { bg: '#1E3A8A', border: '#EF4444', text: 'НХК' },
            'лада': { bg: '#1D4ED8', border: '#FFFFFF', text: 'ЛАД' },
            'амур': { bg: '#EA580C', border: '#111111', text: 'АМР' },
            'адмирал': { bg: '#0F172A', border: '#38BDF8', text: 'АДМ' },
            'сочи': { bg: '#0284C7', border: '#FACC15', text: 'СОЧ' },
            'куньлунь': { bg: '#B91C1C', border: '#FACC15', text: 'КРС' }
        };

        const SORTED_LOGO_KEYS = Object.keys(TEAM_LOGOS).sort((a, b) => b.length - a.length);
        const SORTED_KHL_KEYS = Object.keys(KHL_BADGES).sort((a, b) => b.length - a.length);

        function getTeamLogoHTML(teamName) {
            const clean = teamName.trim().toLowerCase();
            for (const key of SORTED_KHL_KEYS) {
                if (clean === key || clean.includes(key)) {
                    const b = KHL_BADGES[key];
                    return `<div class="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black text-white shrink-0 shadow-sm" style="background:${b.bg}; border: 1.5px solid ${b.border};">${b.text}</div>`;
                }
            }
            let logoUrl = TEAM_LOGOS[clean];
            if (!logoUrl) {
                for (const key of SORTED_LOGO_KEYS) {
                    if (clean.includes(key)) {
                        logoUrl = TEAM_LOGOS[key];
                        break;
                    }
                }
            }
            const initials = teamName.trim().slice(0, 2).toUpperCase();
            const fallback = `<div class="w-5 h-5 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-[9px] font-bold text-emerald-300 shrink-0">${initials}</div>`;
            if (!logoUrl) return fallback;
            return `<img src="${logoUrl}" alt="" class="w-5 h-5 object-contain shrink-0" onerror="this.outerHTML='${fallback.replace(/"/g, '&quot;')}'">`;
        }

        function formatMatchTitle(matchStr) {
            const parts = String(matchStr || '').split(/\s*(?:-|—|vs|VS|Vs)\s*/);
            if (parts.length === 2 && parts[0] && parts[1]) {
                return `
                    <div class="flex items-center flex-wrap gap-1.5 font-bold text-sm text-white">
                        <span class="inline-flex items-center gap-1.5">${getTeamLogoHTML(parts[0])}<span>${parts[0]}</span></span>
                        <span class="text-slate-500 text-xs font-normal">vs</span>
                        <span class="inline-flex items-center gap-1.5">${getTeamLogoHTML(parts[1])}<span>${parts[1]}</span></span>
                    </div>`;
            }
            return `<h3 class="font-bold text-sm text-white">${matchStr}</h3>`;
        }

        // --- НАВИГАЦИЯ ---
        function switchTab(tab) {
            document.querySelectorAll('#tabPulse, #tabHistory, #tabStats').forEach(el => el.classList.add('hidden'));
            document.querySelectorAll('#btnPulse, #btnHistory, #btnStats').forEach(el => el.classList.replace('text-emerald-400', 'text-slate-500'));

            const subtitle = document.getElementById('headerSubtitle');
            if (tab === 'pulse') {
                document.getElementById('tabPulse').classList.remove('hidden');
                document.getElementById('btnPulse').classList.replace('text-slate-500', 'text-emerald-400');
                subtitle.innerText = 'Пульс канала';
            } else if (tab === 'history') {
                document.getElementById('tabHistory').classList.remove('hidden');
                document.getElementById('btnHistory').classList.replace('text-slate-500', 'text-emerald-400');
                subtitle.innerText = 'История сигналов';
            } else {
                document.getElementById('tabStats').classList.remove('hidden');
                document.getElementById('btnStats').classList.replace('text-slate-500', 'text-emerald-400');
                subtitle.innerText = 'Статистика';
                const video = document.getElementById('profitVideo');
                if (!video.classList.contains('hidden')) video.play().catch(() => {});
            }
        }

        function switchHistorySubTab(sub) {
            historySubTab = sub;
            const btnA = document.getElementById('subBtnActive');
            const btnC = document.getElementById('subBtnCompleted');
            if (sub === 'active') {
                btnA.className = 'w-1/2 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 transition shadow';
                btnC.className = 'w-1/2 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
            } else {
                btnC.className = 'w-1/2 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 transition shadow';
                btnA.className = 'w-1/2 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
            }
            renderHistory();
        }

        // --- МОЙ МАСШТАБ (АВТО-ИНТЕРПОЛЯЦИЯ) ---
        function getScaleMultiplier() {
            return userScaleBase / CHANNEL_BASE_RETURN;
        }

        function getScaledStakeInfo(amountStr, oddsStr) {
            const rawAmt = parseFloat(String(amountStr || '').replace(/[^\d.-]/g, ''));
            const kf = parseFloat(String(oddsStr || '').replace(',', '.'));
            if (isNaN(rawAmt) || rawAmt <= 0) return null;

            const mult = getScaleMultiplier();
            const userStake = Math.round(rawAmt * mult);
            const userPayout = !isNaN(kf) && kf > 0 ? Math.round(userStake * kf) : null;
            return { userStake, userPayout, isCustom: Math.abs(mult - 1) > 0.001 };
        }

        function updateScaleUI() {
            const mult = getScaleMultiplier();
            const multStr = Number.isInteger(mult) ? `×${mult}` : `×${mult.toFixed(2).replace(/\.?0+$/, '')}`;
            document.getElementById('scaleMultiplierBadge').innerText = multStr;

            const input = document.getElementById('customScaleInput');
            if (document.activeElement !== input) {
                input.value = Math.round(userScaleBase);
            }

            document.querySelectorAll('.scale-preset').forEach(btn => {
                const val = parseFloat(btn.getAttribute('data-val'));
                if (val === userScaleBase) {
                    btn.className = 'scale-preset py-1.5 rounded-xl text-xs font-bold border bg-emerald-500 text-slate-950 border-emerald-400 transition';
                } else {
                    btn.className = 'scale-preset py-1.5 rounded-xl text-xs font-bold border bg-slate-900/70 text-slate-300 border-slate-700/70 hover:border-slate-500 transition';
                }
            });
        }

        function setScaleBase(val) {
            if (!val || val < 100) return;
            userScaleBase = val;
            localStorage.setItem('smartMoneyScaleBase', String(val));
            if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
            updateScaleUI();
            renderPulse();
            renderHistory();
        }

        function onCustomScaleInput(val) {
            const num = parseFloat(val);
            if (!isNaN(num) && num >= 100) {
                userScaleBase = num;
                localStorage.setItem('smartMoneyScaleBase', String(num));
                updateScaleUI();
                renderPulse();
                renderHistory();
            }
        }

        // --- ВКЛАДКА 1: ПУЛЬС + ЗАКРЕП + НОВОСТИ ---
        function renderPulse() {
            // 1. Текущая серия (идем от самых свежих рассчитанных ставок)
            const settled = allHistory.filter(i => i.status === 'win' || i.status === 'loss');
            const streakEl = document.getElementById('pulseStreak');

            if (settled.length === 0) {
                streakEl.className = 'text-base font-extrabold text-slate-300 mt-1';
                streakEl.innerText = '⚖️ Ждем расчет';
            } else {
                const firstType = settled[0].status;
                let count = 0;
                for (const item of settled) {
                    if (item.status === firstType) count++;
                    else break;
                }
                if (firstType === 'win') {
                    streakEl.className = 'text-base font-extrabold text-emerald-400 mt-1';
                    streakEl.innerText = `🔥 ${count} ${count === 1 ? 'плюс' : (count < 5 ? 'плюса' : 'плюсов')} подряд`;
                } else {
                    streakEl.className = 'text-base font-extrabold text-rose-400 mt-1';
                    streakEl.innerText = `❄️ ${count} ${count === 1 ? 'минус' : (count < 5 ? 'минуса' : 'минусов')} подряд`;
                }
            }

            // 2. Проход за текущий месяц
            const ms = computeMonthStats(now.getFullYear(), now.getMonth());
            const decided = ms.wins + ms.losses;
            const wr = decided > 0 ? Math.round((ms.wins / decided) * 100) : 0;
            document.getElementById('pulseWinrate').innerText = decided > 0 ? `${wr}% (${ms.wins}/${decided})` : '—';

            // 3. Закреп: Сейчас в игре
            const activeItems = allHistory.filter(i => i.status === 'pending');
            const wrap = document.getElementById('pulseActiveWrap');

            if (activeItems.length === 0) {
                wrap.innerHTML = `
                    <div class="glass-card rounded-2xl p-4 border border-slate-800 flex items-center justify-between">
                        <div>
                            <div class="text-xs font-bold text-slate-300">🎯 Сейчас в игре</div>
                            <p class="text-[11px] text-slate-500 mt-0.5">Активных сигналов нет — следим за линией</p>
                        </div>
                        <span class="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 font-semibold">Ожидание</span>
                    </div>`;
            } else {
                const latest = activeItems[0];
                const scaled = getScaledStakeInfo(latest.amount, latest.odds);
                const titleHTML = latest.type === 'express'
                    ? `<div class="font-bold text-sm text-purple-300">⚡ Экспресс (${(latest.events || []).length} соб.)</div>`
                    : formatMatchTitle(latest.match);

                const stakeBlock = scaled
                    ? `<div class="mt-3 bg-emerald-950/50 border border-emerald-500/30 rounded-xl p-2.5 flex justify-between items-center">
                            <div>
                                <span class="text-[10px] uppercase text-emerald-300/80 block">${scaled.isCustom ? 'Твоя ставка' : 'Ставка'}</span>
                                <span class="text-sm font-extrabold text-white">${scaled.userStake.toLocaleString('ru-RU')} ₽</span>
                            </div>
                            ${scaled.userPayout ? `
                            <div class="text-right">
                                <span class="text-[10px] uppercase text-emerald-300/80 block">На выходе</span>
                                <span class="text-sm font-extrabold text-emerald-400">${scaled.userPayout.toLocaleString('ru-RU')} ₽</span>
                            </div>` : ''}
                       </div>`
                    : '';

                wrap.innerHTML = `
                    <div onclick="switchTab('history')" class="glass-card rounded-2xl p-4 border border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)] cursor-pointer active:scale-[0.99] transition">
                        <div class="flex justify-between items-center mb-2">
                            <span class="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full text-[10px] font-bold animate-pulse">🔴 LIVE · В ИГРЕ</span>
                            <span class="text-[11px] text-slate-400">${activeItems.length > 1 ? `Всего активных: ${activeItems.length} ›` : 'Открыть ›'}</span>
                        </div>
                        ${titleHTML}
                        <div class="flex justify-between items-center mt-1.5 text-xs">
                            <span class="text-slate-300">Исход: <b class="text-white">${latest.bet}</b></span>
                            <span class="text-emerald-400 font-extrabold">КФ ${latest.odds}</span>
                        </div>
                        ${stakeBlock}
                    </div>`;
            }
        }

        function setNewsCategory(cat) {
            selectedNewsCategory = cat;
            const map = {
                'Все': document.getElementById('newsFilterAll'),
                'Футбол': document.getElementById('newsFilterFootball'),
                'КХЛ': document.getElementById('newsFilterKhl')
            };
            Object.keys(map).forEach(k => {
                if (k === cat) {
                    map[k].className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-500 text-slate-950 border-emerald-400 transition';
                } else {
                    map[k].className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border glass-card text-slate-300 border-slate-700/70 transition';
                }
            });
            renderNews();
        }

        function openNewsLink(url) {
            if (!url) return;
            if (tg && tg.openLink) {
                tg.openLink(url);
            } else {
                window.open(url, '_blank');
            }
        }

        function renderNews() {
            const list = document.getElementById('newsList');
            const filtered = selectedNewsCategory === 'Все'
                ? sportsNews
                : sportsNews.filter(n => n.category === selectedNewsCategory);

            if (filtered.length === 0) {
                list.innerHTML = `
                    <div class="glass-card rounded-2xl p-6 text-center border border-slate-800">
                        <div class="text-2xl mb-1">📡</div>
                        <p class="text-xs text-slate-400">Загружаем свежие новости спорта...</p>
                    </div>`;
                return;
            }

            list.innerHTML = filtered.map(item => {
                const badge = item.category === 'КХЛ'
                    ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">🏒 КХЛ</span>'
                    : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">⚽ Футбол</span>';

                return `
                <div onclick="openNewsLink('${item.link.replace(/'/g, "\\'")}')" class="glass-card rounded-2xl p-3.5 border border-slate-700/60 hover:border-slate-500 active:scale-[0.99] transition cursor-pointer">
                    <div class="flex justify-between items-center mb-1.5">
                        ${badge}
                        <span class="text-[11px] text-slate-500">${item.time || ''}</span>
                    </div>
                    <h3 class="text-xs font-semibold text-slate-100 leading-snug">${item.title}</h3>
                </div>`;
            }).join('');
        }

        // --- СТАТИСТИКА (С УЧЕТОМ АРХИВА МЕСЯЦЕВ) ---
        function getItemMonthYear(item) {
            const str = String(item.time || '');
            const matchFull = str.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
            if (matchFull) {
                return { month: parseInt(matchFull[2], 10) - 1, year: parseInt(matchFull[3], 10) };
            }
            const matchShort = str.match(/(\d{1,2})\.(\d{1,2})/);
            if (matchShort) {
                return { month: parseInt(matchShort[2], 10) - 1, year: now.getFullYear() };
            }
            return { month: now.getMonth(), year: now.getFullYear() };
        }

        function computeMonthStats(year, month) {
            const key = `${year}-${String(month + 1).padStart(2, '0')}`;
            const arch = monthlyArchive[key];

            let profit = arch ? (arch.profit || 0) : 0;
            let staked = arch ? (arch.staked || 0) : 0;
            let wins = arch ? (arch.wins || 0) : 0;
            let losses = arch ? (arch.losses || 0) : 0;
            let refunds = arch ? (arch.refunds || 0) : 0;

            allHistory.forEach(item => {
                if (item.status === 'pending') return;
                const d = getItemMonthYear(item);
                if (d.year !== year || d.month !== month) return;

                const amt = parseFloat(String(item.amount).replace(/[^\d.-]/g, ''));
                const kf = parseFloat(String(item.odds).replace(',', '.'));
                if (isNaN(amt) || isNaN(kf)) return;

                staked += amt;
                if (item.status === 'win') {
                    profit += (amt * kf) - amt;
                    wins++;
                } else if (item.status === 'loss') {
                    profit -= amt;
                    losses++;
                } else if (item.status === 'refund') {
                    refunds++;
                }
            });

            const roi = staked > 0 ? (profit / staked) * 100 : 0;
            return { profit, roi, wins, losses, refunds, total: wins + losses + refunds };
        }

        function formatMoney(val) {
            const rounded = Math.round(val);
            const formatted = Math.abs(rounded).toLocaleString('ru-RU');
            if (rounded > 0) return `+${formatted} ₽`;
            if (rounded < 0) return `-${formatted} ₽`;
            return '0 ₽';
        }

        function changeMonth(delta) {
            selectedMonth += delta;
            if (selectedMonth < 0) { selectedMonth = 11; selectedYear--; }
            else if (selectedMonth > 11) { selectedMonth = 0; selectedYear++; }
            renderStats();
        }

        function setProfitVideo(filename) {
            const video = document.getElementById('profitVideo');
            const placeholder = document.getElementById('zeroPlaceholder');

            if (!filename) {
                video.classList.add('hidden');
                video.pause();
                placeholder.classList.remove('hidden');
                currentVideoFile = '';
                return;
            }

            placeholder.classList.add('hidden');
            video.classList.remove('hidden');

            if (currentVideoFile !== filename) {
                currentVideoFile = filename;
                video.src = filename;
                video.load();
            }
            video.play().catch(() => {});
        }

        function renderStats() {
            document.getElementById('currentMonthLabel').innerText = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
            const st = computeMonthStats(selectedYear, selectedMonth);

            const valEl = document.getElementById('profitValue');
            const roiEl = document.getElementById('roiBadge');
            const bubble = document.getElementById('profitBubble');
            const card = document.getElementById('profitCard');

            valEl.innerText = formatMoney(st.profit);
            roiEl.innerText = `${st.roi > 0 ? '+' : ''}${st.roi.toFixed(1)}% ROI`;

            document.getElementById('statWin').innerText = st.wins;
            document.getElementById('statRefund').innerText = st.refunds;
            document.getElementById('statLoss').innerText = st.losses;

            const total = st.total || 1;
            document.getElementById('barWin').style.width = st.total ? `${(st.wins / total) * 100}%` : '0%';
            document.getElementById('barRefund').style.width = st.total ? `${(st.refunds / total) * 100}%` : '0%';
            document.getElementById('barLoss').style.width = st.total ? `${(st.losses / total) * 100}%` : '0%';

            if (st.profit > 0) {
                bubble.className = 'w-40 h-40 rounded-full overflow-hidden flex items-center justify-center bg-emerald-950 border-4 border-emerald-500 transition-colors duration-500 relative z-10';
                bubble.style.animation = 'breathePlus 3s infinite ease-in-out';
                card.className = '-mt-5 w-full glass-card rounded-2xl pt-7 pb-4 px-5 border border-emerald-500/40 shadow-2xl text-center transition-colors duration-500';
                valEl.className = 'text-3xl font-black text-emerald-400 mt-0.5 tracking-tight';
                roiEl.className = 'inline-block mt-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
                setProfitVideo('win.mp4');
            } else if (st.profit < 0) {
                bubble.className = 'w-40 h-40 rounded-full overflow-hidden flex items-center justify-center bg-rose-950 border-4 border-rose-500 transition-colors duration-500 relative z-10';
                bubble.style.animation = 'breatheMinus 3s infinite ease-in-out';
                card.className = '-mt-5 w-full glass-card rounded-2xl pt-7 pb-4 px-5 border border-rose-500/40 shadow-2xl text-center transition-colors duration-500';
                valEl.className = 'text-3xl font-black text-rose-400 mt-0.5 tracking-tight';
                roiEl.className = 'inline-block mt-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30';
                setProfitVideo('loss.mp4');
            } else {
                bubble.className = 'w-40 h-40 rounded-full overflow-hidden flex items-center justify-center bg-slate-800 border-4 border-slate-600 transition-colors duration-500 relative z-10';
                bubble.style.animation = 'breatheZero 3s infinite ease-in-out';
                card.className = '-mt-5 w-full glass-card rounded-2xl pt-7 pb-4 px-5 border border-slate-700/70 shadow-2xl text-center transition-colors duration-500';
                valEl.className = 'text-3xl font-black text-white mt-0.5 tracking-tight';
                roiEl.className = 'inline-block mt-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700';
                setProfitVideo('');
            }

            const tbody = document.getElementById('monthlyTableBody');
            let rowsHtml = '';
            for (let i = 0; i < 4; i++) {
                let m = now.getMonth() - i;
                let y = now.getFullYear();
                if (m < 0) { m += 12; y--; }

                const ms = computeMonthStats(y, m);
                const profitColor = ms.profit > 0 ? 'text-emerald-400' : (ms.profit < 0 ? 'text-rose-400' : 'text-slate-400');

                rowsHtml += `
                    <tr class="hover:bg-slate-800/40 transition">
                        <td class="py-2.5 px-4 font-semibold text-slate-200">${MONTH_NAMES[m]} ${y}</td>
                        <td class="py-2.5 px-2 text-center text-slate-400">
                            <span class="text-emerald-400">${ms.wins}</span> /
                            <span class="text-sky-400">${ms.refunds}</span> /
                            <span class="text-rose-400">${ms.losses}</span>
                        </td>
                        <td class="py-2.5 px-4 text-right font-bold ${profitColor}">${formatMoney(ms.profit)}</td>
                    </tr>`;
            }
            tbody.innerHTML = rowsHtml;
        }

        // --- ИСТОРИЯ СИГНАЛОВ (С АВТО-МАСШТАБОМ) ---
        function getStatusBadge(status) {
            switch(status) {
                case 'win': return '<span class="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold">✅ Выигрыш</span>';
                case 'loss': return '<span class="bg-rose-500/15 text-rose-400 border border-rose-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold">❌ Проигрыш</span>';
                case 'refund': return '<span class="bg-sky-500/15 text-sky-400 border border-sky-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold">🔄 Возврат</span>';
                default: return '<span class="bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold animate-pulse">⏳ В игре</span>';
            }
        }

        function getBorderColor(status) {
            switch(status) {
                case 'win': return 'border-emerald-500/40';
                case 'loss': return 'border-rose-500/35';
                case 'refund': return 'border-sky-500/35';
                default: return 'border-slate-700/70';
            }
        }

        function renderHistory() {
            const activeItems = allHistory.filter(i => i.status === 'pending');
            const completedItems = allHistory.filter(i => i.status !== 'pending');

            document.getElementById('countActive').innerText = activeItems.length;
            document.getElementById('countCompleted').innerText = completedItems.length;

            const itemsToShow = historySubTab === 'active' ? activeItems : completedItems;
            const list = document.getElementById('historyList');

            if (itemsToShow.length === 0) {
                list.innerHTML = `
                    <div class="glass-card rounded-2xl p-8 text-center border border-slate-800">
                        <div class="text-3xl mb-2">${historySubTab === 'active' ? '🎯' : '📭'}</div>
                        <p class="text-slate-400 text-sm">${historySubTab === 'active' ? 'Активных сигналов сейчас нет.' : 'Завершенных сигналов за этот месяц пока нет.'}</p>
                    </div>`;
                return;
            }

            list.innerHTML = itemsToShow.map(item => {
                let matchContent = '';
                const isExpress = item.type === 'express' && item.events && item.events.length > 0;

                if (!isExpress) {
                    matchContent = `
                        <div class="mt-1">${formatMatchTitle(item.match)}</div>
                        <p class="text-slate-400 mt-2 text-xs">Исход: <span class="text-white font-semibold text-sm">${item.bet}</span></p>
                    `;
                } else {
                    matchContent = `
                        <div class="flex items-center gap-2 mb-2">
                            <span class="bg-purple-500/20 text-purple-300 text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full border border-purple-500/40">⚡ Экспресс · ${item.events.length} соб.</span>
                        </div>
                        <div class="space-y-2 mt-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                            ${item.events.map(ev => `
                                <div class="border-b border-slate-800 pb-2 last:border-0 last:pb-0">
                                    ${formatMatchTitle(ev.match)}
                                    <div class="flex justify-between items-center mt-1 text-xs">
                                        <span class="text-slate-300">${ev.bet}</span>
                                        <span class="text-emerald-400 font-bold">${ev.odds}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `;
                }

                const scaled = getScaledStakeInfo(item.amount, item.odds);
                const scaledBanner = scaled && scaled.isCustom
                    ? `<div class="mt-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 flex justify-between items-center text-xs">
                            <span class="text-emerald-300">Твоя ставка: <b class="text-white">${scaled.userStake.toLocaleString('ru-RU')} ₽</b></span>
                            ${scaled.userPayout ? `<span class="text-slate-300">Выход: <b class="text-emerald-400">${scaled.userPayout.toLocaleString('ru-RU')} ₽</b></span>` : ''}
                       </div>`
                    : '';

                return `
                <div class="glass-card rounded-2xl p-4 border ${getBorderColor(item.status)} shadow-lg transition">
                    <div class="flex justify-between items-center mb-2">
                        <span class="text-[11px] text-slate-400">🕒 ${item.time}</span>
                        ${getStatusBadge(item.status)}
                    </div>
                    ${matchContent}
                    <div class="bg-slate-950/60 rounded-xl p-3 mt-3 flex justify-between items-center border border-slate-800/80">
                        <div>
                            <span class="text-[10px] text-slate-500 block uppercase">Ставка канала</span>
                            <span class="text-amber-300 font-bold text-sm">${item.amount}</span>
                        </div>
                        <div class="text-right bg-slate-900 px-3 py-1 rounded-lg border border-slate-700/70">
                            <span class="text-[10px] text-slate-400 block uppercase">Коэф.</span>
                            <span class="text-base font-extrabold text-emerald-400">${item.odds}</span>
                        </div>
                    </div>
                    ${scaledBanner}
                </div>`;
            }).join('');
        }

        // Инициализация UI масштаба при старте
        updateScaleUI();

        // --- SOCKET.IO ---
        socket.on('history_update', (history) => {
            allHistory = history || [];
            renderPulse();
            renderHistory();
            renderStats();
        });

        socket.on('archive_update', (archive) => {
            monthlyArchive = archive || {};
            renderPulse();
            renderStats();
        });

        socket.on('news_update', (news) => {
            sportsNews = news || [];
            renderNews();
        });

        socket.on('new_signal', (data) => {
            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
            const scaled = getScaledStakeInfo(data.amount, data.odds);
            document.getElementById('matchName').innerText = data.type === 'express' ? '⚡ ЭКСПРЕСС' : data.match;
            document.getElementById('betDetails').innerText = `Коэф: ${data.odds}`;
            document.getElementById('betAmount').innerText = scaled && scaled.isCustom
                ? `💰 ${scaled.userStake.toLocaleString('ru-RU')} ₽`
                : `💰 ${data.amount}`;

            const banner = document.getElementById('notificationBanner');
            banner.classList.add('show');
            setTimeout(() => banner.classList.remove('show'), 10000);
        });
    </script>
</body>
</html>
