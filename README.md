# Buzz Tray

A [Buzz](https://github.com/block/buzz-app) plugin that puts a Buzz unread indicator in the Linux system tray. Buzz starts it when the app opens and stops it when the app closes or you disable the plugin.

![The Buzz bee in the GNOME top bar, with a red dot for an unread mention](docs/screenshots/tray.png)

## Icon states

![Plain bee, bee with a blue dot, bee with a red dot](docs/screenshots/states.png)

| Icon | Meaning |
|---|---|
| Plain bee | Nothing new in your team channels |
| Blue dot | New messages or thread activity in a team channel you haven't muted |
| Red dot | An unread mention of you in a team channel (muted channels included) |

Only **team channels you've joined** count (stream and forum channels). Solo chats, DMs, huddles, system and archived channels are ignored. The tray updates in real time: the plugin reads Buzz's own live unread state, the same data as the sidebar and Activity, so a dot clears as soon as you read the channel. The menu lists the channels, and clicking one opens it in Buzz.

## Requirements

- Linux with an AppIndicator-capable tray (GNOME needs the AppIndicator extension)
- Buzz Desktop running inside a [distrobox](https://distrobox.it/) container (default name `buzz`)
- On the host: `python3-gi` and `gir1.2-ayatanaappindicator3-0.1`

## Install

```sh
git clone https://github.com/raizal/buzz-tray.git
cd buzz-tray
./install.sh
```

Run `install.sh` on the host. It copies the scripts to `~/.local/bin` and the icons to `~/.local/share/buzz-tray/icons`, and links the launcher into `/usr/local/bin` inside the container, because Buzz's `PATH` doesn't include `~/.local/bin`. Then in Buzz, open **Settings → Plugins → Manage plugins → Add → Browse** and choose the cloned folder.

## How it works

- `plugin.js` runs inside Buzz. It subscribes to Buzz's unread service (`ctx.relay` → `session.unread`) for every joined team channel and, on each change, writes one JSON line with the tray state to the tray process's stdin. When you click a channel in the tray menu, the tray writes `{"open": "<channel id>"}` to stdout and the plugin opens that conversation.
- `buzz-tray-plugin` runs inside the container and uses `host-spawn` to start `buzz-tray` on the host, where the tray lives.
- `buzz-tray` only draws what it receives. It quits when its stdin closes or its launcher exits, and only one copy runs at a time. It saves the last state it received to `~/.cache/buzz-tray.state.json` for debugging.
- If the tray crashes, the plugin restarts it after 30 seconds. If you choose **Quit** from the tray menu, it stays off until Buzz restarts.

## Settings

`BUZZ_TRAY_CONTAINER` (default `buzz`) names the distrobox that runs Buzz, used by **Open Buzz**.
