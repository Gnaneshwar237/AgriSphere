class AgriVoiceAssistant {
  constructor() {
    this.isOpen = false;
    this.isListening = false;
    this.voiceReplyEnabled = true;
    this.currentLang = 'te'; // Default speech recognition to Indian multilingual (te-IN / en-IN fallback)
    this.lastTranscript = '';
    this.submittedThisTurn = false;
    this.history = [];
    this.recognition = null;
    this.currentAudio = null;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      this.recognition = new SR();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.lastTranscript = '';
        this.submittedThisTurn = false;
        this.setMicActive(true);
        const statusEl = document.getElementById('bot-voice-status');
        if (statusEl) {
          statusEl.style.display = 'block';
          statusEl.textContent = 'Listening... Speak now...';
        }
      };

      this.recognition.onresult = (e) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const transcript = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalTranscript += transcript;
          else interimTranscript += transcript;
        }
        const liveText = (finalTranscript || interimTranscript).trim();
        if (liveText) this.lastTranscript = liveText;

        const input = document.getElementById('bot-q');
        const statusEl = document.getElementById('bot-voice-status');
        if (input && liveText) input.value = liveText;
        if (statusEl && liveText) statusEl.textContent = `Heard: "${liveText}"`;

        if (finalTranscript.trim() && !this.submittedThisTurn) {
          this.submittedThisTurn = true;
          this.stopListening();
          this.ask(finalTranscript.trim());
        }
      };

      this.recognition.onerror = (e) => {
        // If en-IN missed native Telugu/Indian speech, auto-retry once with te-IN / hi-IN
        if (e.error === 'no-speech' && !this.retriedLocale) {
          this.retriedLocale = true;
          const alt = this.recognition.lang === 'en-IN' ? 'te-IN' : 'en-IN';
          try {
            this.recognition.lang = alt;
            this.recognition.start();
            return;
          } catch (err) {}
        }
        this.stopListening();
        const errorMap = {
          'not-allowed': 'Microphone blocked. Click the lock/site icon next to localhost:3000 in Chrome/Edge and Allow Microphone.',
          'no-speech': 'Could not hear speech—click the mic and speak a bit closer, or type your message.',
          'audio-capture': 'No microphone detected on your PC.',
          'network': 'Speech service unreachable. Please check your internet connection.'
        };
        if (e.error !== 'aborted') {
          this.appendMessage('assistant', errorMap[e.error] || `Voice error (${e.error}).`);
        }
      };

      this.recognition.onend = () => {
        const pending = this.lastTranscript.trim();
        this.stopListening();
        // Guarantee submission even if browser ended before setting isFinal
        if (pending && !this.submittedThisTurn) {
          this.submittedThisTurn = true;
          this.ask(pending);
        }
      };
    }

    this.render();
  }

  detectClientLang(text) {
    const t = String(text || '');
    if (/[\u0C00-\u0C7F]/.test(t)) return 'te';
    if (/[\u0B80-\u0BFF]/.test(t)) return 'ta';
    if (/[\u0C80-\u0CFF]/.test(t)) return 'kn';
    if (/[\u0D00-\u0D7F]/.test(t)) return 'ml';
    if (/[\u0980-\u09FF]/.test(t)) return 'bn';
    if (/[\u0A80-\u0AFF]/.test(t)) return 'gu';
    if (/[\u0A00-\u0A7F]/.test(t)) return 'pa';
    if (/[\u0B00-\u0B7F]/.test(t)) return 'or';
    if (/[\u0600-\u06FF]/.test(t)) return 'ur';
    if (/[\u0900-\u097F]/.test(t)) return /(आहे|नाही|माझ्या|शेत|काय|कसे|मराठी)/.test(t) ? 'mr' : 'hi';
    return this.currentLang || 'en';
  }

  stopAudio() {
    if (this.currentAudio) {
      try { this.currentAudio.pause(); } catch (e) {}
      this.currentAudio = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  unlockAudio() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const primer = new SpeechSynthesisUtterance('');
        primer.volume = 0;
        window.speechSynthesis.speak(primer);
      } catch (e) {}
    }
  }

  chunkText(text, maxLen = 175) {
    const clean = String(text || '')
      .replace(/[*#_`>•]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [];

    const sentences = clean.split(/(?<=[.!?।])\s+/);
    const chunks = [];
    let current = '';

    for (const s of sentences) {
      if ((current + ' ' + s).trim().length <= maxLen) {
        current = (current + ' ' + s).trim();
      } else {
        if (current) chunks.push(current);
        if (s.length <= maxLen) {
          current = s;
        } else {
          const words = s.split(' ');
          let part = '';
          for (const w of words) {
            if ((part + ' ' + w).trim().length <= maxLen) {
              part = (part + ' ' + w).trim();
            } else {
              if (part) chunks.push(part);
              part = w;
            }
          }
          current = part;
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  speakFallbackBrowser(cleanText, langCode) {
    if (!('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    const chosenVoice =
      voices.find(v => v.lang.toLowerCase() === `${langCode}-in`) ||
      voices.find(v => v.lang.toLowerCase().startsWith(langCode)) ||
      voices.find(v => v.lang.toLowerCase() === 'en-in') ||
      voices[0];

    const u = new SpeechSynthesisUtterance(cleanText);
    if (chosenVoice) {
      u.voice = chosenVoice;
      u.lang = chosenVoice.lang;
    } else {
      u.lang = `${langCode}-IN`;
    }
    u.rate = 1.08;
    window.speechSynthesis.speak(u);
  }

  async speakText(displayText, forcedLang = null) {
    if (!this.voiceReplyEnabled || !displayText) return;
    this.stopAudio();

    const langCode = forcedLang || this.detectClientLang(displayText);
    const chunks = this.chunkText(displayText, 175);
    if (!chunks.length) return;

    const audioPromises = chunks.map(chunk => {
      const url = `/api/v1/bot/tts?lang=${encodeURIComponent(langCode)}&text=${encodeURIComponent(chunk)}`;
      return fetch(url)
        .then(r => (r.ok ? r.blob() : null))
        .then(blob => (blob ? URL.createObjectURL(blob) : null))
        .catch(() => null);
    });

    const playNext = async (index) => {
      if (!this.voiceReplyEnabled || index >= chunks.length) return;
      const objectUrl = await audioPromises[index];
      if (!objectUrl) {
        this.speakFallbackBrowser(chunks.slice(index).join(' '), langCode);
        return;
      }

      const audio = new Audio(objectUrl);
      audio.playbackRate = 1.15;
      this.currentAudio = audio;

      audio.onended = () => {
        URL.revokeObjectURL(objectUrl);
        playNext(index + 1);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.speakFallbackBrowser(chunks.slice(index).join(' '), langCode);
      };
      audio.play().catch(() => {
        URL.revokeObjectURL(objectUrl);
        this.speakFallbackBrowser(chunks.slice(index).join(' '), langCode);
      });
    };

    playNext(0);
  }

  setMicActive(active) {
    const micBtn = document.getElementById('bot-mic');
    const statusEl = document.getElementById('bot-voice-status');
    if (micBtn) {
      micBtn.style.background = active ? '#dc2626' : '';
      micBtn.style.color = active ? '#ffffff' : '';
      micBtn.style.borderColor = active ? '#dc2626' : '';
      micBtn.innerHTML = active ? '<i class="fas fa-stop"></i>' : '<i class="fas fa-microphone"></i>';
    }
    if (!active && statusEl) {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
    }
  }

  stopListening() {
    this.isListening = false;
    this.setMicActive(false);
    try { if (this.recognition) this.recognition.stop(); } catch (e) {}
  }

  async toggleMic() {
    this.stopAudio();
    this.unlockAudio();
    if (!this.recognition) {
      this.appendMessage('assistant', 'Voice input requires Google Chrome or Microsoft Edge.');
      return;
    }
    if (this.isListening) {
      this.stopListening();
      return;
    }
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
      }
      this.retriedLocale = false;
      const localeMap = {
        en: 'en-IN', te: 'te-IN', hi: 'hi-IN', ta: 'ta-IN', kn: 'kn-IN',
        ml: 'ml-IN', mr: 'mr-IN', bn: 'bn-IN', gu: 'gu-IN', pa: 'pa-IN', or: 'or-IN', ur: 'ur-IN'
      };
      // Start with en-IN (which catches English & Indian terms) or currentLang if already detected
      this.recognition.lang = localeMap[this.currentLang] || 'en-IN';
      this.recognition.start();
    } catch (err) {
      this.stopListening();
      this.appendMessage('assistant', `Microphone error: ${err.message}`);
    }
  }

  render() {
    if (document.getElementById('agrisphere-bot')) return;
    const wrap = document.createElement('div');
    wrap.id = 'agrisphere-bot';
    wrap.innerHTML = `
      <button id="bot-fab" style="position:fixed; bottom:24px; right:24px; background:#1b4332; color:#fff; border:none; border-radius:999px; padding:13px 20px; font-weight:700; cursor:pointer; box-shadow:0 12px 28px rgba(27,67,50,0.28); z-index:99999; display:flex; align-items:center; gap:8px; font-family:inherit;">
        <i class="fas fa-comments"></i> Ask AgriBot
      </button>
      <div id="bot-panel" style="display:none; position:fixed; bottom:84px; right:24px; width:410px; max-width:calc(100vw - 32px); background:var(--surface, #ffffff); color:var(--ink, #14231b); border:1px solid var(--border-strong, #cbd5e1); border-radius:20px; box-shadow:0 24px 52px rgba(0,0,0,0.24); overflow:hidden; z-index:99999;">
        <div style="background:#1b4332; color:#fff; padding:14px 16px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong>AgriBot Live AI</strong>
            <div style="font-size:11px; color:#d8f3dc;">Speaks & Understands All Indian Languages</div>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button id="bot-speaker-toggle" style="background:rgba(255,255,255,0.18); border:none; color:#fff; font-size:12px; padding:5px 9px; border-radius:6px; cursor:pointer;">
              <i class="fas fa-volume-high"></i> Voice On
            </button>
            <button id="bot-clear" style="background:rgba(255,255,255,0.16); border:none; color:#fff; font-size:11px; padding:5px 8px; border-radius:6px; cursor:pointer;">Clear</button>
            <button id="bot-close" style="background:none; border:none; color:#fff; font-size:22px; cursor:pointer; line-height:1;">&times;</button>
          </div>
        </div>

        <div id="bot-messages" style="padding:14px; height:325px; overflow-y:auto; display:flex; flex-direction:column; gap:10px; font-size:13.5px;">
          <div style="align-self:flex-start; background:var(--surface-tint, #f4f7f5); border:1px solid var(--border, #e2e8f0); padding:10px 13px; border-radius:14px 14px 14px 4px; max-width:88%;">
            Namaste! I'm <strong>AgriBot</strong>. Speak or type in Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, or English—I'll understand automatically and reply in your language!
          </div>
        </div>

        <div id="bot-voice-status" style="display:none; padding:6px 14px; background:#fef2f2; color:#b91c1c; font-size:12px; font-weight:600; border-top:1px solid #fecaca;"></div>

        <div style="padding:10px 14px 14px; display:flex; gap:6px; align-items:center; border-top:1px solid var(--border, #e2e8f0);">
          <button id="bot-mic" class="btn btn-outline" style="padding:9px 12px;" title="Speak in any Indian language"><i class="fas fa-microphone"></i></button>
          <input id="bot-q" class="input-field" style="padding:8px 11px;" placeholder="Speak or type in any Indian language..." />
          <button id="bot-send" class="btn btn-primary" style="padding:9px 14px;"><i class="fas fa-paper-plane"></i></button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    document.getElementById('bot-fab').onclick = () => {
      this.unlockAudio();
      this.isOpen = !this.isOpen;
      document.getElementById('bot-panel').style.display = this.isOpen ? 'block' : 'none';
      if (this.isOpen) document.getElementById('bot-q').focus();
    };
    document.getElementById('bot-close').onclick = () => {
      this.stopListening();
      this.stopAudio();
      this.isOpen = false;
      document.getElementById('bot-panel').style.display = 'none';
    };
    document.getElementById('bot-speaker-toggle').onclick = (e) => {
      this.voiceReplyEnabled = !this.voiceReplyEnabled;
      if (!this.voiceReplyEnabled) this.stopAudio();
      e.currentTarget.innerHTML = this.voiceReplyEnabled
        ? '<i class="fas fa-volume-high"></i> Voice On'
        : '<i class="fas fa-volume-xmark"></i> Muted';
    };
    document.getElementById('bot-clear').onclick = () => {
      this.history = [];
      this.currentLang = 'te';
      this.stopAudio();
      document.getElementById('bot-messages').innerHTML = `
        <div style="align-self:flex-start; background:var(--surface-tint, #f4f7f5); border:1px solid var(--border, #e2e8f0); padding:10px 13px; border-radius:14px 14px 14px 4px; max-width:88%;">
          Chat cleared. Ask me anything in any Indian language!
        </div>`;
    };
    document.getElementById('bot-mic').onclick = () => this.toggleMic();
    document.getElementById('bot-send').onclick = () => { this.unlockAudio(); this.ask(); };
    document.getElementById('bot-q').onkeydown = (e) => { if (e.key === 'Enter') { this.unlockAudio(); this.ask(); } };
  }

  formatBubbleHTML(text) {
    return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
  }

  appendMessage(role, text) {
    const box = document.getElementById('bot-messages');
    const bubble = document.createElement('div');
    const isUser = role === 'user';
    bubble.style.alignSelf = isUser ? 'flex-end' : 'flex-start';
    bubble.style.background = isUser ? '#1b4332' : 'var(--surface-tint, #f4f7f5)';
    bubble.style.color = isUser ? '#ffffff' : 'var(--ink, #14231b)';
    bubble.style.border = isUser ? 'none' : '1px solid var(--border, #e2e8f0)';
    bubble.style.padding = '10px 13px';
    bubble.style.borderRadius = isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px';
    bubble.style.maxWidth = '88%';
    bubble.style.whiteSpace = 'pre-line';
    bubble.style.lineHeight = '1.52';
    bubble.innerHTML = this.formatBubbleHTML(text);
    box.appendChild(bubble);
    box.scrollTop = box.scrollHeight;
    return bubble;
  }

  async ask(overrideQ) {
    const input = document.getElementById('bot-q');
    const query = (overrideQ || input.value || '').trim();
    if (!query) return;
    if (!overrideQ) input.value = '';

    const instantLang = this.detectClientLang(query);
    if (instantLang) this.currentLang = instantLang;

    this.appendMessage('user', query);
    const typingEl = this.appendMessage('assistant', 'Thinking...');

    try {
      const res = await fetch('/api/v1/bot/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          last_lang: this.currentLang,
          history: this.history.slice(-8)
        })
      });
      const data = await res.json();

      if (data.detected_lang) {
        this.currentLang = data.detected_lang;
      }

      const reply = data.reply_text || 'I could not process that request right now.';

      typingEl.innerHTML = this.formatBubbleHTML(reply);
      const listenBtn = document.createElement('button');
      listenBtn.innerHTML = '<i class="fas fa-volume-up"></i> Listen';
      listenBtn.style.cssText = 'display:inline-flex; align-items:center; gap:5px; margin-top:8px; padding:3px 9px; font-size:11px; border-radius:6px; border:1px solid #cbd5e1; background:#ffffff; color:#14231b; cursor:pointer;';
      listenBtn.onclick = () => this.speakText(reply, this.currentLang);
      typingEl.appendChild(document.createElement('br'));
      typingEl.appendChild(listenBtn);

      this.history.push({ role: 'user', content: query });
      this.history.push({ role: 'assistant', content: reply });

      this.speakText(reply, this.currentLang);
    } catch (e) {
      typingEl.textContent = 'Connection error—please ensure the AgriSphere server is running.';
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { window.agriBot = new AgriVoiceAssistant(); });
} else {
  window.agriBot = new AgriVoiceAssistant();
}
