/**
 * In-memory deduplication & concurrency guard to prevent duplicate lead rows
 * caused by double clicks, network retries, or rapid repeated submissions.
 */
export class DuplicateGuard {
  constructor({ idempotencyTtlMs = 10 * 60 * 1000, fingerprintTtlMs = 2 * 60 * 1000 } = {}) {
    this.idempotencyTtlMs = idempotencyTtlMs;
    this.fingerprintTtlMs = fingerprintTtlMs;
    this.completedByKey = new Map();
    this.completedByFingerprint = new Map();
    this.inFlight = new Set();
  }

  prune(now = Date.now()) {
    for (const [key, entry] of this.completedByKey.entries()) {
      if (now - entry.createdAt > this.idempotencyTtlMs) {
        this.completedByKey.delete(key);
      }
    }
    for (const [fp, entry] of this.completedByFingerprint.entries()) {
      if (now - entry.createdAt > this.fingerprintTtlMs) {
        this.completedByFingerprint.delete(fp);
      }
    }
  }

  buildFingerprint(data) {
    return `${data.whatsappDigits}|${data.email}`;
  }

  check(data) {
    const now = Date.now();
    this.prune(now);

    const fp = this.buildFingerprint(data);

    if (data.idempotencyKey && this.inFlight.has(`key:${data.idempotencyKey}`)) {
      return { status: 'in_flight' };
    }
    if (this.inFlight.has(`fp:${fp}`)) {
      return { status: 'in_flight' };
    }

    if (data.idempotencyKey && this.completedByKey.has(data.idempotencyKey)) {
      return {
        status: 'duplicate_key',
        previous: this.completedByKey.get(data.idempotencyKey).result,
      };
    }

    if (this.completedByFingerprint.has(fp)) {
      return {
        status: 'duplicate_recent',
        previous: this.completedByFingerprint.get(fp).result,
      };
    }

    return { status: 'ok', fp };
  }

  acquire(data) {
    const fp = this.buildFingerprint(data);
    if (data.idempotencyKey) {
      this.inFlight.add(`key:${data.idempotencyKey}`);
    }
    this.inFlight.add(`fp:${fp}`);
  }

  markCompleted(data, result) {
    const now = Date.now();
    const fp = this.buildFingerprint(data);
    if (data.idempotencyKey) {
      this.completedByKey.set(data.idempotencyKey, { createdAt: now, result });
    }
    this.completedByFingerprint.set(fp, { createdAt: now, result });
  }

  release(data) {
    const fp = this.buildFingerprint(data);
    if (data.idempotencyKey) {
      this.inFlight.delete(`key:${data.idempotencyKey}`);
    }
    this.inFlight.delete(`fp:${fp}`);
  }
}
