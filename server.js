const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Твои доступы к облачному хранилищу JSONBin
const BIN_ID = '6ad3abcaffd5d1605373fc9c';
const MASTER_KEY = '$2a$10$W4IcAYWUgRSWshJcI/P2n.favya0zi28amoU4n.K4Rhrq4az8yXMW';
const BIN_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}`;

// Массивы для истории сигналов и матчей Радара
let signalsHistory = [];
let radarMatches = [];

// 1. Загрузка данных из облака при старте сервера
async function loadData() {
  try {
    const response = await fetch(BIN_URL, {
      headers: { 'X-Master-Key': MASTER_KEY }
    });
    if (response.ok) {
      const data = await response.json();
      signalsHistory = data.record.history || [];
      radarMatches = data.record.radarMatches || [];
      console.log(`✅ Загружено из облака! Сигналов: ${signalsHistory.length}, Радар: ${radarMatches.length}`);
    }
  } catch (err) {
    console.error('Ошибка при загрузке данных:', err);
  }
}

// 2. Сохранение всех изменений в облако
async function saveData() {
  try {
    await fetch(BIN_URL, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': MASTER_KEY
      },
      body: JSON.stringify({
        history: signalsHistory,
        radarMatches: radarMatches
      })
    });
    console.log('☁️ Изменения сохранены в облако.');
  } catch (err) {
    console.error('Ошибка при сохранении:', err);
  }
}

// Загружаем данные сразу при включении сервера
loadData();

io.on('connection', (socket) => {
  console.log('Подключен клиент:', socket.id);

  // Отправляем актуальные данные новому пользователю
  socket.emit('history_update', signalsHistory);
  socket.emit('radar_update', radarMatches);

  // --- СИГНАЛЫ (ОРДИНАРЫ И ЭКСПРЕССЫ) ---
  socket.on('send_signal', async (signalData) => {
    const newSignal = {
      id: Date.now().toString(),
      type: signalData.type || 'single',
      match: signalData.match || 'Экспресс',
      bet: signalData.bet || '-',
      odds: signalData.odds,
      events: signalData.events || [],
      amount: signalData.amount,
      status: 'pending',
      time: new Date().toLocaleString('ru-RU', {
        timeZone: 'Europe/Moscow',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })
    };

    signalsHistory.unshift(newSignal);
    if (signalsHistory.length > 100) signalsHistory.pop();

    io.emit('new_signal', newSignal);
    io.emit('history_update', signalsHistory);
    await saveData();
  });

  socket.on('update_status', async ({ id, status }) => {
    const signal = signalsHistory.find(s => String(s.id) === String(id));
    if (signal) {
      signal.status = status;
      io.emit('history_update', signalsHistory);
      await saveData();
    }
  });

  socket.on('delete_signal', async (id) => {
    signalsHistory = signalsHistory.filter(s => String(s.id) !== String(id));
    io.emit('history_update', signalsHistory);
    await saveData();
  });

  // --- МАТЧ-ЦЕНТР (РАДАР + ГОЛОСОВАНИЕ) ---
  socket.on('add_radar_match', async (data) => {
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
    await saveData();
  });

  socket.on('delete_radar_match', async (id) => {
    radarMatches = radarMatches.filter(m => m.id !== id);
    io.emit('radar_update', radarMatches);
    await saveData();
  });

  socket.on('vote_radar', async ({ id, choice, prevChoice }) => {
    const item = radarMatches.find(m => m.id === id);
    if (!item) return;

    if (prevChoice && item.votes[prevChoice] > 0) {
      item.votes[prevChoice]--;
    }
    if (item.votes[choice] !== undefined) {
      item.votes[choice]++;
    }

    io.emit('radar_update', radarMatches);
    await saveData();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
});
