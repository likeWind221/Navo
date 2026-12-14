type Preview<T> = (result: T) => void;
type Read<T> = (signal: AbortSignal, publish: Preview<T>) => Promise<T>;

interface Pending<T> {
  controller: AbortController;
  listeners: Set<Preview<T>>;
  result: Promise<T>;
  body?: T;
}

export function createReads<T>() {
  const pending = new Map<string, Pending<T>>();

  return function subscribe(key: string, signal: AbortSignal, preview: Preview<T> | undefined, read: Read<T>, onJoin?: () => void) {
    signal.throwIfAborted();
    let current = pending.get(key);
    if (!current) {
      const controller = new AbortController();
      const listeners = new Set<Preview<T>>();
      const result = read(controller.signal, body => {
        job.body = body;
        for (const notify of listeners) notify(body);
      }).finally(() => {
        if (pending.get(key) === job) pending.delete(key);
      });
      const job: Pending<T> = { controller, listeners, result };
      pending.set(key, job);
      current = job;
    } else onJoin?.();

    const job = current;
    return new Promise<T>((resolve, reject) => {
      function notify(body: T) {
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
