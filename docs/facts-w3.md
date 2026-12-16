# Command Quest: command facts, World 3 (Permission Peak)

This file lists every command form World 3 accepts. Each one was checked against the documentation on 2026-12-16: the Linux man pages at man7.org, the GNU coreutils manual, the GNU Bash reference manual and the sudo manual.

The forms that don't need root were also run for real on Fedora, in a scratch directory made with `mktemp -d`, with `LC_ALL=C`:

- `chmod (GNU coreutils) 9.11` (`coreutils-9.11-6.fc45`; `ls`, `id`, `whoami`, `chown`, `chgrp` and `tee` report the same version)
- `GNU bash, version 5.3.15(1)-release (x86_64-redhat-linux-gnu)`
- `Sudo version 1.9.17p2`

Forms with `sudo` (and `chown` to another user, which needs root) were checked against the documentation only: running them needs a password on the test machine. They were run in the game's shell and the results compared with what the documentation says.

Main sources:

- man7: `https://man7.org/linux/man-pages/man1/<cmd>.1.html` (sections `#NAME`, `#DESCRIPTION`)
- GNU coreutils manual: `https://www.gnu.org/software/coreutils/manual/html_node/<cmd>-invocation.html`, [File permissions](https://www.gnu.org/software/coreutils/manual/html_node/File-permissions.html)
- GNU Bash manual: `https://www.gnu.org/software/bash/manual/html_node/`
- sudo manual: https://www.sudo.ws/docs/man/sudo.man/ and https://man7.org/linux/man-pages/man8/sudo.8.html

## Man page lines (NAME)

| Command | NAME line, exact | Link |
| --- | --- | --- |
| whoami | `whoami - print effective user name` | https://man7.org/linux/man-pages/man1/whoami.1.html#NAME |
| id | `id - print real and effective user and group IDs` | https://man7.org/linux/man-pages/man1/id.1.html#NAME |
| ls | `ls - list directory contents` | https://man7.org/linux/man-pages/man1/ls.1.html#NAME |
| chmod | `chmod - change file mode bits` | https://man7.org/linux/man-pages/man1/chmod.1.html#NAME |
| chown | `chown - change file owner and group` | https://man7.org/linux/man-pages/man1/chown.1.html#NAME |
| chgrp | `chgrp - change group ownership` | https://man7.org/linux/man-pages/man1/chgrp.1.html#NAME |
| sudo | `sudo, sudoedit — execute a command as another user` (the sudo page uses an em dash) | https://man7.org/linux/man-pages/man8/sudo.8.html#NAME |
| tee | `tee - read from standard input and write to standard output and files` | https://man7.org/linux/man-pages/man1/tee.1.html#NAME |
| echo | `echo - display a line of text` | https://man7.org/linux/man-pages/man1/echo.1.html#NAME |
| cat | `cat - concatenate files and print on the standard output` | https://man7.org/linux/man-pages/man1/cat.1.html#NAME |
| bash | `bash - GNU Bourne-Again SHell` (shown for `./deploy.sh`: running a script is the shell's job) | https://man7.org/linux/man-pages/man1/bash.1.html#NAME |

The `echo` man page describes the coreutils program; typing `echo` in bash runs the builtin, which behaves the same for these forms.

Every name was also confirmed with `man -f <cmd>` on Fedora 45.

## The machine

Users (from the game's `/etc/passwd`): `root` (0), `op` (1000, groups `op` and `wheel`), `deploy`, `web`, `apache` (48), `nginx`, `nobody`. The player is `op`. On Fedora, members of `wheel` may use sudo (`%wheel ALL=(ALL) ALL` in `/etc/sudoers`). Root owns `/`, `/home`, `/etc`, `/srv`, `/opt` and `/tmp` (mode 1777); `op` owns `/home/op`. New files get mode 644, new folders 755 (umask 022).

## whoami

Sources: [GNU whoami-invocation](https://www.gnu.org/software/coreutils/manual/html_node/whoami-invocation.html), [man7](https://man7.org/linux/man-pages/man1/whoami.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `whoami` | Prints the user name of the effective user ID: `op`. | GNU whoami-invocation ("same as id -un") | yes |
| `id -un`, `id -u -n` | The same: `-u` prints only the user ID, `-n` prints the name instead of the number. | [GNU id-invocation](https://www.gnu.org/software/coreutils/manual/html_node/id-invocation.html) | yes |
| `echo $USER` | Prints the `USER` variable, which login sets to the user name. | `USER` is set by login (`man 1 login`), not by bash itself | yes |

## id

Sources: [GNU id-invocation](https://www.gnu.org/software/coreutils/manual/html_node/id-invocation.html), [man7](https://man7.org/linux/man-pages/man1/id.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `id` | `uid=1000(op) gid=1000(op) groups=1000(op),10(wheel)` | GNU id-invocation | yes (Fedora also prints `context=...` with SELinux on; see Differences) |
| `id op`, `id $USER`, `id "$USER"` | The same information for the named user. | GNU id-invocation ("If a user ... is specified") | yes |
| `id -Gn`, `id -nG`, `id -G -n`, `id --groups --name` | Only the group names: `op wheel`. | GNU id-invocation (`-G`, `-n`) | yes, all four forms |

## ls (World 3 forms)

World 1's facts (`docs/facts.md`) cover `ls`, `-l`, `-a`, `-h` and grouped options. World 3 adds:

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `ls -l`, `ls -l .`, `ls -lh`, `ls -l /home/op` | Long listing of the home folder. | man7 #DESCRIPTION | yes |
| `ls -l FILE`, `ls -l ./FILE`, `ls -l ~/FILE`, `ls -lh FILE` | Long listing of one file; the name prints as typed. | man7 #DESCRIPTION | yes |
| `ls -l /srv`, `ls -l /srv/`, `ls -lh /srv`, `ls -la /srv` | Long listing of `/srv`. Reading `/srv` needs only r and x on `/srv`, not on `summit`. | man7 #DESCRIPTION | yes |
| `ls -ld DIR`, `ls -ld DIR/`, `ls -l -d DIR`, `ls -dl DIR`, `ls --directory -l DIR` | Lists the folder itself, not its contents. Works on `/srv/summit` (mode 700, owned by root) because it only needs search permission on `/srv`. | [GNU Which files are listed, -d](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html#index-_002dd-10) | yes |
| `ls -l /srv/summit` (as op) | Fails: `ls: cannot open directory '/srv/summit': Permission denied`, exit 2. Not accepted. | man7 #Exit status ("2 if serious trouble") | yes |
| `ls -l /opt/peak`, `ls -l /opt/peak/`, `ls -lh /opt/peak`, `ls -la /opt/peak` | Long listing in the boss. | man7 #DESCRIPTION | yes |

How to read `-rwxr-x---`: the first character is the type (`-` file, `d` folder), then three sets of `rwx` for the owner, the group and everyone else. In octal each set is r=4 + w=2 + x=1, so `rwxr-x---` is 750. Source: [GNU File permissions / Mode Structure](https://www.gnu.org/software/coreutils/manual/html_node/Mode-Structure.html), [Numeric Modes](https://www.gnu.org/software/coreutils/manual/html_node/Numeric-Modes.html).

## chmod

Sources: [GNU chmod-invocation](https://www.gnu.org/software/coreutils/manual/html_node/chmod-invocation.html), [Symbolic Modes](https://www.gnu.org/software/coreutils/manual/html_node/Symbolic-Modes.html), [Numeric Modes](https://www.gnu.org/software/coreutils/manual/html_node/Numeric-Modes.html), [man7](https://man7.org/linux/man-pages/man1/chmod.1.html#DESCRIPTION).

Only the file's owner (or root) may change its mode: anyone else gets `chmod: changing permissions of 'F': Operation not permitted`, exit 1 (man7 chmod #DESCRIPTION; chmod(2) EPERM).

| Form | Start | Result | Doc link | Verified |
| --- | --- | --- | --- | --- |
| `chmod +x F` | 644 | 755. With no "who", the bits are added for all, except those set in the umask (022 masks only w). | Symbolic Modes ("If no user letter is given ... the umask") | yes |
| `chmod a+x F`, `chmod ugo+x F` | 644 | 755 | [Setting Permissions](https://www.gnu.org/software/coreutils/manual/html_node/Setting-Permissions.html) | yes |
| `chmod 755 F`, `chmod 0755 F` | 644 | 755 | Numeric Modes | yes |
| `chmod 600 F`, `chmod 0600 F`, `chmod u=rw,go= F` | 644 | 600. `go=` with nothing after `=` clears those sets. | Numeric Modes; Setting Permissions (`=`) | yes |
| `chmod go-rw F`, `chmod og-r F` | 644 | 600 | Setting Permissions (`-`) | yes |
| `chmod go-w F`, `chmod og-w F`, `chmod g-w,o-w F` | 666 | 644. Clauses are separated by commas. | Symbolic Modes ("several symbolic operations ... separated by commas") | yes |
| `chmod 644 F`, `chmod u=rw,go=r F` | 666 | 644 | Numeric Modes; Setting Permissions | yes |
| `chmod a+r F`, `chmod o+r F`, `chmod +r F`, `chmod ugo+r F`, `chmod 644 F` | 640 | 644 | Setting Permissions | yes |
| `chmod u+x F`, `chmod 744 F`, `chmod u=rwx F` | 644 | 744 | Setting Permissions | yes |
| `sudo chmod 750 F`, `sudo chmod 0750 F`, `sudo chmod u=rwx,g=rx,o= F` | 600, owned by deploy | 750 | Numeric Modes; Setting Permissions | the chmod part yes (on an own file); sudo by the docs |
| `sudo chmod 644 F`, `sudo chmod go-w F`, `sudo chmod u=rw,go=r F` | 666, owned by root | 644 | as above | as above |

Not accepted, and why: `chmod u+x deploy.sh` where everyone should run it (744, not 755), `chmod +x hello.sh` where only the owner should (755, not 744), `chmod a-w map.txt` (444: the owner loses write too), `chmod 750 /opt/peak/deploy.sh` without sudo (Operation not permitted).

## Running a script: ./script

Sources: [Bash Command Search and Execution](https://www.gnu.org/software/bash/manual/html_node/Command-Search-and-Execution.html), [Shell Scripts](https://www.gnu.org/software/bash/manual/html_node/Shell-Scripts.html), execve(2) (`EACCES`).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `./deploy.sh`, `~/deploy.sh`, `/home/op/deploy.sh` | A name with a slash is run directly, without searching `PATH`. The file needs read and execute permission; the `#!/bin/bash` line picks the interpreter. | Command Search and Execution ("If the name ... contains slashes ... executes the named program") | yes: `deployed` |
| `./deploy.sh` without x | `bash: ./deploy.sh: Permission denied`, exit 126. | Bash [Exit Status](https://www.gnu.org/software/bash/manual/html_node/Exit-Status.html) ("126 if found but not executable") | yes (a non-interactive test prints `/bin/bash: line 1:` before it; an interactive shell prints `bash:`) |
| `deploy.sh` | Not found: the current folder is not in `PATH`. `bash: deploy.sh: command not found`, exit 127. Not accepted. | Command Search and Execution | yes |
| `chmod u+x hello.sh && ./hello.sh`, `chmod 744 hello.sh && ./hello.sh`, `chmod u+x hello.sh; ./hello.sh`, `chmod u+x hello.sh && ~/hello.sh`, `chmod u=rwx hello.sh && ./hello.sh` | Sets 744, then runs the script: `hello from the peak`. | Bash [Lists](https://www.gnu.org/software/bash/manual/html_node/Lists.html) | yes, all five |

## sudo

Sources: [sudo(8)](https://www.sudo.ws/docs/man/sudo.man/), [man7 sudo.8](https://man7.org/linux/man-pages/man8/sudo.8.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `sudo CMD ARGS` | Runs one command as root (the default target user). | sudo(8) DESCRIPTION | docs; game shell |
| `sudo -u USER CMD` | Runs the command as USER. `sudo -u root cat F` is the same as `sudo cat F`. | sudo(8) `-u user` | docs; game shell |
| `sudo -- CMD` | `--` ends sudo's own options. | sudo(8) `--` | docs; game shell |
| `sudo cat /srv/vault/key.txt`, `sudo cat -n ...`, `sudo -u root cat ...`, `sudo -- cat ...` | Reads a root-only file (vault 700, key 600). Plain `cat` fails with `cat: /srv/vault/key.txt: Permission denied`, exit 1. | sudo(8); open(2) EACCES | the plain-cat failure yes (own mode-000 file); sudo by the docs |
| `sudo -u deploy /opt/peak/deploy.sh`, `sudo -u deploy -- /opt/peak/deploy.sh`, `cd /opt/peak && sudo -u deploy ./deploy.sh` | Runs the script as deploy (owner, mode 750). The script's `whoami` prints `deploy`; `sudo /opt/peak/deploy.sh` would print `root`, and plain `/opt/peak/deploy.sh` fails with Permission denied (op is "others", no x). | sudo(8) `-u`; whoami-invocation | docs; game shell |
| `sudo cd DIR` | `sudo: cd: command not found`: cd is a shell builtin, not a program. Not used as an answer. | sudo(8) (runs a command, not a builtin); Bash [Bourne Shell Builtins](https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html) | docs |

## Redirection and sudo, and tee

Sources: Bash [Redirections](https://www.gnu.org/software/bash/manual/html_node/Redirections.html) ("before a command is executed, its input and output may be redirected ... by the shell"), [GNU tee-invocation](https://www.gnu.org/software/coreutils/manual/html_node/tee-invocation.html), [man7 tee](https://man7.org/linux/man-pages/man1/tee.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `sudo echo x > /etc/motd` | Fails: `bash: /etc/motd: Permission denied`, exit 1. Your shell (running as op) opens `/etc/motd` for the `>` before it starts sudo. Not accepted; the game teaches it. | Bash Redirections | the redirection failure yes (writing into a root-owned file as an ordinary user) |
| `echo "summit open" \| sudo tee /etc/motd`, `echo 'summit open' \| sudo tee /etc/motd`, `echo summit open \| sudo tee /etc/motd` | tee runs as root and opens the file itself, emptying it first, then writes the line to the file and to the screen. Unquoted `summit open` is two words; echo joins them with one space. | tee-invocation; [echo](https://www.gnu.org/software/bash/manual/html_node/Bash-Builtins.html#index-echo) | the tee part yes (own file); sudo by the docs |
| `... \| sudo tee /etc/motd > /dev/null` | The same, without the copy on the screen. The `> /dev/null` is opened by your shell, which may write to `/dev/null`. | Bash Redirections; tee-invocation | yes |
| `echo "trail: icy" \| sudo tee -a /etc/motd`, `echo 'trail: icy' \| ...`, `... \| sudo tee --append /etc/motd`, `echo trail: icy \| sudo tee -a /etc/motd > /dev/null` | `-a` (`--append`) adds to the end instead of emptying the file. | tee-invocation (`-a`, `--append`) | the tee part yes; sudo by the docs |
| `echo gate=open \| sudo tee -a /etc/peak.conf`, `echo "gate=open" \| ...`, `echo gate=open \| sudo tee --append /etc/peak.conf > /dev/null` | Appends `gate=open`. | as above | as above |
| `echo gate=open >> /etc/peak.conf` once root owns the file | `bash: /etc/peak.conf: Permission denied`. Not accepted. | Bash Redirections | yes |

## chown

Sources: [GNU chown-invocation](https://www.gnu.org/software/coreutils/manual/html_node/chown-invocation.html), [man7](https://man7.org/linux/man-pages/man1/chown.1.html#DESCRIPTION), chown(2) ("Only a privileged process ... may change the owner of a file").

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `sudo chown USER F` | Changes the owner, keeps the group. Without sudo: `chown: changing ownership of 'F': Operation not permitted`, exit 1, even on your own file. | chown-invocation ("owner": "only the owner is changed"); chown(2) | the failure yes (own file to another user); sudo by the docs |
| `sudo chown web ./app.conf`, `sudo chown web ~/app.conf` | Same file, other spellings. | as above | game shell |
| `sudo chown web:op app.conf` | Owner web, group op (its group already). | chown-invocation ("owner:group") | docs |
| `sudo chown -v web app.conf` | The same, and reports the change. | chown-invocation `-v` | docs (the game's wording now matches coreutils 9.11) |
| `sudo chown USER:GROUP F`, `sudo chown -c USER:GROUP F`, `sudo chown -v USER:GROUP F` | Changes both. | chown-invocation ("owner:group") | the both-at-once form yes (own user and wheel) |
| `sudo chown USER: F` | Owner USER, group USER's login group (`apache:` gives apache:apache). | chown-invocation ("owner:" — "the group of the files is changed to that user's login group") | `$USER:` on an own file yes |
| `chown :wheel team.txt`, `chown op:wheel team.txt` | Changes only the group (or keeps the same owner). Allowed without sudo: op owns the file and is in wheel. | chown-invocation (":group"); chown(2) ("the owner of a file may change the group ... to any group of which that owner is a member") | yes (`:wheel`, `$USER:wheel` on an own file) |
| `sudo chown apache F && sudo chgrp apache F`, `sudo chown root F && sudo chgrp root F` | Two steps, same result as `USER:GROUP`. | chown-invocation; chgrp-invocation | docs |

## chgrp

Sources: [GNU chgrp-invocation](https://www.gnu.org/software/coreutils/manual/html_node/chgrp-invocation.html), [man7](https://man7.org/linux/man-pages/man1/chgrp.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `chgrp wheel team.txt`, `chgrp wheel ./team.txt` | Changes the group. No sudo needed: op owns the file and is in wheel. | chgrp-invocation; chown(2) | yes |
| `sudo chgrp wheel team.txt` | The same, as root. | as above | docs |
| `chgrp web team.txt` | Fails: op isn't in web. `chgrp: changing group of 'team.txt': Operation not permitted`, exit 1. Not accepted. | chown(2) EPERM | yes (a group I'm not in gives the same message and exit 1) |

## Differences from real Linux

These now match real coreutils 9.11 and are no longer differences: `chown -v` / `chgrp -v` wording (`changed group of 'f' from op to wheel`, `ownership of 'f' retained as op`, `changed ownership of 'f' from op:op to :wheel`, `group of 'f' retained as wheel`), the `chown: warning: '.' should be ':'` message for `chown web.web`, `id -a` (accepted and ignored), and `groups` (`groups` prints `op wheel`; `groups USER` prints `USER : g1 g2`).

- **`ls -l` column widths.** Real ls sizes each column to the widest entry in that listing (`-rw-r--r--. 1 op op 14 Dec 16 ...`). The game pads the size column to a fixed width (`op op    14`). Shared with World 1.
- **SELinux dot and context.** Fedora prints `-rw-r--r--.` (a `.` after the mode) and `id` adds `context=unconfined_u:...`. The game prints neither, like a system without SELinux.
- **sudo password.** Real sudo asks for op's password the first time (then remembers it for a few minutes). The game never asks.
- **Script interpreter.** The game runs a script's lines itself and skips `#` lines, including `#!/bin/bash`; real Linux starts the program named on the `#!` line. Same output for these scripts.
- **Search permission on a script's folder.** Real Linux also needs x on every folder in a script's path. The game's script runs do not check the folder's x permission. Every folder on World 3's paths is 755, so nothing differs here.

## How this was checked

- `tests/content.test.ts` runs every accepted World 3 answer through the judge, in the state the enemy is met in, and checks that six obvious wrong answers lose.
- A scratch script ran near misses in the game's shell and confirmed they lose with a clear reason: `chmod +x hello.sh && ./hello.sh` (755, not 744), `sudo echo "summit open" > /etc/motd` (Permission denied), `chown web app.conf` (Operation not permitted), `sudo /opt/peak/deploy.sh` (whoami prints root, not deploy), `ls -l /srv/summit` (Permission denied), and others.
- Every chmod, ls, id, chgrp, `chown :group` and tee form without sudo was run on Fedora 45 in a `mktemp -d` folder, with the results listed above.
