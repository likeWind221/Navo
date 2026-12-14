import type { DetailResult } from "./index.js";

type Preview = (result: DetailResult) => void;
type Read = (signal: AbortSignal, publish: Preview) => Promise<DetailResult>;

interface Pending {
  controller: AbortController;
  listeners: Set<Preview>;
  result: Promise<DetailResult>;
  body?: DetailResult;
}

export function createDetailReads() {
  const pending = new Map<string, Pending>();

  return function subscribe(key: string, signal: AbortSignal, preview: Preview | undefined, read: Read) {
    signal.throwIfAborted();
    let current = pending.get(key);
    if (!current) {
      const controller = new AbortController();
      const listeners = new Set<Preview>();
      const result = Promise.resolve().then(() => read(controller.signal, body => {
        job.body = body;
        for (const notify of listeners) notify(body);
      })).finally(() => {
        if (pending.get(key) === job) pending.delete(key);
      });
      const job: Pending = { controller, listeners, result };
      pending.set(key, job);
      current = job;
    }

    const job = current;
    return new Promise<DetailResult>((resolve, reject) => {
      function notify(body: DetailResult) {
        try { preview?.(body); }
        catch (error) { detach(); reject(error); }
      }
      function detach() {
        signal.removeEventListener("abort", cancel);
        job.listeners.delete(notify);
        if (!job.listeners.size && pending.get(key) === job) {
          pending.delete(key);
          job.controller.abort();
        }
      }
      function cancel() {
        detach();
        reject(signal.reason);
      }
      signal.addEventListener("abort", cancel, { once: true });
      job.listeners.add(notify);
      job.result.then(resolve, reject).finally(detach);
      if (job.body) notify(job.body);
    });
  };
}
