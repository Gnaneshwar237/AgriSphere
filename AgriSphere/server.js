const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// --- IN-MEMORY USERS & SESSIONS ---
const users = [
  {
    id: 1,
    fullname: 'Arjun Deshmukh',
    email: 'arjun@agrisphere.in',
    passwordHash: crypto.createHash('sha256').update('Agri@1234').digest('hex'),
    role: 'Farmer & FPO Lead',
    region: 'Nashik, Maharashtra'
  },
  {
    id: 2,
    fullname: 'Meera Nair',
    email: 'meera@greenfoods.in',
    passwordHash: crypto.createHash('sha256').update('Buyer@1234').digest('hex'),
    role: 'Enterprise Buyer',
    region: 'Chennai, Tamil Nadu'
  }
];
const sessions = {};

function hashPwd(pwd) {
  return crypto.createHash('sha256').update(String(pwd)).digest('hex');
}

app.post('/api/v1/auth/register', (req, res) => {
  const { fullname, email, password, role = 'Farmer', region = 'India' } = req.body || {};
  if (!fullname || !email || !password || password.length < 6) {
    return res.status(400).json({ status: 'error', message: 'Full name, valid email, and password (min 6 chars) are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (users.some(u => u.email === normalizedEmail)) {
    return res.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
  }
  const newUser = { id: users.length + 1, fullname: fullname.trim(), email: normalizedEmail, passwordHash: hashPwd(password), role, region };
  users.push(newUser);
  const token = crypto.randomBytes(24).toString('hex');
  sessions[token] = newUser.id;
  res.json({ status: 'success', token, user: { id: newUser.id, fullname: newUser.fullname, email: newUser.email, role: newUser.role, region: newUser.region } });
});

app.post('/api/v1/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = (email || '').trim().toLowerCase();
  const user = users.find(u => u.email === normalizedEmail && u.passwordHash === hashPwd(password || ''));
  if (!user) return res.status(401).json({ status: 'error', message: 'Invalid email or password.' });
  const token = crypto.randomBytes(24).toString('hex');
  sessions[token] = user.id;
  res.json({ status: 'success', token, user: { id: user.id, fullname: user.fullname, email: user.email, role: user.role, region: user.region } });
});

app.post('/api/v1/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (token && sessions[token]) delete sessions[token];
  res.json({ status: 'success', message: 'Signed out successfully.' });
});

app.use('/api/v1', (req, res, next) => {
  if (req.path.startsWith('/auth/') || req.path.startsWith('/traceability/generate-qr/')) return next();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !sessions[token]) return res.status(401).json({ status: 'error', message: 'Authentication required. Please sign in.' });
  req.userId = sessions[token];
  next();
});

// --- TELEMETRY, ANALYTICS & TRACEABILITY ---
app.get('/api/v1/telemetry/sensors', (req, res) => {
  res.json({
    status: 'success',
    updated_at: new Date().toLocaleTimeString('en-IN'),
    current: { soil_moisture: 77, temperature: 25, humidity: 62, light_lux: 871 },
    series: {
      labels: ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
      temperature: [21.5, 23.0, 24.8, 26.4, 27.1, 25.6, 24.2],
      soil_moisture: [74, 76, 78, 77, 75, 76, 77],
      light_lux: [210, 540, 810, 960, 920, 680, 310],
      humidity: [72, 68, 63, 58, 56, 60, 65]
    }
  });
});

