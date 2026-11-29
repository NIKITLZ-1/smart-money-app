const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const HISTORY_FILE = path.join(__dirname, 'history.json');
const RADAR_FILE = path.join(__dirname, 'radar.json');

let history = [];
let radarMatches = [];

// Загрузка истории сигналов
if (fs.existsSync(HISTORY_FILE)) {
    try {
        history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    } catch (e) {
        console.error('Ошибка чтения history.json:', e);
    }
}

// Загрузка матчей радара
if (fs.existsSync(RADAR_FILE)) {
    try {
        radarMatches = JSON.parse(fs.readFileSync(RADAR_FILE, 'utf8'));
    } catch (e) {
        console.error('Ошибка чтения radar.json:', e);
    }
}

function saveHistory() {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
}

function saveRadar() {
    fs.writeFileSync(RADAR_FILE, JSON.stringify(radarMatches, null, 2), 'utf8');
}

// Socket.io соединение
io.on('connection', (socket) => {
    console.log('Пользователь подключился:', socket.id);
    
    // Сразу отправляем историю и матчи радара
    socket.emit('history_update', history);
    socket.emit('radar_update', radarMatches);

    // Голосование в матче
    socket.on('vote_match', ({ matchId, option, userId }) => {
        const match = radarMatches.find(m => m.id === matchId);
        if (!match) return;

        // Инициализируем структуру, если старый формат
        if (!match.voters) match.voters = {};
        if (!match.votes) match.votes = { p1: 0, x: 0, p2: 0 };

        const prevVote = match.voters[userId];
        if (prevVote === option) {
            // Если нажал то же самое — отменяем голос
            match.votes[option] = Math.max(0, match.votes[option] - 1);
            delete match.voters[userId];
        } else {
            // Если передумал или голосует впервые
            if (prevVote) {
                match.votes[prevVote] = Math.max(0, match.votes[prevVote] - 1);
            }
            match.votes[option] = (match.votes[option] || 0) + 1;
            match.voters[userId] = option;
        }

        saveRadar();
        io.emit('radar_update', radarMatches);
    });
});

// === API ЭНДПОИНТЫ ДЛЯ АДМИНКИ ===

// Добавление нового сигнала в историю
app.post('/api/signal', (req, res) => {
    const { type, match, bet, odds, amount, events } = req.body;
    
    const now = new Date();
    const timeStr = now.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ' + 
                    now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    const newSignal = {
        id: Date.now().toString(),
        type: type || 'single',
        match: match || '',
        bet: bet || '',
        odds: odds || '',
        amount: amount || '',
        status: 'pending',
        time: timeStr,
        events: events || []
    };

    history.unshift(newSignal);
    saveHistory();

    io.emit('history_update', history);
    io.emit('new_signal', newSignal);

    res.json({ success: true, signal: newSignal });
});

// Обновление статуса сигнала (выигрыш, проигрыш, возврат)
app.post('/api/status', (req, res) => {
    const { id, status } = req.body;
    const signal = history.find(s => s.id === id);
    
    if (signal) {
        signal.status = status;
        saveHistory();
        io.emit('history_update', history);
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Сигнал не найден' });
});

// Удаление сигнала из истории
app.delete('/api/signal/:id', (req, res) => {
    const { id } = req.params;
    history = history.filter(s => s.id !== id);
    saveHistory();
    io.emit('history_update', history);
    res.json({ success: true });
});

// --- АДМИНКА РАДАРА МАТЧЕЙ ---

// Добавить матч на Радар
app.post('/api/radar', (req, res) => {
    const { league, teams, time, oddsP1, oddsX, oddsP2, status } = req.body;

    const newMatch = {
        id: Date.now().toString(),
        league: league || '⚽ АПЛ',
        teams: teams || '',
        time: time || '',
        odds: { p1: oddsP1 || '1.00', x: oddsX || '1.00', p2: oddsP2 || '1.00' },
        status: status || '👀 На радаре', // 🔥 Возможен сигнал, 👀 На радаре, ⚡ Ждем составы
        votes: { p1: 0, x: 0, p2: 0 },
        voters: {} // userId -> 'p1'/'x'/'p2'
    };

    radarMatches.push(newMatch);
    saveRadar();
    io.emit('radar_update', radarMatches);

    res.json({ success: true, match: newMatch });
});

// Удалить матч из Радара
app.delete('/api/radar/:id', (req, res) => {
    const { id } = req.params;
    radarMatches = radarMatches.filter(m => m.id !== id);
    saveRadar();
    io.emit('radar_update', radarMatches);
    res.json({ success: true });
});

// Маршруты для страниц
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index_2.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin_2.html')));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));
