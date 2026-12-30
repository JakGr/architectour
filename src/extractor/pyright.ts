import { spawn, type ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Counted from 0, columns in UTF-16 units. */
export interface Position {
  line: number;
  character: number;
}

export interface Location {
  /** Absolute path. */
  path: string;
  start: Position;
  end: Position;
}

interface Message {
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { message: string };
}

interface Pending {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}

/** Without any message for this long, Pyright is considered stuck. */
const MAX_SILENCE_MS = 60_000;

/**
 * Asks Pyright what a name in Python code refers to. Pyright runs as a child process and is
 * controlled through its standard input and output with the Language Server Protocol; it opens no port.
 */
export class Pyright {
  private readonly process: ChildProcess;
  private readonly home: string;
  private readonly pending = new Map<number, Pending>();
  private failure: Error | undefined;
  private received = Buffer.alloc(0);
  private lastId = 0;
  private timer: NodeJS.Timeout | undefined;

  private constructor() {
    this.home = dirname(createRequire(import.meta.url).resolve("pyright/package.json"));
    this.process = spawn(process.execPath, [join(this.home, "langserver.index.js"), "--stdio"], {
      cwd: this.home,
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    });
    this.process.stdout!.on("data", (data: Buffer) => this.receive(data));
    this.process.stdin!.on("error", (error) => this.fail(error));
    this.process.on("error", (error) => this.fail(error));
    this.process.on("exit", (code) => this.fail(new Error(`Pyright stopped unexpectedly (exit code ${code})`)));
  }

  static async start(root: string): Promise<Pyright> {
    const pyright = new Pyright();
    try {
      const uri = pathToFileURL(root).href;
      await pyright.request("initialize", {
        processId: process.pid,
        rootUri: uri,
        workspaceFolders: [{ uri, name: "project" }],
        capabilities: { workspace: { configuration: true, workspaceFolders: true } },
      });
      pyright.send({ method: "initialized", params: {} });
      return pyright;
    } catch (error) {
      pyright.stop();
      throw error;
    }
  }

  open(path: string, text: string): void {
    const textDocument = { uri: pathToFileURL(path).href, languageId: "python", version: 1, text };
    this.send({ method: "textDocument/didOpen", params: { textDocument } });
  }

  close(path: string): void {
    this.send({ method: "textDocument/didClose", params: { textDocument: { uri: pathToFileURL(path).href } } });
  }

  /** Where the name at this position is declared. Empty if Pyright does not know. */
  async definitions(path: string, position: Position): Promise<Location[]> {
    const params = { textDocument: { uri: pathToFileURL(path).href }, position };
    const result = (await this.request("textDocument/definition", params)) as
      | { uri: string; range: { start: Position; end: Position } }[]
      | null;
    return (result ?? [])
      .filter(({ uri }) => uri.startsWith("file:"))
      .map(({ uri, range }) => ({ path: fileURLToPath(uri), ...range }));
  }

  stop(): void {
    this.fail(new Error("Pyright was stopped"));
    this.process.kill();
  }

  private request(method: string, params: unknown): Promise<unknown> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      const id = ++this.lastId;
      this.pending.set(id, { resolve, reject });
      this.watch();
      this.send({ id, method, params });
    });
  }

  private send(message: Message): void {
    if (this.failure) return;
    const body = JSON.stringify({ jsonrpc: "2.0", ...message });
    this.process.stdin!.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  }

  private receive(data: Buffer): void {
    this.received = Buffer.concat([this.received, data]);
    for (;;) {
      const headerEnd = this.received.indexOf("\r\n\r\n");
      if (headerEnd < 0) break;
      const length = Number(/Content-Length: (\d+)/i.exec(this.received.toString("ascii", 0, headerEnd))?.[1]);
      if (Number.isNaN(length)) return this.fail(new Error("Pyright sent an invalid message"));
      const end = headerEnd + 4 + length;
      if (this.received.length < end) break;
      const body = this.received.toString("utf8", headerEnd + 4, end);
      this.received = this.received.subarray(end);
      this.handle(JSON.parse(body) as Message);
    }
    this.watch();
  }

  private handle(message: Message): void {
    if (message.method !== undefined) {
      // Notifications, such as log messages, have no ID and need no answer.
      if (message.id !== undefined) this.send({ id: message.id, result: this.answer(message) });
      return;
    }
    const pending = this.pending.get(message.id as number);
    this.pending.delete(message.id as number);
    if (message.error) pending?.reject(new Error(`Pyright: ${message.error.message}`));
    else pending?.resolve(message.result);
  }

  private answer({ method, params }: Message): unknown {
    if (method !== "workspace/configuration") return null;
    // Pyright would otherwise look for Python and run it. A path that does not exist prevents this,
    // so the analysis starts no other program and gives the same result on every machine.
    const python = { pythonPath: join(this.home, "no-python") };
    return (params as { items: { section?: string }[] }).items.map(({ section }) => (section === "python" ? python : {}));
  }

  private watch(): void {
    clearTimeout(this.timer);
    if (this.pending.size === 0 || this.failure) return;
    this.timer = setTimeout(() => {
      this.fail(new Error(`Pyright has not answered for ${MAX_SILENCE_MS / 1000} s`));
      this.process.kill();
    }, MAX_SILENCE_MS);
  }

  /** The first failure counts; later ones are only its consequences. */
  private fail(error: Error): void {
    this.failure ??= error;
    clearTimeout(this.timer);
    for (const { reject } of this.pending.values()) reject(this.failure);
    this.pending.clear();
  }
}
