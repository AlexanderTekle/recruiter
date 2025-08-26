export class ValidationError extends Error {
  constructor(message, code = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export class ExtractionError extends Error {
  constructor(message, code = 'EXTRACTION_ERROR') {
    super(message);
    this.name = 'ExtractionError';
    this.code = code;
  }
}

export class LLMError extends Error {
  constructor(message, code = 'LLM_ERROR') {
    super(message);
    this.name = 'LLMError';
    this.code = code;
  }
}

export const formatError = (error) => {
  if (error.code) {
    return `[${error.code}] ${error.message}`;
  }
  return error.message;
};

export const formatExecutionTime = (ms) => {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

export const truncateText = (text, maxLength = 100) => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
};

export const isValidUrl = (string) => {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
};

export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.trim().replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ');
};

export const logWithTimestamp = (message, level = 'info') => {
  const timestamp = new Date().toISOString();
  const prefix = level === 'error' ? '❌' : level === 'warn' ? '⚠️' : 'ℹ️';
  console.log(`${prefix} [${timestamp}] ${message}`);
};