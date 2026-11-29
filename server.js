const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*' }
});

// Раздаем статические файлы из текущей папки (html, win.mp4, loss.mp4 и т.д.)
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index_2.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin_2.html'));
});

// Хранилище сигналов и матчей Радара
let history = [];
let radarMatches = [];

function getCurrentTimeString() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

io.on('connection', (socket) => {
    // Отправляем актуальные данные новому подключению
    socket.emit('history_update', history);
    socket.emit('radar_update', radarMatches);

    // --- СИГНАЛЫ (ОРДИНАРЫ И ЭКСПРЕССЫ) ---
    socket.on('send_signal', (data) => {
        const newSignal = {
            id: String(Date.now()),
            type: data.type || 'single',
            match: data.match || '',
            bet: data.bet || (data.type === 'express' ? 'Экспресс' : ''),
            odds: data.odds || '',
            amount: data.amount || '',
            events: data.events || [],
            status: 'pending',
            time: getCurrentTimeString()
        };

        history.unshift(newSignal);
        io.emit('new_signal', newSignal);
        io.emit('history_update', history);
    });

    socket.on('update_status', ({ id, status }) => {
        const item = history.find(s => String(s.id) === String(id));
        if (item) {
            item.status = status;
            io.emit('history_update', history);
        }
    });

    socket.on('delete_signal', (id) => {
        history = history.filter(s => String(s.id) !== String(id));
        io.emit('history_update', history);
    });

    // --- МАТЧ-ЦЕНТР (РАДАР + ГОЛОСОВАНИЕ) ---
    socket.on('add_radar_match', (data) => {
        const newMatch = {
            id: Date.now(),
            league: data.league || 'АПЛ',
            sport: data.league === 'КХЛ' ? 'Хоккей' : 'Футбол',
            match: data.match || '',
            time: data.time || '20:00',
            status: data.status || 'radar',
            odds: {
                p1: data.p1 || '-',
                x: data.x || '-',
                p2: data.p2 || '-'
            },
            votes: { p1: 0, x: 0, p2: 0 }
        };
        radarMatches.unshift(newMatch);
        io.emit('radar_update', radarMatches);
    });

    socket.on('delete_radar_match', (id) => {
        radarMatches = radarMatches.filter(m => m.id !== id);
        io.emit('radar_update', radarMatches);
    });

    socket.on('vote_radar', ({ id, choice, prevChoice }) => {
        const item = radarMatches.find(m => m.id === id);
        if (!item) return;

        if (prevChoice && item.votes[prevChoice] > 0) {
            item.votes[prevChoice]--;
        }
        if (item.votes[choice] !== undefined) {
            item.votes[choice]++;
        }
        io.emit('radar_update', radarMatches);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
