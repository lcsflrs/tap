const debugMode = process.argv.includes("--debug");

type DevProc = {
  name: string;
  cwd: string;
  script: string;
  inspectPort?: number;
};

const procs: DevProc[] = [
  { name: "order", cwd: "repos/order", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9229 },
  { name: "payment", cwd: "repos/payment", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9230 },
  { name: "inventory", cwd: "repos/inventory", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9231 },
  { name: "api-gateway", cwd: "repos/api-gateway", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9232 },
  { name: "realtime", cwd: "repos/realtime", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9233 },
  { name: "auth", cwd: "repos/auth", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9234 },
  { name: "partner", cwd: "repos/partner", script: debugMode ? "start:debug" : "start:dev", inspectPort: 9235 },
  { name: "webclient", cwd: "repos/webclient", script: "dev" },
];

const root = import.meta.dir + "/..";
const children: Array<ReturnType<typeof Bun.spawn>> = [];
let shuttingDown = false;

function prefixLines(name: string, stream: ReadableStream<Uint8Array>, isErr: boolean): void {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  void (async () => {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const out = line.length > 0 ? `[${name}] ${line}` : `[${name}]`;
        if (isErr) console.error(out);
        else console.log(out);
      }
    }
    if (buffer.length > 0) {
      const out = `[${name}] ${buffer}`;
      if (isErr) console.error(out);
      else console.log(out);
    }
  })();
}

function spawnProc(proc: DevProc): void {
  const env: Record<string, string> = { ...process.env };
  if (debugMode && proc.inspectPort !== undefined) {
    env.NODE_OPTIONS = `--inspect=0.0.0.0:${proc.inspectPort}`;
  }

  const child = Bun.spawn(["bun", "run", proc.script], {
    cwd: `${root}/${proc.cwd}`,
    env,
    stdout: "pipe",
    stderr: "pipe",
  });

  children.push(child);
  prefixLines(proc.name, child.stdout, false);
  prefixLines(proc.name, child.stderr, true);

  void child.exited.then((code) => {
    if (shuttingDown) return;
    const signal = code === 0 ? "exited cleanly" : `exited with code ${code}`;
    console.error(`[${proc.name}] ${signal} — stopping remaining processes`);
    void shutdown(code === 0 ? 0 : code ?? 1);
  });
}

async function shutdown(exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  await Promise.all(children.map((c) => c.exited.catch(() => 0)));
  process.exit(exitCode);
}

process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));

console.log(debugMode ? "Starting all services in debug mode..." : "Starting all services...");
for (const proc of procs) spawnProc(proc);
