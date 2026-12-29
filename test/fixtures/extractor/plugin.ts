export type Plugin<Input> = {
  name: string;
  run: (input: Input) => void;
};
export type Level = "low" | "high";

/** Calls its plugin only through a replaceable type. */
export class Host<P extends Plugin<string>> {
  readonly #plugin: P;
  constructor(plugin: P) {
    this.#plugin = plugin;
  }
  start(): void {
    this.#plugin.run("start");
  }
}
export class Logger implements Plugin<string> {
  name = "logger";
  run(_: string): void {}
}
