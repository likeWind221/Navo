import { EventEmitter } from "node:events";

export interface Events {}

type Close = () => void | Promise<void>;
type EventArguments<K extends keyof Events> = Parameters<Events[K]>;

export class Context {
  private readonly events = new EventEmitter();
  private readonly cleanup = new Set<Close>();
  private closing?: Promise<void>;

  on<K extends keyof Events>(event: K, listener: Events[K]): () => void {
    const receive = listener as (...args: EventArguments<K>) => void;
    this.events.on(event, receive);
    return () => { this.events.off(event, receive); };
  }

  emit<K extends keyof Events>(event: K, ...args: EventArguments<K>): void {
    this.events.emit(event, ...args);
  }

  async parallel<K extends keyof Events>(event: K, ...args: EventArguments<K>): Promise<void> {
    await Promise.all(this.events.listeners(event).map(async listener => {
      await (listener as (...args: EventArguments<K>) => unknown)(...args);
    }));
  }

  own(close: Close): () => Promise<void> {
    const dispose = async (): Promise<void> => {
      if (this.cleanup.delete(dispose)) await close();
    };
    this.cleanup.add(dispose);
    return dispose;
  }

  close(): Promise<void> {
    this.closing ??= this.closeServices();
    return this.closing;
  }

  private async closeServices(): Promise<void> {
    const failures: unknown[] = [];
    for (const close of [...this.cleanup].reverse()) {
      try {
        await close();
      } catch (error) {
        failures.push(error);
      }
    }
    this.events.removeAllListeners();
    if (failures.length > 0) throw new AggregateError(failures, "Could not close Discover services.");
  }
}
