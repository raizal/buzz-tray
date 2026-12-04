# Buzz Tray

A [Buzz](https://github.com/block/buzz-app) plugin that puts a Buzz unread indicator in the Linux system tray. Buzz starts it when the app opens and stops it when the app closes or you disable the plugin.

![The Buzz bee in the GNOME top bar, with a red dot for an unread mention](docs/screenshots/tray.png)

## Icon states

![Plain bee, bee with a blue dot, bee with a red dot](docs/screenshots/states.png)

| Icon | Meaning |
|---|---|
| Plain bee | Nothing new |
| Blue dot | New top-level messages in a channel you haven't muted |
| Red dot | An @mention, an unread DM, or unread messages in a starred channel |

The tray shows no number. Its menu lists the channels with unread messages, and has **Open Buzz**, **Refresh now** and **Quit**. It only reads from Buzz and never marks messages as read.

## Requirements

- Linux with an AppIndicator-capable tray (GNOME needs the AppIndicator extension)
- Buzz Desktop running inside a [distrobox](https://distrobox.it/) container (default name `buzz`), with the `buzz` CLI paired to the desktop app
- On the host: `python3-gi` and `gir1.2-ayatanaappindicator3-0.1`

## Install

```sh
git clone https://github.com/raizal/buzz-tray.git
cd buzz-tray
./install.sh
```

Run `install.sh` on the host. It copies the scripts to `~/.local/bin` and the icons to `~/.local/share/buzz-tray/icons`, and links the launcher into `/usr/local/bin` inside the container, because Buzz's `PATH` doesn't include `~/.local/bin`. Then in Buzz, open **Settings → Plugins → Manage plugins → Add → Browse** and choose the cloned folder.

## How it works

- `plugin.js` starts the `buzz-tray-plugin` process when the plugin activates and kills it on teardown. If the tray crashes, the plugin restarts it after 30 seconds. If you choose **Quit** from the tray menu, it stays off until Buzz restarts.
- `buzz-tray-plugin` runs inside the container and uses `host-spawn` to start `buzz-tray` on the host, where the tray lives.
- `buzz-tray` runs `buzz-tray-count` inside the container every 60 seconds and updates the icon and menu. It quits within about 5 seconds after its launcher exits, and only one copy runs at a time.
- `buzz-tray-count` counts unread messages from your synced read markers the way Buzz Desktop does: top-level messages per channel, plus mentions, DMs, stars and mutes.

## Settings

Set these environment variables for `buzz-tray`:

| Variable | Default | Meaning |
|---|---|---|
| `BUZZ_TRAY_CONTAINER` | `buzz` | The distrobox that runs Buzz |
| `BUZZ_TRAY_INTERVAL` | `60` | Seconds between checks |
| `BUZZ_TRAY_IGNORE` | | Comma-separated channel names to leave out |
