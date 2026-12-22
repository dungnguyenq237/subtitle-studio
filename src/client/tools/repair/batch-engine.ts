/**
 * Runs batch conversion jobs one at a time in src/workers/convert.worker.ts, falling back to main-thread
 * processing (yielding between files) when module Workers are unavailable or fail to start.
 */
import { pageData } from '../../lib/i18n';
import { runConvert, type ConvertRequest, type ConvertResponse } from './convert-job';

export class CancelledError extends Error {
  constructor() { super('cancelled'); this.name = 'CancelledError'; }
}

interface Pending { req: ConvertRequest; resolve: (r: ConvertResponse) => void; reject: (e: Error) => void }

const yieldToBrowser = () => new Promise<void>(resolve => setTimeout(resolve, 0));

async function onMainThread(req: ConvertRequest): Promise<ConvertResponse> {
  await yieldToBrowser();
  return runConvert(req);
}

export class BatchEngine {
  private worker: Worker | null = null;
  private pending: Pending | null = null;
  private fallback: boolean;

  constructor() {
    this.fallback = typeof Worker === 'undefined' || !pageData().workers?.convert;
  }

  /** True when jobs run on the main thread. */
  get usingFallback(): boolean { return this.fallback; }

  private ensureWorker(): Worker | null {
    if (this.fallback) return null;
    if (this.worker) return this.worker;
    try {
      const worker = new Worker(pageData().workers.convert, { type: 'module', name: 'convert' });
      worker.addEventListener('message', (event: MessageEvent<ConvertResponse>) => {
        const pending = this.pending;
        if (!pending || event.data?.id !== pending.req.id) return;
        this.pending = null;
        pending.resolve(event.data);
      });
      const fail = (event: Event) => {
        event.preventDefault?.();
        this.switchToFallback();
      };
      worker.addEventListener('error', fail);
      worker.addEventListener('messageerror', fail);
      this.worker = worker;
      return worker;
    } catch {
      this.fallback = true;
      return null;
    }
  }

  /** Worker failed to load or crashed: finish the in-flight job and all later jobs on the main thread. */
  private switchToFallback() {
    this.worker?.terminate();
    this.worker = null;
    this.fallback = true;
    const pending = this.pending;
    this.pending = null;
    if (pending) onMainThread(pending.req).then(pending.resolve, pending.reject);
  }

  convert(req: ConvertRequest): Promise<ConvertResponse> {
    const worker = this.ensureWorker();
    if (!worker) return onMainThread(req);
    return new Promise((resolve, reject) => {
      this.pending = { req, resolve, reject };
      worker.postMessage(req);
    });
  }

  /** Stop immediately: terminates the worker and rejects the in-flight job with CancelledError. */
  cancel(): void {
    this.worker?.terminate();
    this.worker = null;
    const pending = this.pending;
    this.pending = null;
    pending?.reject(new CancelledError());
  }
}
