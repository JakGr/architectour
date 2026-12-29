import { existsSync, readFileSync, writeFileSync } from "node:fs";

/** A value stored in a JSON file, so that it survives a restart. */
export class JsonFile<T> {
  private readonly path: string;
  private readonly initial: T;

  constructor(path: string, initial: T) {
    this.path = path;
    this.initial = initial;
  }

  read(): T {
    return existsSync(this.path) ? (JSON.parse(readFileSync(this.path, "utf8")) as T) : this.initial;
  }

  write(value: T): void {
    writeFileSync(this.path, JSON.stringify(value, null, 2));
  }
}
