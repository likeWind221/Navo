export class Operations {
  private readonly running = new Map<string, AbortController>();

  start(id: string, work: (signal: AbortSignal) => Promise<void>): boolean {
    if (this.running.has(id)) return false;
    const controller = new AbortController();
    this.running.set(id, controller);
    void work(controller.signal).finally(() => { this.running.delete(id); });
    return true;
  }

  cancel(id: string): void {
    this.running.get(id)?.abort();
  }
}

export class Updates<T> {
  private readonly listeners = new Set<(event: T) => void>();

  subscribe = (listener: (event: T) => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  publish(event: T): void {
    for (const listener of this.listeners) listener(event);
  }
}
