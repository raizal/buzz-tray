// Buzz tray: pushes Buzz's own live unread state for team channels to a
// system tray process over stdin, one JSON line per change.
//   red  = a mention of you in a team channel (muted ones included)
//   blue = new messages or thread activity in an unmuted team channel
// Solo chats, DMs, system channels, huddles and archived channels are ignored.
export const inject = ["host", "relay", "navigation"];

const TEAM_TYPES = new Set(["stream", "forum"]);

export function apply(ctx) {
  ctx.effect(() => {
    let stopped = false;
    let child = null;
    let retry = null;
    let pending = null;
    let lastLine = "";
    let session = null;
    let sessionStops = [];
    const channelStops = new Map();

    function isTeam(ch) {
      return TEAM_TYPES.has(ch.channelType) && !ch.archived && !ch.huddle && !ch.pending &&
        ch.viewerMembership?.joined !== false;
    }

    function compute() {
      const snap = ctx.relay.snapshot();
      if (snap.status !== "ready" && !snap.cached) return { state: "offline", red: [], blue: [] };
      const s = snap.session;
      const channels = s.channels.list().channels.filter(isTeam);
      const prefs = s.sidebarPreferences?.snapshot?.();
      const muted = new Set(prefs?.data?.muted ?? []);
      const team = new Map(channels.map((c) => [c.id, c]));
      const red = [];
      const blue = [];
      for (const ch of channels) {
        const u = s.unread.snapshot({ kind: "channel", channelId: ch.id });
        const row = u.row ?? u;
        const count = (row.observedCount ?? 0) + (u.row?.threadCount ?? 0);
        // Unread mentions only: top-level ones, plus thread replies whose newest unread mention is you.
        const act = s.unread.activity(ch.id);
        const actMentions = (act.mentions?.length ?? 0) + (act.items ?? []).filter((i) => i.mention).length;
        const mentions = Math.max(row.attentionCount ?? 0, actMentions);
        if (mentions > 0) red.push({ id: ch.id, name: ch.name, mentions, count });
        else if (count > 0 && !muted.has(ch.id)) blue.push({ id: ch.id, name: ch.name, count });
      }
      blue.sort((a, b) => b.count - a.count);
      return { state: red.length ? "red" : blue.length ? "blue" : "neutral", red, blue };
    }

    function push() {
      pending = null;
      if (stopped || !child) return;
      let line;
      try {
        line = JSON.stringify(compute());
      } catch (error) {
        line = JSON.stringify({ state: "error", error: String(error?.message ?? error).slice(0, 80), red: [], blue: [] });
      }
      if (line === lastLine) return;
      lastLine = line;
      child.write(line + "\n").catch(() => {});
    }

    function schedule() {
      if (!pending && !stopped) pending = setTimeout(push, 250);
    }

    function watchChannels() {
      if (!session) return;
      const ids = new Set(session.channels.list().channels.filter(isTeam).map((c) => c.id));
      for (const [id, stop] of channelStops) if (!ids.has(id)) { stop(); channelStops.delete(id); }
      for (const id of ids) {
        if (!channelStops.has(id)) {
          const a = session.unread.subscribe({ kind: "channel", channelId: id }, schedule);
          const b = session.unread.subscribeActivity(id, schedule);
          channelStops.set(id, () => { a(); b(); });
        }
      }
    }

    function unwatchSession() {
      for (const stop of sessionStops) stop();
      for (const stop of channelStops.values()) stop();
      sessionStops = [];
      channelStops.clear();
    }

    function onRelay() {
      const s = ctx.relay.snapshot().session;
      if (s !== session) {
        unwatchSession();
        session = s;
        if (s) {
          sessionStops.push(s.channels.subscribeList(() => { watchChannels(); schedule(); }));
          sessionStops.push(s.unread.subscribeInbox(schedule));
          if (s.sidebarPreferences?.subscribe) sessionStops.push(s.sidebarPreferences.subscribe(schedule));
          s.unread.ensure?.().catch(() => {});
          watchChannels();
        }
      }
      schedule();
    }

    function onTrayLine(chunk) {
      for (const raw of String(chunk).split("\n")) {
        if (!raw.trim()) continue;
        let msg;
        try { msg = JSON.parse(raw); } catch { continue; }
        if (msg.open) {
          const snap = ctx.relay.snapshot();
          ctx.navigation.open({
            version: 1, kind: "conversation", channelId: msg.open,
            scope: { viewer: snap.viewer, communityOrigin: snap.origin },
          }).catch((error) => console.warn("[buzz-tray] open", error));
        }
      }
    }

    async function start() {
      if (stopped || !ctx.host.spawn) return;
      try {
        child = await ctx.host.spawn("tray", { onStdout: onTrayLine, onStderr: () => {} });
        if (stopped) { await child.kill(); return; }
        lastLine = "";
        schedule();
        const code = await child.exited;
        child = null;
        // Exit 0 = Quit from the tray menu; anything else restarts after a pause.
        if (!stopped && code !== 0) retry = setTimeout(start, 30000);
      } catch (error) {
        console.warn("[buzz-tray]", error);
        child = null;
        if (!stopped) retry = setTimeout(start, 30000);
      }
    }

    const stopRelay = ctx.relay.subscribe(onRelay);
    onRelay();
    // Safety net in case a change slips past the subscriptions.
    const safety = setInterval(schedule, 60000);
    start();

    return () => {
      stopped = true;
      stopRelay();
      unwatchSession();
      clearInterval(safety);
      clearTimeout(retry);
      clearTimeout(pending);
      if (child) void child.kill();
    };
  });
}
