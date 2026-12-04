export const inject = ["host"];

export function apply(ctx) {
  ctx.effect(() => {
    let stopped = false;
    let child = null;
    let retry = null;

    async function start() {
      if (stopped || !ctx.host.spawn) return;
      try {
        child = await ctx.host.spawn("tray", { onStdout: () => {}, onStderr: () => {} });
        if (stopped) { await child.kill(); return; }
        const code = await child.exited;
        child = null;
        // Exit 0 = user chose Quit in the tray menu; anything else restarts after a pause.
        if (!stopped && code !== 0) retry = setTimeout(start, 30000);
      } catch (error) {
        console.warn("[buzz-tray]", error);
        if (!stopped) retry = setTimeout(start, 30000);
      }
    }

    start();
    return () => {
      stopped = true;
      clearTimeout(retry);
      if (child) void child.kill();
    };
  });
}
