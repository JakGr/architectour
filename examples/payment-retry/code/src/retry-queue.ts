import { JsonFile } from "./json-file.ts";

export interface RetryJob {
  orderId: string;
  amountCents: number;
}

/** First in, first out. */
export class RetryQueue {
  private readonly file: JsonFile<RetryJob[]>;

  constructor(path: string) {
    this.file = new JsonFile<RetryJob[]>(path, []);
  }

  enqueue(job: RetryJob): void {
    this.file.write([...this.file.read(), job]);
  }

  /** The oldest job. It stays in the queue until removeOldest() is called. */
  peek(): RetryJob | undefined {
    return this.file.read()[0];
  }

  removeOldest(): void {
    this.file.write(this.file.read().slice(1));
  }
}
