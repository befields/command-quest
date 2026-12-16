# Command Quest: command facts, World 5 (Service Harbor)

This file lists every command form World 5 accepts. Each one was checked on 2026-12-16 against the documentation: systemctl(1) from systemd (man7.org and freedesktop.org), the dnf5 manual at dnf5.readthedocs.io, rpm(8) and sudo(8).

The read-only forms were also run for real on Fedora 45, in a scratch directory made with `mktemp -d`:

- `systemd 262 (262.2-1.fc45)` (`systemctl --version | head -1`)
- `dnf5 version 5.4.9.0` (`dnf --version | head -1`; `dnf` is `dnf5` on Fedora 41 and later)
- `RPM version 6.1.0`

Forms that change the system (`sudo systemctl start …`, `sudo dnf install …`) were not run on the build machine; they are checked against the manuals only.

Main sources:

- systemctl(1): https://man7.org/linux/man-pages/man1/systemctl.1.html and https://www.freedesktop.org/software/systemd/man/latest/systemctl.html
- dnf5 commands: `https://dnf5.readthedocs.io/en/latest/commands/<cmd>.8.html` (install, remove, list, info, search) and the changes page https://dnf5.readthedocs.io/en/latest/changes_from_dnf4.7.html
- rpm(8): https://man7.org/linux/man-pages/man8/rpm.8.html
- sudo(8): https://www.sudo.ws/docs/man/sudo.man/

## Man page lines (NAME)

| Command | NAME line, exact | Link |
| --- | --- | --- |
| systemctl | `systemctl - Control the systemd system and service manager` | https://man7.org/linux/man-pages/man1/systemctl.1.html#NAME |
| dnf | `dnf5 - DNF5 Package Management Utility` (the `dnf` command is dnf5; `man dnf` opens this page) | https://dnf5.readthedocs.io/en/latest/dnf5.8.html |
| rpm | `rpm - RPM Package Manager` | https://man7.org/linux/man-pages/man8/rpm.8.html#NAME |
| sudo | `sudo, sudoedit - execute a command as another user` (the page renders the dash as an em dash in a UTF-8 terminal) | https://www.sudo.ws/docs/man/sudo.man/ |

## systemctl

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `systemctl status UNIT` | Shows the unit's state: loaded (and whether enabled at boot), active or not, main PID. `.service` may be left off. | systemctl(1) #Unit Commands, `status` | yes (`systemctl status sshd` and `sshd.service`) |
| exit status of `status` | 0 active, 3 not active (inactive or failed), 4 no such unit. | systemctl(1) #EXIT STATUS (LSB table) | yes: 0, 3 for a disabled unit, 4 for a missing one |
| `--no-pager` (before or after the verb) | Don't pipe output into a pager. Options may come before or after the verb. | systemctl(1) #Options `--no-pager` | yes (`systemctl --no-pager status sshd.service`, `systemctl status --no-pager sshd`) |
| `systemctl is-active UNIT` | Prints `active`, `inactive` or `failed`; exits 0 only when active, otherwise 3. | systemctl(1) `is-active` | yes (inactive printed `inactive`, exit 3) |
| `systemctl is-enabled UNIT` | Prints `enabled`, `disabled`, …; exits 0 when enabled, 1 otherwise. | systemctl(1) `is-enabled` | yes (`disabled`, exit 1) |
| `systemctl is-failed UNIT` | Prints the state; exits 0 if failed, 1 otherwise. | systemctl(1) `is-failed`, #EXIT STATUS | yes (`inactive`, exit 1). Not used in a challenge. |
| `systemctl list-units --type=service`, `--type service` | Lists loaded units that are active (or failed, or have jobs); `--type` limits to services. | systemctl(1) `list-units`, `-t, --type=` | yes |
| `systemctl --type=service` | `list-units` is the default verb. | systemctl(1) `list-units` ("This is the default command") | yes |
| `systemctl --failed`, `list-units --failed`, `list-units --state=failed` | Lists failed units only. `--failed` is "equivalent to --state=failed". | systemctl(1) `--failed`, `--state=` | yes (all three print the same table) |
| `sudo systemctl start UNIT` | Starts the unit now. | systemctl(1) `start` | docs only |
| `sudo systemctl stop UNIT` | Stops the unit now; it still starts at boot if enabled. | systemctl(1) `stop` | docs only |
| `sudo systemctl restart UNIT` | Stops and starts; "If the units are not running yet, they will be started." | systemctl(1) `restart` | docs only |
| `sudo systemctl enable UNIT` | Creates the boot symlink (prints `Created symlink …`). Does not start it. | systemctl(1) `enable` | docs only |
| `sudo systemctl enable --now UNIT`, `enable UNIT --now`, `--now enable UNIT` | Also starts the unit. | systemctl(1) `--now` ("When used with enable, disable, … also start/stop … the units") | docs only |
| `sudo systemctl disable UNIT`, `disable --now UNIT` | Removes the boot symlink; with `--now` also stops it. | systemctl(1) `disable`, `--now` | docs only |
| without sudo | A change as a normal user asks polkit; in a non-interactive shell it fails with `Failed to start X.service: Interactive authentication required.` and nothing changes. | systemctl(1) `--no-ask-password` | yes (start as a normal user changed nothing) |
| `sudo -u root systemctl stop UNIT` | `-u root` is sudo's default user, so this is the same as plain sudo. | sudo(8) `-u user` | docs only |

