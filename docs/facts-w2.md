# Command Quest: command facts, World 2 (Pipe Works)

This file lists every command form World 2 accepts. Each one was checked on 2026-12-16 against the documentation: the Linux man pages at man7.org, the GNU coreutils manual, the GNU grep manual and the GNU Bash reference manual.

Every accepted answer (113 forms) was also run for real on Fedora 45 in a scratch directory made with `mktemp -d`, from the same files and in the same order as the game (`bash --norc -c`, `LC_ALL=C`, a clean environment so no aliases or shell functions), and compared with the simulation: standard output, exit status and every file afterwards. All 113 matched.

- `grep (GNU grep) 3.12`
- `sort (GNU coreutils) 9.11` (head, tail, uniq, wc, cut and tee report the same version)
- `GNU bash, version 5.3.15(1)-release (x86_64-redhat-linux-gnu)`

Main sources:

- man7: `https://man7.org/linux/man-pages/man1/<cmd>.1.html` (sections `#NAME`, `#DESCRIPTION`)
- GNU coreutils manual: `https://www.gnu.org/software/coreutils/manual/html_node/<cmd>-invocation.html`
- GNU grep manual: https://www.gnu.org/software/grep/manual/grep.html
- GNU Bash manual: [Pipelines](https://www.gnu.org/software/bash/manual/html_node/Pipelines.html), [Redirections](https://www.gnu.org/software/bash/manual/html_node/Redirections.html), [Quoting](https://www.gnu.org/software/bash/manual/html_node/Quoting.html)

All logs in the game are made up: `example.com` style names and the documentation address blocks 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24 (RFC 5737).

## Man page lines (NAME)

| Command | NAME line, exact | Link |
| --- | --- | --- |
| grep | `grep - print lines that match patterns` | https://man7.org/linux/man-pages/man1/grep.1.html#NAME |
| sort | `sort - sort lines of text files` | https://man7.org/linux/man-pages/man1/sort.1.html#NAME |
| uniq | `uniq - report or omit repeated lines` | https://man7.org/linux/man-pages/man1/uniq.1.html#NAME |
| wc | `wc - print newline, word, and byte counts for each file` | https://man7.org/linux/man-pages/man1/wc.1.html#NAME |
| head | `head - output the first part of files` | https://man7.org/linux/man-pages/man1/head.1.html#NAME |
| tail | `tail - output the last part of files` | https://man7.org/linux/man-pages/man1/tail.1.html#NAME |
| cut | `cut - remove sections from each line of files` | https://man7.org/linux/man-pages/man1/cut.1.html#NAME |
| tee | `tee - read from standard input and write to standard output and files` | https://man7.org/linux/man-pages/man1/tee.1.html#NAME |
| cat | `cat - concatenate files and print on the standard output` | https://man7.org/linux/man-pages/man1/cat.1.html#NAME |
| echo | `echo - display a line of text` | https://man7.org/linux/man-pages/man1/echo.1.html#NAME |

The `echo` man page describes the coreutils program. Typing `echo` in bash runs the builtin ([Bash Builtins #index-echo](https://www.gnu.org/software/bash/manual/html_node/Bash-Builtins.html#index-echo)); for the plain text in World 2 they print the same.

## Pipes and redirections (bash)

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `a \| b` | The standard output of `a` becomes the standard input of `b`. | [Pipelines](https://www.gnu.org/software/bash/manual/html_node/Pipelines.html) | yes |
| `a \| b \| c \| d \| e` | Any number of commands in a row. The status is the last command's. | Pipelines | yes |
| `cmd < file` | Reads standard input from `file`. `wc -l < f` prints only the number (no file name). | [Redirecting Input](https://www.gnu.org/software/bash/manual/html_node/Redirections.html#Redirecting-Input) | yes |
| `cmd > file`, `cmd >file` | Writes standard output to `file`, creating it or emptying it first. Nothing is shown. | [Redirecting Output](https://www.gnu.org/software/bash/manual/html_node/Redirections.html#Redirecting-Output) | yes. The space after `>` is optional. |
| `cmd >> file` | Appends standard output to the end of `file` (creating it if needed). | [Appending Redirected Output](https://www.gnu.org/software/bash/manual/html_node/Redirections.html#Appending-Redirected-Output) | yes |
| `'a\|b'`, `"a b"` | Quotes keep `\|` and spaces inside one word, so `\|` there is not a pipe and `'pipe 7'` is one pattern. | [Quoting](https://www.gnu.org/software/bash/manual/html_node/Quoting.html) | yes |
| `-d' '`, `-d ' '`, `-d " "` | A quoted space is one word: the separator for `cut`. `-d' '` joins the quote to the option, which is the same word. | [Single Quotes](https://www.gnu.org/software/bash/manual/html_node/Single-Quotes.html) | yes |

## grep

GNU manual: [Invoking grep](https://www.gnu.org/software/grep/manual/grep.html#Invoking), [Matching Control](https://www.gnu.org/software/grep/manual/grep.html#Matching-Control), [General Output Control](https://www.gnu.org/software/grep/manual/grep.html#General-Output-Control), [Output Line Prefix Control](https://www.gnu.org/software/grep/manual/grep.html#Output-Line-Prefix-Control), [Basic vs Extended](https://www.gnu.org/software/grep/manual/grep.html#Basic-vs-Extended). Man page: https://man7.org/linux/man-pages/man1/grep.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `grep PATTERN FILE` | Prints the lines of FILE that contain PATTERN. Case matters. Exits 0 if a line matched, 1 if none, 2 on an error. | man7 #DESCRIPTION, #EXIT_STATUS | yes |
| `grep 'P' f`, `grep "P" f` | Quotes are removed by bash; grep sees the same pattern. | Bash Quoting | yes |
| `cat f \| grep P`, `grep P < f` | With no file name, grep reads standard input. | man7 #DESCRIPTION ("if no FILE is given ... standard input") | yes |
| `-e PATTERN`, `--regexp=PATTERN` | Gives the pattern as an option (useful when it starts with `-`). | GNU Matching Control | yes (one `-e` and several: `grep -e leak -e clog` matches either) |
| `-i`, `--ignore-case` | Ignores case in the pattern and the input. | GNU Matching Control | yes (`-i error`, `-i ERROR`, `-i Error` print the same 3 lines) |
| `-v`, `--invert-match` | Prints the lines that do not match. | GNU Matching Control | yes |
| `-w`, `--word-regexp` | Matches whole words only. `-v -w INFO` and `-cw 404` are used. | GNU Matching Control | yes |
| `-c`, `--count` | Prints the number of matching lines instead of the lines. | GNU General Output Control | yes (`2` for WARN; `-c ''` counts every line) |
| `-n`, `--line-number` | Puts the line number and `:` in front of each line. | GNU Output Line Prefix Control | yes (`6:08:12 error leak at pipe 7`) |
| `-E`, `--extended-regexp` | Extended regular expressions: `a\|b` means a or b. | GNU Basic vs Extended | yes |
| `grep 'a\|b' f` | In GNU basic regular expressions, `\|` is alternation (a GNU extension). | GNU Basic vs Extended ("In GNU grep ... `\|`") | yes |
| `grep -c '' f` | An empty pattern matches the empty string, which every line contains, so this counts the lines. | man7 #REGULAR_EXPRESSIONS | yes (`5` for flow.txt) |

## sort

GNU manual: [sort invocation](https://www.gnu.org/software/coreutils/manual/html_node/sort-invocation.html). Man page: https://man7.org/linux/man-pages/man1/sort.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `sort FILE`, `sort < FILE`, `cat FILE \| sort` | Prints the lines in order. In the C locale, by byte value. The file is not changed. | man7 #DESCRIPTION | yes |
| `-u`, `--unique` | Prints only the first of a run of equal lines. | GNU sort invocation (`-u`) | yes |
| `-n`, `--numeric-sort` | Compares the leading number of each line (or key), so 9 sorts before 42. | GNU sort invocation (`-n`) | yes |
| `-r`, `--reverse` | Reverses the result. `-rn` and `-nr` are the same. | GNU sort invocation (`-r`) | yes |
| `-k2`, `-k 2` | Sorts by the key starting at field 2 (fields split at blanks) to the end of the line. | GNU sort invocation (`-k`) | yes |
| `-k2nr`, `-k2,2nr` | A key with its own ordering letters (`n`, `r`); `,2` ends the key at field 2. | GNU sort invocation ("POS1[,POS2]" and the per-key options) | yes |
| `-t, -k3 -nr` | `-t,` makes the comma the field separator. | GNU sort invocation (`-t`) | yes |
| `sort -nr` on `uniq -c` output | Sorts by the count, biggest first. In World 2 the counts never tie. | GNU sort invocation | yes |

## uniq

GNU manual: [uniq invocation](https://www.gnu.org/software/coreutils/manual/html_node/uniq-invocation.html). Man page: https://man7.org/linux/man-pages/man1/uniq.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `sort f \| uniq` | Drops a line equal to the one just before it. Equal lines must be next to each other, so sort first. | man7 #DESCRIPTION ("Filter adjacent matching lines"; "does not detect repeated lines unless they are adjacent") | yes |
| `-c`, `--count` | Prefixes each line with its count, right-aligned in 7 columns and a space (`      3 brass`). | GNU uniq invocation (`-c`) | yes (byte for byte) |

## wc

GNU manual: [wc invocation](https://www.gnu.org/software/coreutils/manual/html_node/wc-invocation.html). Man page: https://man7.org/linux/man-pages/man1/wc.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `wc -l FILE`, `wc --lines FILE` | Prints the number of newlines and the file name (`5 flow.txt`). | man7 #DESCRIPTION | yes |
| `wc -l < FILE`, `... \| wc -l` | Reading standard input, it prints only the number. | GNU wc invocation | yes |

The goal for counting questions accepts any answer whose first number is the right one, so `wc -l flow.txt` (`5 flow.txt`) and `wc -l < flow.txt` (`5`) both win.

## head and tail

GNU manual: [head invocation](https://www.gnu.org/software/coreutils/manual/html_node/head-invocation.html), [tail invocation](https://www.gnu.org/software/coreutils/manual/html_node/tail-invocation.html). Man pages: https://man7.org/linux/man-pages/man1/head.1.html#DESCRIPTION, https://man7.org/linux/man-pages/man1/tail.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `head FILE` | The first 10 lines. | man7 head #DESCRIPTION | yes |
| `head -n 3`, `-n3`, `--lines=3` | The first 3 lines. | man7 head #DESCRIPTION | yes |
| `head -3` | The obsolete short form of `-n 3`, still accepted by GNU head. | GNU head invocation (the obsolete `-NUM` syntax, accepted only as the first option) | yes |
| `tail -n 2`, `-n2`, `--lines=2`, `-2` | The last 2 lines (same obsolete form). | GNU tail invocation | yes |
| `tail -n +2` | Everything from line 2 on (skips a header line). | man7 tail #DESCRIPTION ("use -n +NUM to skip NUM-1 lines at the start") | yes |

## cut

GNU manual: [cut invocation](https://www.gnu.org/software/coreutils/manual/html_node/cut-invocation.html). Man page: https://man7.org/linux/man-pages/man1/cut.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `cut -d, -f2 FILE` | Splits each line at commas and prints field 2. | man7 #DESCRIPTION (`-d`, `-f`) | yes |
| `-d ','`, `-d","`, `-d ,`, `--delimiter=,` | The same delimiter, written different ways. | man7 #DESCRIPTION | yes |
| `-f 2`, `--fields=2` | The same field list. | man7 #DESCRIPTION | yes |
| `cut -f2 -d, FILE` | Option order doesn't matter. | GNU [Common options](https://www.gnu.org/software/coreutils/manual/html_node/Common-options.html) (getopt) | yes |
| `cut -d' ' -f1 FILE` | A space as the delimiter (quoted). | man7 #DESCRIPTION | yes |

## tee

GNU manual: [tee invocation](https://www.gnu.org/software/coreutils/manual/html_node/tee-invocation.html). Man page: https://man7.org/linux/man-pages/man1/tee.1.html#DESCRIPTION

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `... \| tee FILE` | Copies standard input to FILE (emptying it first) and to standard output. | man7 #DESCRIPTION | yes |
| `... \| tee -a FILE`, `--append` | Appends to FILE instead of emptying it. | man7 #DESCRIPTION (`-a, --append`) | yes |

## echo

| Form | What it does | Doc link | Verified |
| --- | --- | --- | --- |
| `echo TEXT >> FILE` | Prints TEXT and a newline; `>>` adds that line to the end of FILE. Quoting TEXT changes nothing here (no spaces or special characters). | [Bash Builtins #index-echo](https://www.gnu.org/software/bash/manual/html_node/Bash-Builtins.html#index-echo) | yes |

## Differences from real Linux

Found while checking World 2 (2026-12-16). None of them is used by a World 2 answer. These now match real Fedora 45 and are no longer differences: several `-e` patterns, `egrep` and `fgrep` (with the obsolescent warning on stderr), `$?` and `${?}`, and a prompt that shows `op@` and the world's own `/etc/hostname` (for example `op@pipe-works`).

- **`head -c N` / `tail -c N`.** The game ends the cut-off text with a newline; real head prints exactly N bytes (`head -c 10 pump.log` prints `08:00 INFO` with no newline).
- **`xargs`.** Not simulated.
- **A filter with no input.** `grep ERROR` (no file, nothing piped) prints the game's own hint and exits 2; real grep waits for you to type lines on the terminal. On purpose.
