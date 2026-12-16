# Command Quest: command facts, World 4 (Seeker's Woods)

This file lists every command form World 4 accepts. Each one was checked on 2026-12-16 against the documentation: the find(1), grep(1) and wc(1) man pages at man7.org, the GNU findutils manual and the GNU grep manual.

Every accepted answer was also run for real on Fedora 45, in a scratch copy of each level's files made with `mktemp -d` (with `LC_ALL=C`, `bash --norc`), and compared with the simulation: same exit status, same lines printed, same files afterwards.

- `find (GNU findutils) 4.11.0` (`/usr/bin/find --version | head -1`)
- `grep (GNU grep) 3.12`
- `wc (GNU coreutils) 9.11`, `GNU bash, version 5.3.15(1)-release`

Two things could not be run for real: files owned by another user (`-user deploy` needs `chown`, which needs root), and an absolute start of `/home/op` (the scratch copy lives elsewhere; `~` and `$HOME` were run instead, and print the same paths).

Main sources:

- find(1): https://man7.org/linux/man-pages/man1/find.1.html (sections `#NAME`, `#EXPRESSION`, `#TESTS`, `#ACTIONS`, `#OPERATORS`)
- GNU findutils manual: `https://www.gnu.org/software/findutils/manual/html_node/find_html/<page>.html`
- grep(1): https://man7.org/linux/man-pages/man1/grep.1.html (sections `#NAME`, `#OPTIONS`)
- GNU grep manual: https://www.gnu.org/software/grep/manual/grep.html
- wc(1): https://man7.org/linux/man-pages/man1/wc.1.html

## Man page lines (NAME)

| Command | NAME line, exact | Link |
| --- | --- | --- |
| find | `find - search for files in a directory hierarchy` | https://man7.org/linux/man-pages/man1/find.1.html#NAME |
| grep | `grep - print lines that match patterns` | https://man7.org/linux/man-pages/man1/grep.1.html#NAME |
| wc | `wc - print newline, word, and byte counts for each file` | https://man7.org/linux/man-pages/man1/wc.1.html#NAME |
| rm | `rm - remove files or directories` (only inside `find -exec rm`) | https://man7.org/linux/man-pages/man1/rm.1.html#NAME |

