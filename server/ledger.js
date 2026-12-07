import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const INITIAL_BALANCE = 1000;

export class FederationLedger {
  constructor({ dataDir, port, nodeName, ledgerUrl }) {
    this.dataDir = dataDir;
    this.port = port;
    this.nodeName = nodeName;
    this.remoteLedgerUrl = ledgerUrl ? ledgerUrl.replace(/\/+$/, '') : null;
    this.filePath = path.join(dataDir, `ledger-${port}.json`);
    this.state = {
      accounts: {},
      transactions: [],
    };
    this._load();
  }

  _load() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (raw && typeof raw === 'object') {
          this.state.accounts = raw.accounts || {};
          this.state.transactions = Array.isArray(raw.transactions) ? raw.transactions : [];
        }
      } catch (err) {
        console.warn('[Ledger] Failed to read ledger file, starting fresh:', err.message);
      }
    }
  }

  _save() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    // Keep last 300 transactions locally
    if (this.state.transactions.length > 300) {
      this.state.transactions = this.state.transactions.slice(-300);
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf8');
  }

  isFederatedChild() {
    return Boolean(this.remoteLedgerUrl);
  }

  async _remote(endpoint, method = 'GET', body = null) {
    if (!this.remoteLedgerUrl) return null;
    try {
      const res = await fetch(`${this.remoteLedgerUrl}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn(`[Ledger] Remote ledger unreachable (${this.remoteLedgerUrl}${endpoint}), using local fallback:`, err.message);
      return null;
    }
  }

  _ensureLocalAccount(playerId, name = '漫游者') {
    if (!this.state.accounts[playerId]) {
      this.state.accounts[playerId] = {
        playerId,
        name,
        balance: INITIAL_BALANCE,
        createdAt: Date.now(),
        totalEarned: INITIAL_BALANCE,
        totalSpent: 0,
      };
      this.state.transactions.push({
        txId: crypto.randomUUID().slice(0, 12),
        type: 'genesis',
        from: 'OMNI_TREASURY',
        to: playerId,
        amount: INITIAL_BALANCE,
        memo: '欢迎加入 MasterWorld · 掌握世界 · 初始统一金币',
        nodeName: this.nodeName,
        timestamp: Date.now(),
      });
      this._save();
    } else if (name && this.state.accounts[playerId].name !== name) {
      this.state.accounts[playerId].name = name;
      this._save();
    }
    return this.state.accounts[playerId];
  }

  async ensureAccount(playerId, name) {
    if (this.isFederatedChild()) {
      const remote = await this._remote('/api/ledger/ensure', 'POST', { playerId, name });
      if (remote && remote.account) {
        this.state.accounts[playerId] = remote.account;
        return remote.account;
      }
    }
    return this._ensureLocalAccount(playerId, name);
  }

  async getAccount(playerId, name) {
    if (this.isFederatedChild()) {
      const remote = await this._remote(`/api/ledger/account/${encodeURIComponent(playerId)}`);
      if (remote && remote.account) {
        this.state.accounts[playerId] = remote.account;
        return remote.account;
      }
    }
    return this._ensureLocalAccount(playerId, name);
  }

  async getHistory(playerId, limit = 30) {
    if (this.isFederatedChild()) {
      const remote = await this._remote(`/api/ledger/history/${encodeURIComponent(playerId)}?limit=${limit}`);
      if (remote && Array.isArray(remote.transactions)) {
        return remote.transactions;
      }
    }
    return this.state.transactions
      .filter((tx) => tx.from === playerId || tx.to === playerId)
      .slice(-limit)
      .reverse();
  }

  async getLeaderboard(limit = 10) {
    if (this.isFederatedChild()) {
      const remote = await this._remote(`/api/ledger/leaderboard?limit=${limit}`);
      if (remote && Array.isArray(remote.leaderboard)) {
        return remote.leaderboard;
      }
    }
    return Object.values(this.state.accounts)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, limit)
      .map((a) => ({ playerId: a.playerId, name: a.name, balance: a.balance }));
  }

  async charge(playerId, amount, memo, worldId = 'oasis-hub') {
    amount = Math.max(0, Math.round(amount));
    if (this.isFederatedChild()) {
      const remote = await this._remote('/api/ledger/charge', 'POST', {
        playerId,
        amount,
        memo,
        worldId,
        nodeName: this.nodeName,
      });
      if (remote) return remote;
    }
    const acc = this._ensureLocalAccount(playerId);
    if (acc.balance < amount) {
      return { ok: false, error: `余额不足（需要 ${amount} ◈，当前 ${acc.balance} ◈）`, balance: acc.balance };
    }
    acc.balance -= amount;
    acc.totalSpent = (acc.totalSpent || 0) + amount;
    const tx = {
      txId: crypto.randomUUID().slice(0, 12),
      type: 'mint',
      from: playerId,
      to: 'OMNI_TREASURY',
      amount,
      memo,
      worldId,
      nodeName: this.nodeName,
      timestamp: Date.now(),
    };
    this.state.transactions.push(tx);
    this._save();
    return { ok: true, balance: acc.balance, tx };
  }

  async reward(playerId, amount, memo, worldId = 'oasis-hub') {
    amount = Math.max(0, Math.round(amount));
    if (this.isFederatedChild()) {
      const remote = await this._remote('/api/ledger/reward', 'POST', {
        playerId,
        amount,
        memo,
        worldId,
        nodeName: this.nodeName,
      });
      if (remote) return remote;
    }
    const acc = this._ensureLocalAccount(playerId);
    acc.balance += amount;
    acc.totalEarned = (acc.totalEarned || 0) + amount;
    const tx = {
      txId: crypto.randomUUID().slice(0, 12),
      type: 'reward',
      from: 'OMNI_TREASURY',
      to: playerId,
      amount,
      memo,
      worldId,
      nodeName: this.nodeName,
      timestamp: Date.now(),
    };
    this.state.transactions.push(tx);
    this._save();
    return { ok: true, balance: acc.balance, tx };
  }

  async transfer(fromId, toId, amount, memo, worldId = 'oasis-hub') {
    amount = Math.max(1, Math.round(amount));
    if (fromId === toId) {
      return { ok: false, error: '不能给自己转账' };
    }
    if (this.isFederatedChild()) {
      const remote = await this._remote('/api/ledger/transfer', 'POST', {
        fromId,
        toId,
        amount,
        memo,
        worldId,
        nodeName: this.nodeName,
      });
      if (remote) return remote;
    }
    const fromAcc = this._ensureLocalAccount(fromId);
    const toAcc = this._ensureLocalAccount(toId);
    if (fromAcc.balance < amount) {
      return { ok: false, error: `余额不足（需要 ${amount} ◈，当前 ${fromAcc.balance} ◈）`, balance: fromAcc.balance };
    }
    fromAcc.balance -= amount;
    fromAcc.totalSpent = (fromAcc.totalSpent || 0) + amount;
    toAcc.balance += amount;
    toAcc.totalEarned = (toAcc.totalEarned || 0) + amount;
    const tx = {
      txId: crypto.randomUUID().slice(0, 12),
      type: 'transfer',
      from: fromId,
      to: toId,
      amount,
      memo,
      worldId,
      nodeName: this.nodeName,
      timestamp: Date.now(),
    };
    this.state.transactions.push(tx);
    this._save();
    return { ok: true, fromBalance: fromAcc.balance, toBalance: toAcc.balance, tx };
  }
}
