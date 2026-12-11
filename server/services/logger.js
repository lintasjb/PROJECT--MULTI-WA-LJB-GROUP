const MAX_LOGS = 500;

class AppLogger {
  constructor() {
    this.logs = [];
    this.io = null;
  }

  attachSocketIO(io) {
    this.io = io;
  }

  write(level, scope, message, meta = null) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      level,
      scope,
      message: String(message),
      meta: meta ?? undefined,
    };

    this.logs.push(entry);
    if (this.logs.length > MAX_LOGS) {
      this.logs.splice(0, this.logs.length - MAX_LOGS);
    }

    const line = `[${entry.timestamp}] [${level}] [${scope}] ${entry.message}${
      meta ? ' ' + safeStringify(meta) : ''
    }`;

    if (level === 'ERROR') {
      console.error(line);
    } else if (level === 'WARN') {
      console.warn(line);
    } else {
      console.log(line);
    }

    if (this.io) {
      this.io.emit('system:log', entry);
    }

    return entry;
  }

  info(scope, message, meta) {
    return this.write('INFO', scope, message, meta);
  }

  warn(scope, message, meta) {
    return this.write('WARN', scope, message, meta);
  }

  error(scope, message, meta) {
    return this.write('ERROR', scope, message, meta);
  }

  debug(scope, message, meta) {
    return this.write('DEBUG', scope, message, meta);
  }

  getRecent(limit = 200) {
    const safeLimit = Math.max(1, Math.min(MAX_LOGS, Number(limit) || 200));
    return this.logs.slice(-safeLimit).reverse();
  }
}

function safeStringify(obj) {
  try {
    return JSON.stringify(obj);
  } catch {
    return '[unserializable]';
  }
}

export const logger = new AppLogger();
