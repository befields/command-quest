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
| dnf | `dnf5 - DNF5 Package Management Utility` (the `dnf` command is dnf5; `man dnf` opens this page). Red Hat edition (RHEL 10, DNF 4): `dnf - DNF Command Reference` | https://dnf5.readthedocs.io/en/latest/dnf5.8.html; DNF 4: `doc/conf.py.in` in github.com/rpm-software-management/dnf |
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
| without sudo | A change as a normal user goes to polkit. In a terminal, polkit may ask for an administrator's password (systemctl asks unless `--no-ask-password` is given); with no way to ask, as in a script, it fails with `Failed to start X.service: Interactive authentication required.` and nothing changes. The game shows the second case and says so in its hint and in the explanation after the kill; it never claims sudo is the only way. | systemctl(1) `--no-ask-password` ("Do not query the user for authentication for privileged operations") | yes (start as a normal user from a non-interactive shell changed nothing) |
| `sudo -u root systemctl stop UNIT` | `-u root` is sudo's default user, so this is the same as plain sudo. | sudo(8) `-u user` | docs only |

## dnf (dnf5)

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `dnf search WORD...` | Searches names and summaries. "Matching is case-insensitive"; several words must all match (AND). | dnf5 search(8) #Description | yes (`dnf search JSON` and `dnf search json processor` find jq). The challenge accepts `dnf search json`, `JSON` and `'json'`, not several words: on RHEL's DNF 4 the section banner names the words searched, so a two-word search prints a different banner from the one-word search the goal compares against. |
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

## The Red Hat edition: RHEL 10 and DNF 4

In the Red Hat edition (`command-quest.html`) World 5's machine is RHEL 10, so `dnf` behaves like DNF 4, the version RHEL 10 ships; the general edition keeps Fedora 45 and dnf5 (above). The commands the player types are the same in both, and every accepted answer wins in both (`tests/content.test.ts` runs them on Fedora, `tests/learning.test.ts` checks the DNF 4 output). Checked on 2026-12-16.

Sources:

- RHEL 10 uses DNF 4: docs.redhat.com, Red Hat Enterprise Linux 10, "Notable changes to DNF" (`/red_hat_enterprise_linux/10/` → `plan-notable_changes_to_dnf`; it describes changes within DNF 4, such as dnf-plugins-core 4.7.0 and modularity being deprecated).
- The commands: docs.redhat.com, RHEL 10, Administer: "Search for software packages" (`dnf search <term>`, `--all`), "Install software packages" (`# dnf install <package_name>`), "Install, upgrade, and remove packages to provision and maintain your system", and "Start and stop a systemd unit" (needs administrator privileges).
- The exact messages: the DNF 4 source (github.com/rpm-software-management/dnf, `dnf/cli/`): `No match for argument: %s`, `Unable to find a match`, `Is this ok [y/N]: `, `Installing:` / `Removing:`, `Transaction Summary`, `Nothing to do.`; the man page title from `doc/conf.py.in` (`dnf - DNF Command Reference`).
- A real DNF 4 run: `dnf 4.14.0` in the UBI 9 image (`registry.access.redhat.com/ubi9/ubi`, run with `--network=none`, so no repositories), which printed:
  - install as a normal user: `Error: This command has to be run with superuser privileges (under the root user on most systems).`, exit 1;
  - remove of a package that is not there: `No match for argument: cowsay`, `No packages marked for removal.`, `Dependencies resolved.`, `Nothing to do.`, `Complete!`, exit 0;
  - remove of an installed package: `Dependencies resolved.`, a line of `=`, the header ` Package  Arch  Version  Repository  Size`, `Removing:`, one row per package, `Transaction Summary`, `Remove  1 Package`;
  - `dnf list installed bash` (DNF 4 takes `installed` as a word, unlike dnf5) and `dnf list --installed bash`: `Installed Packages`, then `bash.x86_64   5.1.8-9.el9   @rhel-9-for-x86_64-baseos-rpms`; no match: `Error: No matching Packages to list`, exit 1;
  - `dnf info bash`: `Installed Packages`, then `Name         : bash` and the other fields padded to one column (Version, Release, Architecture, Size, Source, Repository, From repo, Summary, URL, License, Description);
  - `dnf search bash`: a banner `=== Name Exactly Matched: bash ===`, then `bash.x86_64 : The GNU Bourne Again shell`; no match: `No matches found.`, exit 0;
  - an unknown command: `No such command: frob. Please use /usr/bin/dnf --help` and the `dnf-command(frob)` hint, exit 1.
- Services stay off after install: RHEL's systemd preset ends with `disable *` (`/usr/lib/systemd/system-preset/99-default-disable.preset`, read in the UBI 9 image), so a package such as nginx installs its service disabled and inactive. Not run on RHEL 10 itself; RHEL 10's documentation describes the same preset mechanism.
- EPEL packages: packages.fedoraproject.org lists cowsay 3.8.4-3.el10_2 and htop 3.3.0-5.el10_0 in EPEL 10; the game uses those versions and the repository id `epel`.

What the game simplifies on RHEL:

- **Versions and sizes** of the RHEL packages are made up but shaped like RHEL 10's (`.el10`), with the real repository ids `rhel-10-for-x86_64-baseos-rpms` and `rhel-10-for-x86_64-appstream-rpms`. Only the EPEL versions above are real.
- **Install and remove output** is shortened: the transaction table, `Transaction Summary`, `Installed:` or `Removed:` and `Complete!`, with no download progress, scriptlet or verification lines. Without `-y` the game prints the `Is this ok [y/N]:` question and answers yes for you.
- **The metadata line** (`Last metadata expiration check: … ago on …`) is a fixed made-up time.
- **Search** groups results the way DNF 4 does (Name Exactly Matched, Name Matched, Summary Matched, or `Name & Summary Matched` for several words) over the game's small repository; the banner shows the search words in lowercase, so `dnf search JSON` and `dnf search json` print the same thing (matching is case-insensitive either way).
- **Where Fedora differs:** dnf5 rejects `dnf list installed` and `dnf erase`, prints its own superuser message, and labels lists `Installed packages`; RHEL's DNF 4 accepts `installed`, `erase` and `rm`, and prints the messages above. `man dnf` names `dnf - DNF Command Reference` on RHEL and `dnf5 - DNF5 Package Management Utility` on Fedora; the game shows the one for its edition.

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