app.get('/api/v1/analytics/overview', (req, res) => {
  res.json({
    status: 'success',
    activity: {
      items_sold: 45, items_purchased: 12, total_revenue: 125000,
      service_usage: { labels: ['Crop AI', 'Soil Lab', 'Cold Logistics', 'Marketplace'], values: [42, 24, 19, 15] },
      transactions: [
        { date: '2026-12-04', item: 'Organic Tomato (500 kg)', type: 'Sold', amount: '+₹15,000' },
        { date: '2026-12-02', item: 'Bio-Fertilizer Pack', type: 'Purchased', amount: '-₹2,000' }
      ]
    },
    pnl: {
      revenue: 458000, expenses: 350000, net_profit: 108000, transactions: 156,
      months: ['Sep 2026', 'Oct 2026', 'Nov 2026'],
      rev_series: [395000, 422000, 458000], exp_series: [310000, 332000, 350000], profit_series: [85000, 90000, 108000]
    },
    market_trends: {
      Wheat: { current: 2300, change: '+9.5%', trend: 'Increasing', labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'], prices: [2100, 2150, 2210, 2260, 2300] },
      Paddy: { current: 2480, change: '+4.2%', trend: 'Increasing', labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'], prices: [2380, 2400, 2430, 2455, 2480] },
      Tomato: { current: 2650, change: '+6.8%', trend: 'Increasing', labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'], prices: [2480, 2510, 2560, 2610, 2650] }
    }
  });
});

let warehouseStock = [
  { id: 1, sku: 'SEED-TOM-01', name: 'Arka Rakshak Tomato Seeds', category: 'Seeds', quantity: 145, unit: 'packets', reorder_point: 50, expiry: '2027-06-30', days_left: 206 },
  { id: 2, sku: 'BIO-NEEM-05', name: 'Cold-Pressed Neem Oil (10,000 PPM)', category: 'Bio-Inputs', quantity: 32, unit: 'litres', reorder_point: 40, expiry: '2026-12-24', days_left: 18 },
  { id: 3, sku: 'FERT-NPK-19', name: 'Water Soluble NPK 19:19:19', category: 'Fertilizers', quantity: 420, unit: 'kg', reorder_point: 150, expiry: '2027-03-15', days_left: 99 }
];
app.get('/api/v1/warehouse/stock', (req, res) => res.json({ status: 'success', data: warehouseStock }));
app.get('/api/v1/warehouse/expiring', (req, res) => res.json({ status: 'success', data: warehouseStock.filter(i => i.days_left <= 30).map(i => ({ item: i, days_left: i.days_left })) }));

let logisticsRoutes = [
  { id: 101, origin: 'Nashik FPO Cold Hub', destination: 'Mumbai Vashi APMC', weight: 1200, distance: 168, status: 'IN_TRANSIT', temp_c: '13.2°C', vehicle: 'MH-15-GT-4821' },
  { id: 102, origin: 'Srikakulam Rice Mill', destination: 'Chennai Koyambedu Hub', weight: 3400, distance: 780, status: 'PENDING', temp_c: '16.5°C', vehicle: 'AP-30-TX-7741' }
];
app.get('/api/v1/logistics-v2/fleet/stats', (req, res) => res.json({ status: 'success', data: { utilization: 50, active: 1, total: 2 } }));
app.get('/api/v1/logistics-v2/routes/active', (req, res) => res.json({ status: 'success', data: logisticsRoutes }));

// --- CONVERSATIONAL AGRIBOT ENDPOINT ---
function buildSmartAgronomyReply(payload) {
  const crop = payload.crop_type || 'Tomato';
  const raw = (payload.query || '').trim();
  const q = raw.toLowerCase();

  if (/(speak|talk|reply|chat)\s*(in\s*)?telugu/i.test(q) || /తెలుగులో/.test(raw)) {
    return {
      detected_lang: 'te',
      reply_text: `తప్పకుండా! ఇక నుండి నేను మీతో **తెలుగులోనే** మాట్లాడుతాను.\n\nప్రస్తుతం మీరు **${crop}** పంటను ఎంచుకున్నారు. మీ పొలంలో ఏమైనా సమస్యలు ఉన్నాయా? ఆకులు కాలిపోవడం, పూలు రాలడం, లేదా ఎరువుల గురించి అడగండి.`,
      speak_text: `Thappakunda! Ika nundi nenu meetho Telugulone maatlaaduthanu. Meeru ${crop} pantanu enchukunnaru. Mee polamlo emaina samasyalu unnaya?`
    };
  }
  if (/(speak|talk|reply|chat)\s*(in\s*)?hindi/i.test(q) || /हिंदी में/.test(raw)) {
    return {
      detected_lang: 'hi',
      reply_text: `ज़रूर! अब से मैं आपसे **हिंदी** में ही बात करूँगा।\n\nअभी आपने **${crop}** फसल चुनी है। अपनी फसल की समस्या या खाद के बारे में पूछें।`,
      speak_text: `Zaroor! Ab se main aapse Hindi mein baat karunga. Aapne ${crop} chuna hai.`
    };
  }
  if (/(speak|talk|reply|chat)\s*(in\s*)?english/i.test(q)) {
    return {
      detected_lang: 'en',
      reply_text: `Of course! I will speak with you in **English** from now on. You have **${crop}** selected—how can I help with your farm?`,
      speak_text: `Of course! I will speak with you in English from now on. How can I help with your farm?`
    };
  }

  const isTelugu = payload.language === 'te' || /[\u0C00-\u0C7F]/.test(raw);
  const isHindi = payload.language === 'hi' || /[\u0900-\u097F]/.test(raw);
  const activeLang = isTelugu ? 'te' : isHindi ? 'hi' : 'en';

  const isGreeting =
    /^(hi|hello|hey|namaste|namaskaram|vanakkam|can you hear me|are you there|good\s*(morning|afternoon|evening)|how are you|who are you|what can you do|help)[\s!?.]*$/i.test(raw) ||
    /(వినిపిస్తుందా|హలో|నమస్కారం|బాగున్నారా|ఎవరు మీరు)/.test(raw) ||
    /(सुनाई दे रहा|नमस्ते|हेलो|कैसे हो)/.test(raw);

  if (isGreeting) {
    if (isTelugu) {
      return {
        detected_lang: 'te',
        reply_text: `అవును, నాకు స్పష్టంగా వినిపిస్తోంది! నమస్కారం — నేను మీ **AgriBot** వ్యవసాయ సహాయకుడిని.\n\nమీరు **${crop}** పంటను ఎంచుకున్నారు. మీ పొలంలో ఏ సమస్య ఉందో చెప్పండి, నేను సహాయం చేస్తాను.`,
        speak_text: `Avunu, naaku spashtanga vinipisthondi! Namaskaram, nenu mee AgriBot sahayakudini. Meeru ${crop} enchukunnaru, mee samasya cheppandi.`
      };
    }
    return {
      detected_lang: activeLang,
      reply_text: `Yes, I can hear you clearly! Hello — I'm **AgriBot**, your AgriSphere assistant. You currently have **${crop}** selected. What would you like help with in your field?`,
      speak_text: `Yes, I can hear you clearly! Hello, I am AgriBot. You have ${crop} selected. How can I help you?`
    };
  }

  if (q.includes('fall') || q.includes('drop') || q.includes('flower') || /(పూలు|పూత|రాలి|రాలు|ఆకులు రాల)/.test(raw)) {
    if (isTelugu) {
      return {
        detected_lang: 'te',
        reply_text: `**${crop}** మొక్కకు వచ్చిన పూలు మరియు ఆకులు రాలిపోకుండా నివారణ చర్యలు:\n\n• **1. బోరాన్ & సూక్ష్మ పోషకాలు:** వెంటనే **Solubor బోరాన్ (1 g/L)** + **సూక్ష్మ పోషకాల మిశ్రమం (2 g/L)** కలిపి పిచికారీ చేయండి.\n• **2. ప్లానోఫిక్స్ (NAA):** పూత నిలబడటానికి **Planofix (0.25 ml/L)** పిచికారీ చేయండి.\n• **3. నీటి యాజమాన్యం:** పొలంలో నీరు నిలవకుండా ఉదయం వేళ తేలికపాటి తడి ఇవ్వండి.`,
        speak_text: `${crop} poolu mariyu aakulu raalipokunda, Solubor Boron 1 gram per liter mariyu Micronutrient mix 2 grams per liter kalipi pichikaari cheyandi.`
      };
    }
    return {
      detected_lang: activeLang,
      reply_text: `To stop **${crop}** flowers and leaves from dropping:\n• **Boron + Micronutrients:** Spray **Solubor Boron (1 g/L)** + **Micronutrient mix (2 g/L)**.\n• **Flower Retention:** Apply **Planofix (0.25 ml/L)**.\n• **Irrigation:** Give light, consistent morning irrigation.`,
      speak_text: `To stop ${crop} flowers and leaves from dropping, spray Solubor Boron 1 gram per liter with Micronutrient mix 2 grams per liter and maintain steady morning irrigation.`
    };
  }

  if (q.includes('burn') || q.includes('scorch') || q.includes('blight') || q.includes('spot') || /(కాలిపో|మాడిపో|మచ్చ|ఎండు)/.test(raw)) {
    if (isTelugu) {
      return {
        detected_lang: 'te',
        reply_text: `**${crop}** ఆకుల అంచులు కాలిపోవడం లేదా మచ్చలు రావడం ఆపడానికి:\n\n• **1. పొటాష్ పిచికారీ:** **Potassium Nitrate 13:0:45 (5 g/L)** పిచికారీ చేయండి.\n• **2. తెగులు నివారణ:** నల్లటి మచ్చలు ఉంటే **Mancozeb 75% WP (2.5 g/L)** ఉదయం లేదా సాయంత్రం పిచికారీ చేయండి.`,
        speak_text: `${crop} aakulu kaalipovadam aapataniki Potassium Nitrate 13 0 45, 5 grams per liter mariyu Mancozeb 2.5 grams per liter pichikaari cheyandi.`
      };
    }
    return {
      detected_lang: activeLang,
      reply_text: `For **${crop}** leaf scorching and spots:\n• **Potassium Spray:** Spray **Potassium Nitrate 13:0:45 (5 g/L)**.\n• **Fungicide:** If dark spots are visible, spray **Mancozeb 75% WP (2.5 g/L)** before 9 AM or after 4 PM.`,
      speak_text: `For ${crop} leaf scorching, spray Potassium Nitrate 13 0 45 at 5 grams per liter, and Mancozeb 2.5 grams per liter if dark spots are visible.`
    };
  }

  if (isTelugu) {
    return {
      detected_lang: 'te',
      reply_text: `మీరు అడిగిన **"${raw}"** గురించి **${crop}** పంటకు సూచనలు:\n• **సమతుల్య పోషకాలు:** **NPK 19:19:19 (5 g/L)** పిచికారీ చేయండి.\n• **రక్షణ:** **వేప నూనె (5 ml/L)** పిచికారీ చేయండి. ఆకుల రంగు లేదా మచ్చల గురించి చెబితే ఖచ్చితమైన మందు మోతాదు ఇస్తాను.`,
      speak_text: `Mee ${crop} pantaku NPK 19 19 19, 5 grams per liter mariyu vepa noone 5 ml per liter pichikaari cheyandi.`
    };
  }

  return {
    detected_lang: activeLang,
    reply_text: `Regarding **"${raw}"** for **${crop}**:\n• Apply foliar **NPK 19:19:19 (5 g/L)** and preventive **Neem Oil (5 ml/L)**.\nTell me specific leaf symptoms or ask any farming question for exact dosage!`,
    speak_text: `For your ${crop} crop, apply foliar NPK 19 19 19 at 5 grams per liter and preventive Neem Oil at 5 ml per liter.`
  };
}

app.post('/api/v1/bot/query', async (req, res) => {
  const payload = req.body || {};
  const baseReply = buildSmartAgronomyReply(payload);
  const activeLang = baseReply.detected_lang || payload.language || 'en';

  const result = {
    status: 'success',
    detected_lang: activeLang,
    engine: 'AgriBot Conversational AI',
    reply_text: baseReply.reply_text,
    speak_text: baseReply.speak_text
  };

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
    try {
      const targetLang = activeLang === 'te' ? 'Telugu (తెలుగు)' : activeLang === 'hi' ? 'Hindi (हिन्दी)' : 'English';
      const systemInstruction =
        `You are AgriBot, a warm, conversational Indian agronomy AI assistant (like ChatGPT or Gemini). ` +
        `Always reply directly and naturally in ${targetLang}. ` +
        `If the user asked you to switch languages ("Speak in Telugu"), confirm warmly in ${targetLang} and ask how you can help with their ${payload.crop_type || 'Tomato'} crop. ` +
        `Selected crop: ${payload.crop_type || 'Tomato'}. Reference: ${baseReply.reply_text}`;

      const contents = (payload.history || []).slice(-8).map(t => ({
        role: t.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(t.content || '') }]
      }));
      contents.push({ role: 'user', parts: [{ text: String(payload.query || '') }] });

      for (const modelName of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: systemInstruction }] }, contents })
          }
        );
        if (gRes.ok) {
          const gJson = await gRes.json();
          const liveText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (liveText && liveText.trim()) {
            result.reply_text = liveText.trim();
            if (activeLang === 'en') result.speak_text = liveText.trim();
            result.engine = `${modelName} Live AI`;
            break;
          }
        }
      }
    } catch (e) {}
  }

  res.json(result);
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log(`AgriSphere Enterprise Server running at http://localhost:${PORT}`);
});
