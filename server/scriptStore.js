import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Server-authoritative storage for ALL player/AI-generated game code,
 * interactive 3D scripts, and multiplayer shared entity states.
 * The server bears 100% of models, images, and executable game code.
 */
export class ScriptCodeStore {
  constructor({ dataDir, port }) {
    this.scriptsDir = path.join(dataDir, `scripts-${port}`);
    fs.mkdirSync(this.scriptsDir, { recursive: true });
  }

  saveScript(entityId, { runtime = 'world3d', code = '', sharedState = {} }) {
    fs.mkdirSync(this.scriptsDir, { recursive: true });
    const ext = runtime === 'arcade-html' ? 'html' : 'js';
    const fileName = `${entityId}.${ext}`;
    const filePath = path.join(this.scriptsDir, fileName);
    fs.writeFileSync(filePath, String(code || ''), 'utf8');
    return {
      scriptId: entityId,
      runtime, // 'world3d' | 'arcade-html'
      codeUrl: `/scripts/${fileName}`,
      codeLength: Buffer.byteLength(String(code || ''), 'utf8'),
      sharedState: sharedState && typeof sharedState === 'object' ? sharedState : {},
      updatedAt: Date.now(),
    };
  }

  readScript(entityId, runtime = 'world3d') {
    const ext = runtime === 'arcade-html' ? 'html' : 'js';
    const filePath = path.join(this.scriptsDir, `${entityId}.${ext}`);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
    return '';
  }

  deleteScript(entityId) {
    for (const ext of ['js', 'html']) {
      const p = path.join(this.scriptsDir, `${entityId}.${ext}`);
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
  }

  getDirectory() {
    return this.scriptsDir;
  }

  generateId(prefix = 'ent') {
    return `${prefix}-${crypto.randomBytes(5).toString('hex')}`;
  }
}