## find: where it starts and what it prints

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `find . EXPR` | Starts at `.` and prints matching paths as `./camp/fire.log`. | man7 #DESCRIPTION | yes |
| `find EXPR` (no start) | The start defaults to `.`, so the output is the same as `find . EXPR`. | man7 #DESCRIPTION ("If no starting-point is specified, `.' is assumed") | yes |
| `find camp EXPR` | Starts at `camp`; every printed path begins `camp/`. `./camp` would print `./camp/…` instead, so the game does not mix the two. | man7 #DESCRIPTION | yes |
| `find camp/ EXPR` | Same output as `find camp EXPR` (`camp/fire.log`, no double slash). | findutils 4.11 behaviour | yes |
| `find ~ EXPR`, `find $HOME EXPR`, `find /home/op EXPR` | An absolute start prints absolute paths. `~` and `$HOME` are expanded by bash first. | man7 #DESCRIPTION; bash Tilde Expansion | yes (`~`, `$HOME`) |
| No action given | `-print` is implied for every path the expression is true for. | man7 #EXPRESSION ("If the whole expression contains no actions other than -prune or -print, -print is performed on all files") | yes |
| Order of output | Directory order, as the filesystem returns names: not sorted. | [Directories](https://www.gnu.org/software/findutils/manual/html_node/find_html/Directories.html) | yes: real find printed `./trail` before `./camp`. The game sorts names and judges every find answer by its lines in any order. |

## find: tests

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `-name 'PATTERN'` | The base name matches a shell pattern (`*`, `?`, `[...]`). Quote it so bash doesn't expand it first. `\*.log` and `"*.log"` work too. | man7 #TESTS; [Base Name Patterns](https://www.gnu.org/software/findutils/manual/html_node/find_html/Base-Name-Patterns.html) | yes |
| `-name map.txt` | An exact name. | man7 #TESTS | yes |
| `-iname 'PATTERN'` | Like `-name`, ignoring case: `'*.jpg'` and `'*.JPG'` both find `Owl.JPG`, `fox.jpg`, `moth.Jpg`. | man7 #TESTS | yes |
| `-type d`, `-type f` | Directories only; regular files only. `.` is a directory, so `find . -type d` prints `.` first. | man7 #TESTS; [Type](https://www.gnu.org/software/findutils/manual/html_node/find_html/Type.html) | yes |
| `-empty` | An empty regular file or an empty directory. | man7 #TESTS | yes |
| `-size +2k` | More than 2 KiB. The size is rounded up to whole units first, so `+2k` means more than 2048 bytes; `+2048c` is the same set. `k` = 1024 bytes, `c` = bytes, `M`, `G`; `+` more than, `-` less than. | man7 #TESTS; [Size](https://www.gnu.org/software/findutils/manual/html_node/find_html/Size.html) | yes |
| `-user deploy` | Owned by the user `deploy`. | man7 #TESTS; [Owner](https://www.gnu.org/software/findutils/manual/html_node/find_html/Owner.html) | manual only (needs `chown`) |
| `-perm -002`, `-perm -0002` | All of these bits are set (here: other-write). | man7 #TESTS ("-perm -mode"); [Mode Bits](https://www.gnu.org/software/findutils/manual/html_node/find_html/Mode-Bits.html) | yes |
| `-perm /002` | Any of these bits is set. With one bit, the same as `-002`. | man7 #TESTS ("-perm /mode") | yes |
| `-maxdepth 1` | Go no deeper than one level below the start. It is a global option: put it before the tests. | man7 #OPTIONS ("-maxdepth levels") | yes. findutils 4.11 printed no warning for `-type f -maxdepth 1` either. |

## find: operators

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `TEST TEST`, `TEST -a TEST` | Both must be true (and is implied). | man7 #OPERATORS; [Combining Primaries With Operators](https://www.gnu.org/software/findutils/manual/html_node/find_html/Combining-Primaries-With-Operators.html) | yes |
| `! TEST`, `-not TEST`, `\! TEST` | Not. `!` needs no quoting in a script; `\!` is accepted too. | man7 #OPERATORS | yes |
| `A -o B`, `A -or B` | Or. And binds tighter than or. | man7 #OPERATORS | yes |
| `\( A -o B \)` | Grouping. The parentheses must be escaped or quoted for bash. | man7 #OPERATORS | yes |

## find: actions

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `-print` | Prints the path and a newline. | man7 #ACTIONS | yes |
| `-delete` | Deletes each match (it implies `-depth`, so contents go before their folder). Put it last. | man7 #ACTIONS; [Delete Files](https://www.gnu.org/software/findutils/manual/html_node/find_html/Delete-Files.html) | yes |
| `-exec CMD {} \;`, `-exec CMD {} ';'` | Runs CMD once per match, with `{}` replaced by the path. | man7 #ACTIONS; [Single File](https://www.gnu.org/software/findutils/manual/html_node/find_html/Single-File.html) | yes |
| `-exec CMD {} +` | Runs CMD with many paths at once. find exits non-zero if any run of CMD did. | man7 #ACTIONS; [Multiple Files](https://www.gnu.org/software/findutils/manual/html_node/find_html/Multiple-Files.html) | yes |
| `-exec grep -l port {} +` / `\;` | With `-l`, grep prints only file names, so both forms print the same lines. (Without `-l`, `\;` gives grep one file and it prints bare lines, while `+` gives it several and it prefixes `file:`.) | grep man7 #OPTIONS (`-l`, `-H`) | yes |
| `-exec rm {} \;`, `-exec rm {} +`, `-exec rm -f {} +` | Deletes each match with rm. | man7 #ACTIONS | yes |
| `find … \| wc -l` | find prints one path per line, so `wc -l` counts the matches. | wc man7 #DESCRIPTION | yes |

## grep

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `grep -r WORD .`, `-R`, `--recursive` | Reads every file under `.` and prints `./path:line` for each match. `-R` also follows symlinks (there are none here). | man7 #OPTIONS; [File and Directory Selection](https://www.gnu.org/software/grep/manual/grep.html#File-and-Directory-Selection) | yes. Order is directory order, not sorted; the game judges by lines in any order. |
| `grep -r WORD` (no folder) | Searches `.` but prints paths without `./`. The game asks for `.` explicitly and does not mix the two. | man7 #OPTIONS ("if no file operand is given, grep searches the working directory") | yes |
| `grep -ri WORD trail`, `-ir`, `-r -i`, `-Ri`, `trail/` | `-i` ignores case. A folder named `trail/` prints `trail/notes.txt:…`, the same as `trail`. | man7 #OPTIONS; [Matching Control](https://www.gnu.org/software/grep/manual/grep.html#Matching-Control) | yes |
| `grep -rl WORD .`, `-lr`, `-r -l`, `--files-with-matches` | Prints each matching file's name once. | man7 #OPTIONS; [General Output Control](https://www.gnu.org/software/grep/manual/grep.html#General-Output-Control) | yes |
| `grep -n WORD FILE`, `--line-number` | Prefixes each match with its line number. One file: no file name. | man7 #OPTIONS; [Output Line Prefix Control](https://www.gnu.org/software/grep/manual/grep.html#Output-Line-Prefix-Control) | yes |
| `cat FILE \| grep -n WORD` | The same lines, read from standard input. | man7 #DESCRIPTION | yes |
| `grep -rn TEXT .`, `-nr`, `-Rn`, `-r -n` | `./path:number:line`. | man7 #OPTIONS | yes |
| `grep -rlF old.example.lab .`, `-rnF` | `-F`: the pattern is a fixed string, so the dots are plain dots. | man7 #OPTIONS ("-F, --fixed-strings") | yes |
| `grep -rl 'old\.example\.lab' .` | `\.` matches a plain dot in a regular expression. | [Basic vs Extended](https://www.gnu.org/software/grep/manual/grep.html#Basic-vs-Extended) | yes |

## Differences from real Linux

- **Output order.** Real find and grep -r list a directory in the order the filesystem returns names (on Fedora's btrfs, often not alphabetical). The game sorts. Every listing in World 4 is judged by its lines in any order; counts by their number; only `grep -n` on one file is judged exactly (its order is the file's own).
- **Directory sizes.** The game gives every directory 4096 bytes (ext4). On btrfs a directory's size is the length of its entries, and an empty one is 0, so real `find . -size 0` also prints an empty folder and `find . -size +2k` without `-type f` prints fewer folders than the game. The challenge asks for files and every accepted answer has `-type f`.
- **No times.** `-mtime`, `-mmin`, `-newer` and friends are not simulated (`find: unknown predicate`). No World 4 challenge uses them.
- **Not simulated:** `-regex` and `xargs`. The game prints an error for each. (`-perm` with symbolic modes such as `-perm -o+w`, `-perm -o=w` and `-perm /u+x`, and grep's `--include=GLOB`, `--exclude=GLOB` and `--exclude-dir=GLOB` with base-name globs, now work and match real Fedora 45.)
- **No symlinks**, so `-type l`, `-L`, `-R`'s symlink following and `-xtype` never come up.
