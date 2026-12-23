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

// Хранилища
let signalsHistory = [];
let monthlyArchive = {};
let radarMatches = [];
let sportsNews = [];

// --- АВТО-ПАРСЕР НОВОСТЕЙ (GOOGLE NEWS RSS: ФУТБОЛ + КХЛ) ---
function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

function parseRssItems(xml, category) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xml)) !== null && items.length < 10) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    if (titleMatch && linkMatch) {
      const pubDate = dateMatch ? new Date(dateMatch[1].trim()) : new Date();
      const timeStr = isNaN(pubDate.getTime())
        ? ''
        : pubDate.toLocaleTimeString('ru-RU', {
            timeZone: 'Europe/Moscow',
            hour: '2-digit',
            minute: '2-digit'
          });

      items.push({
        title: decodeXmlEntities(titleMatch[1]),
        link: decodeXmlEntities(linkMatch[1]),
        category,
        time: timeStr,
        timestamp: isNaN(pubDate.getTime()) ? Date.now() : pubDate.getTime()
      });
    }
  }
  return items;
}

async function fetchSportsNews() {
  const feeds = [
    {
      url: 'https://news.google.com/rss/search?q=%D1%84%D1%83%D1%82%D0%B1%D0%BE%D0%BB+when:1d&hl=ru&gl=RU&ceid=RU:ru',
      category: 'Футбол'
    },
    {
      url: 'https://news.google.com/rss/search?q=%D0%9A%D0%A5%D0%9B+%D1%85%D0%BE%D0%BA%D0%BA%D0%B5%D0%B9+when:1d&hl=ru&gl=RU&ceid=RU:ru',
      category: 'КХЛ'
    }
  ];

  let collected = [];

  for (const feed of feeds) {
    try {
      const res = await fetch(feed.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      });
      if (res.ok) {
        const xml = await res.text();
        collected = collected.concat(parseRssItems(xml, feed.category));
      } else {
        console.error(`Ошибка RSS (${feed.category}): HTTP ${res.status}`);
      }
    } catch (err) {
      console.error(`Ошибка загрузки новостей (${feed.category}):`, err.message);
    }
  }

  if (collected.length > 0) {
    collected.sort((a, b) => b.timestamp - a.timestamp);
    sportsNews = collected.slice(0, 16);
    io.emit('news_update', sportsNews);
    console.log(`📰 Новости обновлены: ${sportsNews.length} шт.`);
  }
}

// --- РАБОТА С ДАТАМИ И АРХИВОМ МЕСЯЦЕВ ---
function getMoscowNow() {
  const mskStr = new Date().toLocaleString('en-US', { timeZone: 'Europe/Moscow' });
  const d = new Date(mskStr);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function parseSignalMonthYear(timeStr, fallbackYear) {
  const str = String(timeStr || '');
  const full = str.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (full) {
    return { month: parseInt(full[2], 10) - 1, year: parseInt(full[3], 10) };
  }
  const short = str.match(/(\d{1,2})\.(\d{1,2})/);
  if (short) {
    return { month: parseInt(short[2], 10) - 1, year: fallbackYear };
  }
  return getMoscowNow();
}

function archivePastMonths() {
  const now = getMoscowNow();
  const keptSignals = [];
  let archivedCount = 0;

  for (const item of signalsHistory) {
    const { year, month } = parseSignalMonthYear(item.time, now.year);
    const isPastMonth = year < now.year || (year === now.year && month < now.month);

    if (isPastMonth && item.status !== 'pending') {
      const key = `${year}-${String(month + 1).padStart(2, '0')}`;
      if (!monthlyArchive[key]) {
        monthlyArchive[key] = { profit: 0, staked: 0, wins: 0, losses: 0, refunds: 0 };
      }

      const amt = parseFloat(String(item.amount).replace(/[^\d.-]/g, ''));
      const kf = parseFloat(String(item.odds).replace(',', '.'));

      if (!isNaN(amt) && !isNaN(kf)) {
        monthlyArchive[key].staked += amt;
        if (item.status === 'win') {
          monthlyArchive[key].profit += (amt * kf) - amt;
          monthlyArchive[key].wins += 1;
        } else if (item.status === 'loss') {
          monthlyArchive[key].profit -= amt;
          monthlyArchive[key].losses += 1;
        } else if (item.status === 'refund') {
          monthlyArchive[key].refunds += 1;
        }
      }
      archivedCount++;
    } else {
      keptSignals.push(item);
    }
  }

  if (archivedCount > 0) {
    signalsHistory = keptSignals;
    console.log(`📦 В архив перенесено ставок: ${archivedCount}`);
    return true;
  }
  return false;
}

// --- JSONBIN ---
async function loadData() {
  try {
    const response = await fetch(BIN_URL, {
      headers: { 'X-Master-Key': MASTER_KEY }
    });
    if (response.ok) {
      const data = await response.json();
      signalsHistory = data.record.history || [];
      monthlyArchive = data.record.monthlyArchive || {};
      radarMatches = data.record.radarMatches || [];

      const changed = archivePastMonths();
      if (changed) {
        await saveData();
      }
      console.log(`✅ Загружено! Текущих сигналов: ${signalsHistory.length}, Архив месяцев: ${Object.keys(monthlyArchive).length}`);
    }
  } catch (err) {
    console.error('Ошибка при загрузке данных:', err);
  }
}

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
        monthlyArchive: monthlyArchive,
        radarMatches: radarMatches
      })
    });
    console.log('☁️ Изменения сохранены в облако.');
  } catch (err) {
    console.error('Ошибка при сохранении:', err);
  }
}

// Стартовая загрузка данных и новостей + автообновление новостей каждые 15 минут
loadData();
fetchSportsNews();
setInterval(fetchSportsNews, 15 * 60 * 1000);

io.on('connection', (socket) => {
  console.log('Подключен клиент:', socket.id);

  socket.emit('history_update', signalsHistory);
  socket.emit('archive_update', monthlyArchive);
  socket.emit('radar_update', radarMatches);
  socket.emit('news_update', sportsNews);

  // --- СИГНАЛЫ ---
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
    archivePastMonths();

    io.emit('new_signal', newSignal);
    io.emit('history_update', signalsHistory);
    io.emit('archive_update', monthlyArchive);
    await saveData();
  });

  socket.on('update_status', async ({ id, status }) => {
    const signal = signalsHistory.find(s => String(s.id) === String(id));
    if (signal) {
      signal.status = status;
      archivePastMonths();
      io.emit('history_update', signalsHistory);
      io.emit('archive_update', monthlyArchive);
      await saveData();
    }
  });

  socket.on('delete_signal', async (id) => {
    signalsHistory = signalsHistory.filter(s => String(s.id) !== String(id));
    io.emit('history_update', signalsHistory);
    await saveData();
  });

  // --- РАДАР (оставлено для совместимости с админкой) ---
  socket.on('add_radar_match', async (data) => {
    const newMatch = {
      id: Date.now(),
      league: data.league || 'АПЛ',
      sport: data.league === 'КХЛ' ? 'Хоккей' : 'Футбол',
      match: data.match || '',
      time: data.time || '20:00',
      status: data.status || 'radar',
      odds: { p1: data.p1 || '-', x: data.x || '-', p2: data.p2 || '-' },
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
    if (prevChoice && item.votes[prevChoice] > 0) item.votes[prevChoice]--;
    if (item.votes[choice] !== undefined) item.votes[choice]++;
    io.emit('radar_update', radarMatches);
    await saveData();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
});
