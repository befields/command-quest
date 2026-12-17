# Command Quest: command facts

This file lists every command form Command Quest accepts. Each one was checked against the documentation on 2026-12-15: the Linux man pages at man7.org, the GNU coreutils manual and the GNU Bash reference manual.

Each form was also run for real on Fedora, in a scratch directory made with `mktemp -d`:

- `ls (GNU coreutils) 9.11` (`/usr/bin/ls --version | head -1`; `pwd` and the other coreutils report the same version)
- `GNU bash, version 5.3.15(1)-release (x86_64-redhat-linux-gnu)`

The man7.org pages are built from coreutils 9.12. Nothing below differs between 9.11 and 9.12.

Error messages are shown as they print in the `C` locale. In a UTF-8 locale, `mkdir` uses curly quotes (‘d’); see "Differences from real Linux".

Main sources:

- man7: `https://man7.org/linux/man-pages/man1/<cmd>.1.html` (sections `#NAME`, `#DESCRIPTION`)
- GNU coreutils manual: `https://www.gnu.org/software/coreutils/manual/html_node/<cmd>-invocation.html`
- GNU Bash manual: `https://www.gnu.org/software/bash/manual/html_node/`

## Man page lines (NAME)

| Command | NAME line, exact | Link |
| --- | --- | --- |
| ls | `ls - list directory contents` | https://man7.org/linux/man-pages/man1/ls.1.html#NAME |
| cd | No man page of its own: it is a bash builtin. Its `help cd` line is "Change the shell working directory." | https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html#index-cd |
| pwd | `pwd - print name of current/working directory` | https://man7.org/linux/man-pages/man1/pwd.1.html#NAME |
| cat | `cat - concatenate files and print on the standard output` | https://man7.org/linux/man-pages/man1/cat.1.html#NAME |
| cp | `cp - copy files and directories` | https://man7.org/linux/man-pages/man1/cp.1.html#NAME |
| mv | `mv - move (rename) files` | https://man7.org/linux/man-pages/man1/mv.1.html#NAME |
| mkdir | `mkdir - make directories` | https://man7.org/linux/man-pages/man1/mkdir.1.html#NAME |
| rm | `rm - remove files or directories` | https://man7.org/linux/man-pages/man1/rm.1.html#NAME |
| rmdir | `rmdir - remove empty directories` | https://man7.org/linux/man-pages/man1/rmdir.1.html#NAME |

The `pwd` man page describes the coreutils program, not the bash builtin. Typing `pwd` in bash runs the builtin (`type pwd` says "pwd is a shell builtin").

## ls

