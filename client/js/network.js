export class OmniNetwork {
  constructor({ onMessage, onStatus }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.ws = null;
    this.baseUrl = window.location.origin;
    this.profile = this._loadProfile();
    this.currentWorldId = 'azure-valley';
    this._reconnectTimer = null;
    this._manualSwitch = false;
  }

  _loadProfile() {
    const prefixes = ['创世者', '先驱者', '造梦师', '晴空旅人', '极境行者'];
    const pickName = () => `${prefixes[Math.floor(Math.random() * prefixes.length)]}${Math.floor(100 + Math.random() * 899)}`;
    try {
      const saved = JSON.parse(localStorage.getItem('omnirealm_profile_v2') || 'null');
      if (saved && saved.playerId) {
        if (!saved.name || /^(绿洲玩家|万象旅者)/.test(saved.name)) {
          saved.name = pickName();
          localStorage.setItem('omnirealm_profile_v2', JSON.stringify(saved));
        }
        return saved;
      }
    } catch {
      // ignore
    }
    const colors = ['#0ea5e9', '#ff4d8d', '#f59e0b', '#10b981', '#8b5cf6', '#f97316'];
    const profile = {
      playerId: `p-${Math.random().toString(36).slice(2, 10)}`,
      name: pickName(),
      avatarColor: colors[Math.floor(Math.random() * colors.length)],
    };
    localStorage.setItem('omnirealm_profile_v2', JSON.stringify(profile));
    return profile;
  }

  saveProfile(patch) {
    this.profile = { ...this.profile, ...patch };
    localStorage.setItem('omnirealm_profile_v2', JSON.stringify(this.profile));
    return this.profile;
  }

  getWsUrl(httpBaseUrl) {
    const u = new URL(httpBaseUrl);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = '/ws';
    return u.toString();
  }

  connect(targetBaseUrl = this.baseUrl, worldId = this.currentWorldId, { fromCrossServer = false } = {}) {
    this._manualSwitch = true;
    clearTimeout(this._reconnectTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const prevUrl = this.baseUrl;
    this.baseUrl = targetBaseUrl.replace(/\/+$/, '');
    this.currentWorldId = worldId || 'azure-valley';
    this.onStatus('connecting', this.baseUrl);

    const wsUrl = this.getWsUrl(this.baseUrl);
    const ws = new WebSocket(wsUrl);
    this.ws = ws;
    this._manualSwitch = false;

    ws.addEventListener('open', () => {
      this.onStatus('online', this.baseUrl);
      this.send({
        type: 'join',
        playerId: this.profile.playerId,
        name: this.profile.name,
        avatarColor: this.profile.avatarColor,
        worldId: this.currentWorldId,
        fromCrossServer,
      });
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'server_closed_reject') {
          // Server is closed! Bounce cleanly back to previous server if cross-server jumping
          this.onMessage(msg);
          if (fromCrossServer && prevUrl && prevUrl !== this.baseUrl) {
            setTimeout(() => this.connect(prevUrl, 'azure-valley', { fromCrossServer: false }), 600);
          }
          return;
        }
        if (msg.world?.id) this.currentWorldId = msg.world.id;
        this.onMessage(msg);
      } catch {
        // ignore
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.onStatus('offline', this.baseUrl);
      if (!this._manualSwitch) {
        this._reconnectTimer = setTimeout(() => {
          this.connect(this.baseUrl, this.currentWorldId);
        }, 2500);
      }
    });

    ws.addEventListener('error', () => {
      this.onStatus('offline', this.baseUrl);
    });
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  async api(path, opts = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    return await res.json();
  }
}
