# Captains for T3 Code

> **Unofficial.** Captains is an add-on for [T3 Code](https://github.com/pingdotgg/t3code). It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

A captain is a long-lived thread that runs a project for you. You talk to the captain. It keeps notes, hands work to subagents, checks their results, and reports back. The rest of T3 Code stays as it is.

![Three captains at the top of the sidebar. One has two workers running.](./images/captains.webp)

## Install

You need the T3 Code desktop app, [Git](https://git-scm.com), and [Node.js](https://nodejs.org) 26.

```sh
git clone https://github.com/sankalpaacharya/captains.git
cd captains
node install.mjs
```

The script downloads the official T3 Code source for your version, adds captains, and builds it in `~/.captains`. It does not change your T3 Code app.

Then, in T3 Code:

1. Open **View → Use Custom Frontend…**.
2. Paste the path that the script printed and choose **Trust and Use**.

On Windows and Linux, pass the version from **About T3 Code**: `node install.mjs <version>`.

## Use a captain

Choose **+** beside **Captains** in the sidebar. Pick a project and a name, then tell the captain what you want. To promote a thread you already have, choose **Make captain** from its menu.

<img src="./images/new-captain.webp" alt="The New captain dialog, with a face, name, project, and instructions" width="460">

- The captain gives each worker a brief. Workers that change files get their own worktree.
- Captains are told not to commit, push, or merge without your go. This is an instruction, not a lock. Use the permission mode to enforce limits.
- Say **bearings** for a summary of what is in flight, waiting on you, done, and next.
- Say **stow** to save what the conversation knows to the captain's notes.
- **Stop** on a captain also stops its workers.

Each captain keeps its notes in `~/.t3/captains/`. Don't store secrets there. The mobile apps list captains as regular threads.

## Update

After T3 Code updates, run this in the `captains` folder:

```sh
git pull
node install.mjs
```

If the new version is not supported yet, the script says so and stops. Use the bundled frontend until it is.

## Uninstall

Choose **View → Restore Bundled Frontend**, then delete `~/.captains`. Your threads stay. Captains become regular threads.

## How it is built

- `src/` holds the files that captains adds.
- `patches/` holds the edits to existing T3 Code files, one patch for each supported version.
- `install.mjs` puts them together.

## License

[MIT](./LICENSE). The patches contain lines of T3 Code source, copyright T3 Tools, Inc., under the same license. The license does not cover the T3 Code name and logos.

Captain faces use the [Avatar Illustration System](https://www.figma.com/community/file/829741575478342595) by Micah Lanier, remixed by [DiceBear](https://github.com/dicebear/dicebear), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