GNU pages: [ls-invocation](https://www.gnu.org/software/coreutils/manual/html_node/ls-invocation.html), [Which files are listed](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html). Man page: https://man7.org/linux/man-pages/man1/ls.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `ls` | Lists the current directory (`.`). Names starting with `.` are hidden. | man7 #DESCRIPTION ("List information about the FILEs (the current directory by default)") | yes |
| `ls PATH...` | Lists each path. A file prints its name; a directory prints its contents. With several directories, each gets a `name:` header and a blank line between them. Files are listed before directories. | man7 #DESCRIPTION | yes. A missing path prints `ls: cannot access 'nope': No such file or directory` and exits **2**, not 1. The other paths are still listed. The error prints before the listing. |
| `-a`, `--all` | Also shows names starting with `.`, including `.` and `..`. | [GNU #index-_002da-6](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html#index-_002da-6) | yes |
| `-A`, `--almost-all` | Like `-a`, but without `.` and `..`. | [GNU #index-_002dA-3](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html#index-_002dA-3) | yes. The GNU manual says `-a` overrides `-A`. |
| `-l` | Long listing: mode, links, owner, group, size, time, name. A `total` line comes first for a directory. | man7 #DESCRIPTION | yes. Fedora adds a `.` after the mode (`drwxr-xr-x.`) because of SELinux labels. |
| `-h`, `--human-readable` | With `-l` (or `-s`), prints sizes like `3.0K`, `5.3K`. | man7 #DESCRIPTION | yes. Without `-l` it changes nothing you can see. |
| `-1` | One name per line. | man7 #DESCRIPTION | yes |
| `-F`, `--classify` | Adds a type mark: `/` for a directory, `*` for an executable, `@` for a symlink, `\|` for a FIFO, `=` for a socket. | man7 #DESCRIPTION | yes (`d/`). On 9.x, `--classify` takes an optional WHEN (`always`, `auto`, `never`); plain `-F` means always. |
| `-d`, `--directory` | Lists a directory itself, not its contents. | [GNU #index-_002dd-10](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html#index-_002dd-10) | yes. `ls -d` with no path prints `.`. |
| `-r`, `--reverse` | Reverses the sort order. | man7 #DESCRIPTION | yes |
| `-t` | Sorts by modification time, newest first. | man7 #DESCRIPTION | yes |
| `-S` | Sorts by size, largest first. | man7 #DESCRIPTION | yes |
| `-R`, `--recursive` | Lists subdirectories too, each under a `path:` header. | [GNU #index-_002dR-2](https://www.gnu.org/software/coreutils/manual/html_node/Which-files-are-listed.html#index-_002dR-2) | yes |
| `-la`, `-lah`, `-al`, ... | Short options can be grouped in any order. `-la` is the same as `-l -a`. | man7 #DESCRIPTION (GNU getopt) | yes |
| `ls -- NAME` | `--` ends the options, so `ls -- -x` lists a file named `-x`. | GNU [Common options](https://www.gnu.org/software/coreutils/manual/html_node/Common-options.html) | yes |

## cd (bash builtin)

Source: [Bourne Shell Builtins #index-cd](https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html#index-cd).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `cd` | Goes to `$HOME`. | #index-cd ("If directory is not supplied, the value of the HOME shell variable is used") | yes |
| `cd dir` | Goes to `dir`, relative to the current directory. | #index-cd | yes. `cd nope` prints `bash: cd: nope: No such file or directory` and exits 1. `cd file` prints `bash: cd: file: Not a directory` and exits 1. `cd a b` prints `bash: cd: too many arguments` and exits **2**. |
| `cd ..` | Goes to the parent directory. | #index-cd | yes |
| `cd ~` | Goes to `$HOME` (tilde expansion). | [Tilde Expansion](https://www.gnu.org/software/bash/manual/html_node/Tilde-Expansion.html) | yes |
| `cd ~/dir` | Goes to `$HOME/dir`. | Tilde Expansion | yes |
| `cd -` | Goes to `$OLDPWD` and prints the new directory. | #index-cd ("converted to $OLDPWD"; the new path is written to standard output) | yes. If `OLDPWD` is not set, it prints `bash: cd: OLDPWD not set` and exits 1. |
| `cd /abs/path` | Goes to an absolute path. | #index-cd | yes |
| `cd -L dir` | Logical mode, the default. Symlinks are kept in `$PWD`, and `..` removes the last part of the path. | #index-cd | yes (`cd -L link; pwd` printed `.../link`) |
| `cd -P dir` | Physical mode. Symlinks are resolved. | #index-cd | yes (`cd -P link; pwd` printed `.../real`) |

After every successful `cd`, bash sets `PWD` to the new directory and `OLDPWD` to the old one ([Bash Variables #index-OLDPWD](https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html#index-OLDPWD), [#index-PWD](https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html#index-PWD)).

## pwd

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `pwd` (builtin) | Prints the current directory. The default is `-L` (symlinks kept). | [Bourne Shell Builtins #index-pwd](https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html#index-pwd) | yes |
| `pwd -L` | Logical path; may contain symlinks. | #index-pwd | yes |
| `pwd -P` | Physical path; no symlinks. | #index-pwd | yes |
| `/usr/bin/pwd` (coreutils) | Same output, but its default is **`-P`**. | [GNU pwd-invocation](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html), [man7](https://man7.org/linux/man-pages/man1/pwd.1.html#DESCRIPTION) ("If no option is specified, -P is assumed") | yes. In a symlinked directory the builtin printed `.../link` and `/usr/bin/pwd` printed `.../real`. |

## cat

Sources: [GNU cat-invocation](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html), [man7](https://man7.org/linux/man-pages/man1/cat.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `cat FILE...` | Prints each file, one after another. | man7 #DESCRIPTION | yes. `cat nope` prints `cat: nope: No such file or directory` and exits 1. `cat dir` prints `cat: d: Is a directory` and exits 1. |
| `-n`, `--number` | Numbers every line. The number is right-aligned in 6 columns, then a tab. | [GNU #index-_002dn](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html#index-_002dn) | yes |
| `-b`, `--number-nonblank` | Numbers non-empty lines only. It overrides `-n`. | [GNU #index-_002db-1](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html#index-_002db-1) | yes |
| `-E`, `--show-ends` | Prints `$` at the end of each line. | [GNU #index-_002dE](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html#index-_002dE) | yes |
| `-s`, `--squeeze-blank` | Prints a run of blank lines as one blank line. | [GNU #index-_002ds](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html#index-_002ds) | yes |

## cp

Sources: [GNU cp-invocation](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html), [man7](https://man7.org/linux/man-pages/man1/cp.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `cp SRC DEST` | Copies a file. If DEST is an existing directory, the copy goes inside it as `DEST/SRC`. | man7 #SYNOPSIS | yes. `cp nope z` prints `cp: cannot stat 'nope': No such file or directory` and exits 1. `cp f` prints `cp: missing destination file operand after 'f'` and exits 1. |
| `cp SRC... DIR` | Copies several files into DIR. DIR must already exist. | man7 #SYNOPSIS | yes. If DIR does not exist: `cp: target 'notadir': No such file or directory`, exit 1. |
| Trailing slash on DEST (`cp f dir/`) | Same as `cp f dir` **when `dir` exists**. | GNU [Trailing slashes](https://www.gnu.org/software/coreutils/manual/html_node/Trailing-slashes.html) | **partly**. If `dir` does not exist, `cp f nodir/` fails: `cp: cannot create regular file 'nodir/': Not a directory`, exit 1. `cp -r d newd/` with a missing `newd` works and creates `newd`. |
| No `-r` on a directory | Skips the directory. | GNU ("By default, cp does not copy directories") | yes. Exact message: `cp: -r not specified; omitting directory 'd'`. Exit **1**. |
| `-r`, `-R`, `--recursive` | Copies directories and everything in them. If DEST is an existing directory, the copy goes in as `DEST/SRC`. | [GNU #index-_002dr-7](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002dr-7) | yes |
| `-a`, `--archive` | Same as `-dR --preserve=all`, so it is recursive. | [GNU #index-_002da-7](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002da-7), man7 ("same as -dR --preserve=all") | yes |
| `-i`, `--interactive` | Asks before overwriting: `cp: overwrite 'small'? ` | [GNU #index-_002di-11](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002di-11) | yes. Answering `n` skips the file and exits **1** on 9.11. |
| `-n`, `--no-clobber` | Never overwrites; silently skips existing files. | [GNU #index-_002dn-11](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002dn-11) | yes, exit 0. Both man7 and GNU now mark it **deprecated**, and point to `--update=none` instead. |
| `-f`, `--force` | If the destination can't be opened, removes it and tries again. It does not mean "no prompts", and it is ignored with `-n`. | [GNU #index-_002df-10](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002df-10) | yes |
| `-v`, `--verbose` | Prints `'f.txt' -> 'g.txt'` for each copy. | [GNU #index-_002dv-8](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002dv-8) | yes |
| `-p` | Keeps mode, owner and timestamps (`--preserve=mode,ownership,timestamps`). | [GNU #index-_002dp-4](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002dp-4) | yes (the copy kept the 2020 date) |
| `-t DIR`, `--target-directory=DIR` | Copies all the SRC arguments into DIR. | [GNU #index-_002dt-13](https://www.gnu.org/software/coreutils/manual/html_node/cp-invocation.html#index-_002dt-13) | yes |

## mv

Sources: [GNU mv-invocation](https://www.gnu.org/software/coreutils/manual/html_node/mv-invocation.html), [man7](https://man7.org/linux/man-pages/man1/mv.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `mv SRC DEST` | Renames. If DEST is an existing directory, moves SRC into it. | man7 #SYNOPSIS | yes. `mv nope z` prints `mv: cannot stat 'nope': No such file or directory` and exits 1. `mv f nodir/` with a missing `nodir` prints `mv: cannot move 'f' to 'nodir/': Not a directory` and exits 1. |
| `mv SRC... DIR` | Moves several items into DIR. | man7 #SYNOPSIS | yes |
| Moving a directory | Needs no `-r`; mv has no `-r` option. | GNU ("mv moves or renames files (or directories)") | yes |
| `-i` | Asks before overwriting: `mv: overwrite 'small'? ` | man7 #DESCRIPTION | yes. Answering `n` exits **1** on 9.11. |
| `-n`, `--no-clobber` | Never overwrites; skips silently. | man7 #DESCRIPTION | yes, exit 0 |
| `-f`, `--force` | Never asks before overwriting. | man7 #DESCRIPTION | yes. If you give more than one of `-i`, `-f`, `-n`, the last one wins (GNU). |
| `-v` | Prints `renamed 'g.txt' -> 'h.txt'`. | man7 #DESCRIPTION | yes |
| `-t DIR`, `--target-directory=DIR` | Moves all the SRC arguments into DIR. | man7 #DESCRIPTION | yes |

## mkdir

Sources: [GNU mkdir-invocation](https://www.gnu.org/software/coreutils/manual/html_node/mkdir-invocation.html), [man7](https://man7.org/linux/man-pages/man1/mkdir.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `mkdir DIR...` | Makes each directory, in order. | GNU ("reports an error if name already exists, unless the -p option is given and name is a directory") | yes. Existing: `mkdir: cannot create directory 'd': File exists`, exit 1. Missing parent: `mkdir: cannot create directory 'a/b': No such file or directory`, exit 1. No operand: `mkdir: missing operand` plus `Try 'mkdir --help' for more information.`, exit 1. |
| `-p`, `--parents` | Makes missing parents. No error if the directory already exists. | GNU #mkdir-invocation | yes, exit 0 |
| `-v`, `--verbose` | Prints `mkdir: created directory 'm'` for each directory it makes, parents included. | man7 #DESCRIPTION | yes |

## rm

Sources: [GNU rm-invocation](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html), [man7](https://man7.org/linux/man-pages/man1/rm.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `rm FILE...` | Removes files. | man7 #DESCRIPTION | yes. Missing file: `rm: cannot remove 'nope': No such file or directory`, exit 1. Directory: `rm: cannot remove 'd': Is a directory`, exit 1. No operand: `rm: missing operand` plus `Try 'rm --help' for more information.`, exit 1. |
| `-r`, `-R`, `--recursive` | Removes directories and everything in them. | [GNU #index-_002dr-8](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002dr-8) | yes |
| `-f`, `--force` | Never asks. Missing files and a missing operand are not errors. | [GNU #index-_002df-12](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002df-12) | yes. `rm -f nope` and plain `rm -f` both exit 0 silently. |
| `-i` | Asks before each removal: `rm: remove regular file 'small'? ` | [GNU #index-_002di-13](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002di-13) | yes. Answering `n` keeps the file and exits **0** (unlike `cp -i` and `mv -i`). |
| `-I` | Asks once, only if more than three files are named or the removal is recursive: `rm: remove 4 arguments? ` or `rm: remove 1 argument recursively? ` | [GNU #index-_002dI-1](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002dI-1) | yes. With three files there is no prompt. Answering `n` aborts everything, exit 0. |
| `-v` | Prints `removed 'e3/x'`, and `removed directory 'e2'` for a directory. | [GNU #index-_002dv-11](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002dv-11) | yes |
| `-d`, `--dir` | Removes empty directories. | [GNU #index-_002dd-13](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html#index-_002dd-13) | yes. On a non-empty directory: `rm: cannot remove 'd': Directory not empty`, exit 1. |
| `rm -rf X` | Recursive, no prompts, no error if X is missing. | GNU -r and -f | yes, exit 0 |

## rmdir

Sources: [GNU rmdir-invocation](https://www.gnu.org/software/coreutils/manual/html_node/rmdir-invocation.html), [man7](https://man7.org/linux/man-pages/man1/rmdir.1.html#DESCRIPTION).

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `rmdir DIR...` | Removes empty directories. | man7 #DESCRIPTION | yes. Not empty: `rmdir: failed to remove 'd': Directory not empty`, exit 1. Missing: `rmdir: failed to remove 'nope': No such file or directory`, exit 1. |
| `-p`, `--parents` | Removes DIR, then each parent in its path (`rmdir -p a/b` removes `a/b`, then `a`). | man7 #DESCRIPTION | yes |
| `-v`, `--verbose` | Prints `rmdir: removing directory, 'p/q'` for each directory. | man7 #DESCRIPTION | yes. Note the comma after "directory". |

## Bash word handling

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `'single quotes'` | Keep every character as typed. `$HOME` stays literal. | [Single Quotes](https://www.gnu.org/software/bash/manual/html_node/Single-Quotes.html) | yes |
| `"double quotes"` | Keep spaces, but still expand `$VAR`. `~` and globs are not expanded. | [Double Quotes](https://www.gnu.org/software/bash/manual/html_node/Double-Quotes.html) | yes (`"~"` stayed `~`) |
| Backslash `\` | Makes the next character literal (`a\ b` is one word; `\$HOME` is literal). | [Escape Character](https://www.gnu.org/software/bash/manual/html_node/Escape-Character.html) | yes |
| `~`, `~/x` | Expand to `$HOME` and `$HOME/x`, but only at the start of an unquoted word. `x~` stays as typed. | [Tilde Expansion](https://www.gnu.org/software/bash/manual/html_node/Tilde-Expansion.html) | yes |
| `*` | Matches any string, including the empty string. | [Pattern Matching](https://www.gnu.org/software/bash/manual/html_node/Pattern-Matching.html) | yes |
| `?` | Matches exactly one character. | Pattern Matching | yes |
| `[abc]` | Matches one of the listed characters; ranges like `[1-3]` work too. | Pattern Matching | yes |
| Leading `.` | A name starting with `.` must be matched explicitly; `*` does not match it unless `dotglob` is set. | [Filename Expansion](https://www.gnu.org/software/bash/manual/html_node/Filename-Expansion.html) | yes (`echo *dot*` did not match `.dot`) |
| Unmatched glob | Left as typed, unless `nullglob` (or `failglob`) is set. | Filename Expansion ("the word is left unchanged") | yes (`echo *.zzz` printed `*.zzz`) |
| `$HOME` | Your home directory; used by `cd` with no argument and by `~`. | [Bourne Shell Variables #index-HOME](https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Variables.html#index-HOME) | yes |
| `$PWD` | The current directory, set by `cd`. | [Bash Variables #index-PWD](https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html#index-PWD) | yes |
| `$OLDPWD` | The previous directory, set by `cd`. | [Bash Variables #index-OLDPWD](https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html#index-OLDPWD) | yes |
| `a ; b` | Runs `a`, then `b`. The status is the status of the last command. | [Lists](https://www.gnu.org/software/bash/manual/html_node/Lists.html) | yes |
| `a && b` | Runs `b` only if `a` exits 0. | Lists | yes |
| `a \|\| b` | Runs `b` only if `a` exits non-zero. | Lists | yes |
| Status of `&&` / `\|\|` lists | The exit status of the last command run. `false && x` gives 1; `true \|\| x` gives 0. `&&` and `\|\|` have equal precedence and are read left to right, so `ls nope && echo skip \|\| echo fallback` prints `fallback`. | Lists | yes |

## Differences from real Linux

Things a small simulation will likely simplify. The author can decide which ones matter.

- **ls layout.** On a terminal, ls prints names in columns sized to the window width. When its output goes to a pipe or file, it prints one name per line. `-1` forces one per line everywhere.
- **Sort order depends on the locale.** In `en_US.UTF-8`, ls and globs ignore case and punctuation: `ab.txt a.txt B.txt d _z`. In the `C` locale they sort by byte value: `B.txt _z a.txt ab.txt d`. Pick one order and keep it.
- **Quote style.** In a UTF-8 locale, `mkdir` errors use curly quotes (`cannot create directory ‘d’: File exists`). `rm`, `cp`, `ls` and `rmdir` use straight quotes in every locale.
- **ls exit codes.** A missing path makes ls exit 2, not 1. Its error prints before the listing of the paths that did exist.
- **ls -l details.** Owner, group, link counts, the `total` line (in 1K blocks), the timestamp format (`Dec 15 20:56` for recent files, a year for files older than six months) and Fedora's SELinux `.` after the mode.
- **ls color and classify.** Many distros alias `ls` to `ls --color=auto`. Fedora's default shell setup does, and some users alias ls to other tools entirely. Plain GNU ls has no color unless asked.
- **Prompts.** For `cp -i`, `mv -i`, `rm -i` and `rm -I`, the prompt waits for a `y`/`n` answer on the same line. Declining exits 1 for `cp -i` and `mv -i`, but 0 for `rm -i` and `rm -I`.
- **Trailing slash.** `cp f dir/` and `mv f dir/` fail when `dir` does not exist. Without the slash they create a file named `dir`.
- **`cp -n` is deprecated** in coreutils 9.x in favour of `--update=none`. It still works and exits 0.
- **`cp -f` is not "no prompts".** It only retries by removing a destination that can't be opened.
- **Timestamps.** `-t` sorting and `-p` depend on real modification times. A simulation needs fake but steady times, or `ls -t` looks random.
- **Permissions.** Real errors like `Permission denied` and read-only directories are out of scope for a small simulation.
- **Bash error prefix.** Interactive bash prints `bash: cd: nope: No such file or directory`. A script adds the script name and line number (`bash: line 1: cd: ...`).
- **cd extras.** `CDPATH` searches, `-e` and `-@` are not simulated. `cd` with `CDPATH` also prints the new directory.
- **Globs.** Real bash sorts glob results by locale. It also supports `[!abc]`, `[^abc]`, character classes like `[[:digit:]]`, and options (`dotglob`, `nullglob`, `failglob`, `globstar`).
- **Missing operands.** Real tools print a second line, `Try 'rm --help' for more information.`

## How the game checks itself against this file

- `tests/real-shell.test.ts` runs 85 command lines in real bash and GNU coreutils (in a fresh `mktemp -d` folder, `LC_ALL=C`) and in the simulation, and compares the exit status, the files afterwards, the working directory, the first error line and the words printed. On 2026-12-15 it found two differences, both fixed in the simulation: `cd a b` exits 2 in bash 5.3 (not 1), and `cp -r docs docs/inner` copies what was there before it reports "cannot copy a directory into itself".
- `tests/content.test.ts` runs every accepted answer listed for every World 1 enemy through the judge, in the state the enemy is met in.
- The game shows straight quotes in every message, including `mkdir`'s (the C locale form).

## What the game shows after a miss

- **The first miss** shows what happened, what the command printed, the syntax pattern and the man page line, and gives the same goal again. It does not show an answer.
- **The second miss** shows the right answers: only the standard forms, the first two (or three) of each goal's accepted list. Other accepted forms still win but are not taught. For "go up one folder" the shown answers are `cd ..` and `cd ../`; `cd -` (back to the previous directory, `$OLDPWD`) and `cd ~` or plain `cd` (home) are not "up one". The goal is asked two folders below home (`projects/site`), so `cd ~`, `cd` and `cd -` lose by where they land, not by their spelling. Sources: the bash manual's `cd` entry (#index-cd: `..`, `-` and `$OLDPWD`) and Tilde Expansion, as in the table above.
- **A retry** renames the level's files and folders (a table per level in `src/game/world*.ts`, `vary`) and reorders enemies that don't depend on each other (`shuffle`). Every variant is checked as a whole level by `tests/learning.test.ts`: every accepted answer wins where it is asked, wrong ones lose.

## More facts

Each later world has its own facts file, in the same format:

- [World 2, Pipe Works](facts-w2.md)
- [World 3, Permission Peak](facts-w3.md)
- [World 4, Seeker's Woods](facts-w4.md)
- [World 5, Service Harbor](facts-w5.md)