## dnf (dnf5)

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `dnf search WORD...` | Searches names and summaries. "Matching is case-insensitive"; several words must all match (AND). | dnf5 search(8) #Description | yes (`dnf search JSON` and `dnf search json processor` find jq) |
| `dnf info PKG` | Shows Name, Version, Release, Architecture, Repository, Summary and more, installed or available. | dnf5 info(8) | yes |
| `dnf list PKG` | Lists the package under "Installed packages" or "Available packages". | dnf5 list(8) | yes |
| `dnf -q info PKG` | `-q` (quiet) leaves out the repository loading lines. | dnf5(8) #Options `-q, --quiet` | yes |
| `sudo dnf install -y PKG`, `install PKG -y`, `-y install PKG`, `--assumeyes` | Installs; `-y`/`--assumeyes` answers yes. Global options work before or after the command. | dnf5(8) `-y, --assumeyes`; dnf5 install(8) | partly: `dnf info bash -y` parses `-y` after the command; installing was not run |
| install without root | Fails, exit 1. | dnf5(8) | yes: `The requested operation requires superuser privileges. Please log in as a user with elevated rights, or use the "--assumeno" or "--downloadonly" options to run the command without modifying the system state.` |
| `sudo dnf remove -y PKG` (and the same option forms) | Removes the package. dnf5's only alias is `rm`. | dnf5 remove(8) | partly: `dnf --help` lists `remove` and `rm` |
| `dnf list --installed PKG` | Lists the package only if installed; exits 1 with `No matches found.` otherwise. | dnf5 list(8) `--installed` | yes |

### `dnf list installed` versus `dnf list --installed`

dnf5 does **not** accept `dnf list installed` as dnf4 did. The list(8) synopsis is `dnf5 list [options] [<package-spec-NI>...]`: every positional word is a package pattern, and the filters are options (`--installed`, `--available`, …). On Fedora 45 (dnf5 5.4.9):

- `dnf list installed bash` prints `No matches found for "installed".`, then lists bash, and exits 0.
- `dnf list installed` on its own prints `No matches found.` and exits 1.
- `dnf list --installed bash` lists bash, exit 0.

World 5 uses only `--installed`. The game now behaves like dnf5 here too.

## rpm

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `rpm -q PKG`, `rpm --query PKG` | Prints `name-version-release.arch`, exit 0; or `package PKG is not installed`, exit 1. | rpm(8) #QUERY OPTIONS | yes (both outcomes) |
| `rpm -qi PKG` | Package information (Name, Version, Release, …). Not installed: same message and exit 1. | rpm(8) `-i, --info` | yes |
| `rpm -ql PKG`, `-q -l`, `-lq`, `--query --list` | Lists the files the package installed. | rpm(8) `-l, --list` | yes (all four forms) |

## Differences from real Linux

The game now matches dnf5 (Fedora 45) on these, so they are no longer differences: `dnf list installed` treats `installed` as a package name; `dnf erase` fails (`Unknown argument "erase" for command "dnf5"`, exit 2) and `dnf rm` is the alias for `remove`; install and remove without root print dnf5's superuser message; `dnf search` needs every word to match; `name.arch` (`jq.x86_64`) works in `info`, `install`, `remove` and `list`; `dnf -q` hides the repository-loading lines; `dnf list` with no match prints `No matches found.`; installed rows show the repository (`fedora`); and `systemctl -t` is short for `--type`.

- **`dnf -q`** may still differ from dnf5 in the transaction table of `install` and `remove`.
- **`systemctl list-units`** in the game lists only services (there are no other units), so `systemctl list-units` without `--type` gives the same table. Real systemd also lists targets, sockets, mounts and more, and ends with a Legend block and a `Pass --all to see loaded but inactive units, too.` hint; the game has no Legend block.
- **`systemctl status` with no unit** shows the whole system's state on a real machine; the game asks for a service name.
- **`rpm -ql`, `rpm -qi`, `dnf info`** print a short, made-up subset of the real fields and files. Versions in the game's repository are made up.
- **Package versions and services:** installing a package in the game leaves its service inactive and disabled, as Fedora's presets do for httpd, nginx and mariadb.
- **Stopping a failed unit**: not used in a challenge, because whether `stop` alone clears the failed state (instead of `reset-failed`) is subtle; the boss stops an active service instead.

## How the game checks itself against this file

- `tests/content.test.ts` runs every accepted answer listed for every World 5 enemy through the judge, in the state the enemy is met in, and checks that common wrong answers lose.
- Every accepted answer was also run in the game's shell from a script (`Shell.fromSpec` with the level's files and system) and its output compared with the real Fedora output above for the read-only forms.
