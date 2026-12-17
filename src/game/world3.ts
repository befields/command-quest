// World 3, "Permission Peak": users, groups and permissions. Read the locks (whoami, id, ls -l),
// change them (chmod, octal and symbolic), borrow root (sudo, chown, chgrp, sudo tee), then the
// Root Troll at the summit. Three levels and a boss, judged by src/shell/judge.ts; the files carry
// from enemy to enemy inside a level, and a death restarts the level from its starting files.

import type { FsSpec } from '../shell/fs.ts';
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = {
  whoami: 'whoami - print effective user name',
  id: 'id - print real and effective user and group IDs',
  ls: 'ls - list directory contents',
  chmod: 'chmod - change file mode bits',
  chown: 'chown - change file owner and group',
  chgrp: 'chgrp - change group ownership',
  sudo: 'sudo, sudoedit — execute a command as another user',
  tee: 'tee - read from standard input and write to standard output and files',
  echo: 'echo - display a line of text',
  cat: 'cat - concatenate files and print on the standard output',
  bash: 'bash - GNU Bourne-Again SHell',
};

const ch = challengeMaker(MAN);

/** A machine laid out like a real one: root owns the system folders, op owns their home. */
const BASE: FsSpec = {
  '/': { dir: true, owner: 'root' },
  '/home': { dir: true, owner: 'root' },
  '/home/op': { dir: true, owner: 'op' },
  '/etc': { dir: true, owner: 'root' },
  '/etc/hostname': { content: 'permission-peak\n', owner: 'root' },
  '/etc/motd': { content: 'Welcome to Permission Peak.\n', owner: 'root' },
  '/srv': { dir: true, owner: 'root' },
  '/opt': { dir: true, owner: 'root' },
  '/tmp': { dir: true, owner: 'root', mode: 0o1777 },
};

// ---------------------------------------------------------------- Level 1: reading the locks
const LEVEL1: Level = {
  id: 'w3-l1', name: 'Trailhead Locks', subtitle: 'Who am I? Who may do what?', seconds: 9,
  vary: { 'deploy.sh': ['deploy.sh', 'setup.sh', 'launch.sh'], summit: ['summit', 'ridge', 'cairn'] }, shuffle: [[0, 1, 2], [3, 4], [5, 6]],
  fs: {
    ...BASE,
    '/home/op/notes.txt': 'Trail notes\n- r is read, w is write, x is run\n- owner, group, others: three sets of rwx\n',
    '/home/op/deploy.sh': '#!/bin/bash\necho deployed\n',
    '/home/op/diary.txt': { content: 'Day 1: the summit looks far.\n', mode: 0o600 },
    '/home/op/trail': null,
    '/srv/summit': { dir: true, owner: 'root', mode: 0o700 },
    '/srv/summit/flag.txt': { content: 'You reached the summit.\n', owner: 'root', mode: 0o600 },
  },
  cwd: '/home/op',
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }, { before: 6, kind: 'man' }],
  enemies: [
    { kind: 'w3-mirror', name: 'Foggy Mirror', blurb: 'It forgot whose face it shows.', rounds: [[ch({ id: 'w3-whoami', tier: 1, prompt: 'Type: whoami', answers: ['whoami', 'id -un', 'id -u -n', 'echo $USER'], goal: { output: 'text', match: 'exact' }, pattern: 'whoami', explain: 'whoami prints the user your commands run as. Here that is op, an ordinary user.' })]] },
    { kind: 'w3-beetle', name: 'Badge Beetle', blurb: 'Carries an ID card nobody can read.', rounds: [[ch({ id: 'w3-id', tier: 1, prompt: 'Type: id', answers: ['id', 'id op', 'id $USER', 'id "$USER"'], goal: { output: 'text', match: 'exact' }, pattern: 'id', explain: 'id shows your user number (uid), your main group (gid) and every group you belong to: op and wheel.' })]] },
    { kind: 'w3-goblin', name: 'Lock Goblin', blurb: 'Hangs little padlocks on every file.', rounds: [[ch({ id: 'w3-ls-l', tier: 1, prompt: 'Type: ls -l', answers: ['ls -l', 'ls -l .', 'ls -lh', 'ls -l /home/op'], goal: { output: 'list', long: true }, pattern: 'ls -l', explain: '-rw-r--r-- reads as: a file (-), then rwx for the owner, the group and everyone else. A dash means "not allowed".' })]] },
    { kind: 'w3-trio', name: 'Roped Trio', blurb: 'Three snowballs tied together, like a group.', rounds: [[ch({ id: 'w3-id-gn', tier: 2, prompt: 'bash: show just the names of your groups', answers: ['id -Gn', 'id -nG', 'id -G -n', 'id --groups --name'], goal: { output: 'text', match: 'exact' }, pattern: 'id -Gn', explain: 'id -G lists your groups, -n prints names instead of numbers. Being in wheel is what lets op use sudo on Fedora and RHEL.' })]] },
    { kind: 'w3-script', name: 'Sleepy Script', blurb: 'A script that can\'t wake up and run.', rounds: [[ch({ id: 'w3-ls-deploy', tier: 2, prompt: 'bash: long-list deploy.sh', answers: ['ls -l deploy.sh', 'ls -l ./deploy.sh', 'ls -lh deploy.sh', 'ls -l ~/deploy.sh'], goal: { output: 'list', long: true }, pattern: 'ls -l <file>', explain: 'rw-r--r-- has no x anywhere, so nobody may run deploy.sh yet. In octal that is 644: r=4, w=2, x=1, added up per set.' })]] },
    { kind: 'w3-pane', name: 'Frost Pane', blurb: 'Ices over the system folders so you can\'t see who owns them.', rounds: [[ch({ id: 'w3-ls-srv', tier: 3, prompt: 'List /srv in long format and see who owns what is there', answers: ['ls -l /srv', 'ls -l /srv/', 'ls -lh /srv', 'ls -la /srv'], goal: { output: 'list', long: true }, pattern: 'ls -l <folder>', explain: 'summit belongs to root and its mode is rwx------ (700): only root may look inside.' })]] },
    { kind: 'w3-gatekeeper', name: 'Keyless Gatekeeper', blurb: 'Guards a folder you may see but not enter.', rounds: [[ch({ id: 'w3-ls-ld', tier: 3, prompt: 'Show the details of the folder /srv/summit itself, not what is inside', answers: ['ls -ld /srv/summit', 'ls -ld /srv/summit/', 'ls -l -d /srv/summit', 'ls -dl /srv/summit', 'ls --directory -l /srv/summit'], goal: { output: 'list', long: true }, pattern: 'ls -ld <folder>', explain: 'ls -d lists the folder itself. You can always read a folder\'s own lock; ls -l /srv/summit would say Permission denied.' })]] },
  ],
};

// ---------------------------------------------------------------- Level 2: chmod
const LEVEL2: Level = {
  id: 'w3-l2', name: 'Switchback Gates', subtitle: 'chmod: change who may read, write and run', seconds: 7.5,
  vary: { 'deploy.sh': ['deploy.sh', 'setup.sh', 'launch.sh'], 'diary.txt': ['diary.txt', 'journal.txt', 'private.txt'], 'map.txt': ['map.txt', 'route.txt', 'plan.txt'], 'notes.txt': ['notes.txt', 'readme.txt', 'list.txt'], 'hello.sh': ['hello.sh', 'greet.sh', 'wave.sh'] }, shuffle: [[2, 3, 4]],
  fs: {
    ...BASE,
    '/home/op/deploy.sh': '#!/bin/bash\necho deployed\n',
    '/home/op/hello.sh': '#!/bin/bash\necho hello from the peak\n',
    '/home/op/diary.txt': 'Day 1: the summit looks far.\nDay 2: my legs disagree.\n',
    '/home/op/map.txt': { content: 'Trailhead > Switchbacks > Ridge > Summit\n', mode: 0o666 },
    '/home/op/notes.txt': { content: 'Wear two pairs of socks.\n', mode: 0o640 },
  },
  cwd: '/home/op',
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'sudo' }, { before: 5, kind: 'coffee' }],
  enemies: [
    { kind: 'w3-gear', name: 'Frozen Gear', blurb: 'Can\'t turn until someone lets it run.', rounds: [[ch({ id: 'w3-chmod-x', tier: 2, prompt: 'bash: make deploy.sh executable', answers: ['chmod +x deploy.sh', 'chmod a+x deploy.sh', 'chmod 755 deploy.sh', 'chmod ugo+x deploy.sh', 'chmod 0755 deploy.sh'], goal: { output: 'none' }, pattern: 'chmod +x <file>', explain: 'chmod +x adds the x (run) bit for everyone: rw-r--r-- (644) becomes rwxr-xr-x (755).' })]] },
    { kind: 'w3-marmot', name: 'Launch Marmot', blurb: 'Only pops out when a script really runs.', rounds: [[{ ...ch({ id: 'w3-run', tier: 2, prompt: 'bash: run deploy.sh from this folder', answers: ['./deploy.sh', '~/deploy.sh', '/home/op/deploy.sh'], goal: { output: 'text', match: 'exact' }, pattern: './<script>', explain: 'The shell doesn\'t look for programs in the current folder, so you give a path: ./deploy.sh. It runs only with the x bit set.', commands: ['./deploy.sh'] }), man: [MAN.bash] }]] },
    { kind: 'w3-owl', name: 'Peeking Snow Owl', blurb: 'Reads every diary that isn\'t locked.', rounds: [[ch({ id: 'w3-chmod-600', tier: 3, prompt: 'Make diary.txt private: read and write for you, nothing for anyone else', answers: ['chmod 600 diary.txt', 'chmod 0600 diary.txt', 'chmod u=rw,go= diary.txt', 'chmod go-rw diary.txt', 'chmod og-r diary.txt'], goal: { output: 'none' }, pattern: 'chmod 600 <file>', explain: '600: the owner gets 4+2 (rw), the group 0, others 0. Your secrets stay yours.' })]] },
    { kind: 'w3-imp', name: 'Scribble Imp', blurb: 'Writes on anything everyone may write.', rounds: [[ch({ id: 'w3-chmod-go-w', tier: 3, prompt: 'Take write permission away from the group and others on map.txt', answers: ['chmod go-w map.txt', 'chmod og-w map.txt', 'chmod g-w,o-w map.txt', 'chmod 644 map.txt', 'chmod u=rw,go=r map.txt'], goal: { output: 'none' }, pattern: 'chmod go-w <file>', explain: 'Symbolic modes: who (u, g, o, a), then - to take away or + to add, then which bits. go-w turns 666 into 644.' })]] },
    { kind: 'w3-penguin', name: 'Hush Penguin', blurb: 'Hides the notes from everyone outside the group.', rounds: [[ch({ id: 'w3-chmod-a-r', tier: 3, prompt: 'Let everyone read notes.txt', answers: ['chmod a+r notes.txt', 'chmod o+r notes.txt', 'chmod +r notes.txt', 'chmod 644 notes.txt', 'chmod ugo+r notes.txt'], goal: { output: 'none' }, pattern: 'chmod a+r <file>', explain: 'a means all three sets. notes.txt was rw-r----- (640); a+r makes it rw-r--r-- (644).' })]] },
    { kind: 'w3-goblin', name: 'Lock Goblin Chief', blurb: 'Wants a script only its owner may run.', rounds: [[ch({ id: 'w3-chmod-u-x-run', tier: 4, prompt: 'In one line: let only you run hello.sh, then run it', answers: ['chmod u+x hello.sh && ./hello.sh', 'chmod 744 hello.sh && ./hello.sh', 'chmod u+x hello.sh; ./hello.sh', 'chmod u+x hello.sh && ~/hello.sh', 'chmod u=rwx hello.sh && ./hello.sh'], goal: { output: 'text', match: 'exact' }, pattern: 'chmod u+x <file> && ./<file>', explain: 'u+x adds x for the owner only: rwxr--r-- (744). chmod +x would let everyone run it.' })]] },
  ],
};

// ---------------------------------------------------------------- Level 3: root ridge
const LEVEL3: Level = {
  id: 'w3-l3', name: 'Root Ridge', subtitle: 'sudo, chown, chgrp and sudo tee', seconds: 6.2,
  vary: { 'team.txt': ['team.txt', 'crew.txt', 'staff.txt'], 'app.conf': ['app.conf', 'site.conf', 'main.conf'], 'key.txt': ['key.txt', 'token.txt', 'code.txt'], vault: ['vault', 'safe', 'locker'] }, shuffle: [[0, 1, 2]],
  fs: {
    ...BASE,
    '/home/op/team.txt': 'Rope team: op, deploy, web\n',
    '/home/op/app.conf': 'port=8080\n',
    '/srv/vault': { dir: true, owner: 'root', mode: 0o700 },
    '/srv/vault/key.txt': { content: 'The summit key is shaped like a snowflake.\n', owner: 'root', mode: 0o600 },
    '/srv/www': { dir: true, owner: 'root' },
    '/srv/www/index.html': { content: '<h1>Permission Peak</h1>\n', owner: 'root' },
  },
  cwd: '/home/op',
  pickups: [{ before: 0, kind: 'man' }, { before: 2, kind: 'coffee' }, { before: 4, kind: 'sudo' }],
  enemies: [
    { kind: 'w3-crab', name: 'Vault Crab', blurb: 'Hides in a shell only root may open.', rounds: [[ch({ id: 'w3-sudo-cat', tier: 2, prompt: 'bash: as root, read /srv/vault/key.txt', answers: ['sudo cat /srv/vault/key.txt', 'sudo cat -n /srv/vault/key.txt', 'sudo -u root cat /srv/vault/key.txt', 'sudo -- cat /srv/vault/key.txt'], goal: { output: 'show' }, pattern: 'sudo <command>', explain: 'sudo runs one command as root. op may use it because op is in the wheel group. Plain cat says Permission denied.' })]] },
    { kind: 'w3-knot', name: 'Lost Rope Knot', blurb: 'A file that belongs to the wrong rope team.', rounds: [[ch({ id: 'w3-chgrp', tier: 2, prompt: 'bash: put team.txt in the wheel group', answers: ['chgrp wheel team.txt', 'chown :wheel team.txt', 'chown op:wheel team.txt', 'sudo chgrp wheel team.txt', 'chgrp wheel ./team.txt'], goal: { output: 'none' }, pattern: 'chgrp <group> <file>', explain: 'chgrp changes a file\'s group. You own team.txt and you are in wheel, so you don\'t even need sudo.' })]] },
    { kind: 'w3-flag', name: 'Claim Flag', blurb: 'Planted on a file by the wrong owner.', rounds: [[ch({ id: 'w3-chown-user', tier: 3, prompt: 'Make the user web the owner of app.conf (keep its group)', answers: ['sudo chown web app.conf', 'sudo chown web ./app.conf', 'sudo chown web ~/app.conf', 'sudo chown web:op app.conf', 'sudo chown -v web app.conf'], goal: { output: 'none' }, pattern: 'sudo chown <user> <file>', explain: 'Only root may give a file away, even your own: chown without sudo says Operation not permitted.' })]] },
    { kind: 'w3-tee', name: 'Tee Totem', blurb: 'A T-shaped pipe: one stream in, two out.', rounds: [[ch({ id: 'w3-sudo-tee', tier: 3, prompt: 'Replace what /etc/motd says with the line: summit open (root owns the file)', answers: ['echo "summit open" | sudo tee /etc/motd', "echo 'summit open' | sudo tee /etc/motd", 'echo summit open | sudo tee /etc/motd', 'echo "summit open" | sudo tee /etc/motd > /dev/null'], goal: { output: 'none' }, pattern: 'echo <text> | sudo tee <file>', explain: 'sudo echo x > /etc/motd fails: your shell opens the > file as you, before sudo starts. tee opens it itself, as root.' })]] },
    { kind: 'w3-scribe', name: 'Snow Scribe', blurb: 'Keeps adding notes to the welcome sign.', rounds: [[ch({ id: 'w3-sudo-tee-a', tier: 3, prompt: 'Add the line "trail: icy" to the end of /etc/motd, keeping what is there', answers: ['echo "trail: icy" | sudo tee -a /etc/motd', "echo 'trail: icy' | sudo tee -a /etc/motd", 'echo "trail: icy" | sudo tee --append /etc/motd', 'echo trail: icy | sudo tee -a /etc/motd > /dev/null'], goal: { output: 'none' }, pattern: 'echo <text> | sudo tee -a <file>', explain: 'tee -a appends, like >>. Without -a, tee empties the file first, like >.' })]] },
    { kind: 'w3-spider', name: 'Web Spider', blurb: 'The web server can\'t reach a page owned by root.', rounds: [[ch({ id: 'w3-chown-apache', tier: 4, prompt: 'The web server runs as the user apache. Make apache the owner and the group of /srv/www/index.html', answers: ['sudo chown apache:apache /srv/www/index.html', 'sudo chown apache: /srv/www/index.html', 'sudo chown -c apache:apache /srv/www/index.html', 'sudo chown apache /srv/www/index.html && sudo chgrp apache /srv/www/index.html'], goal: { output: 'none' }, pattern: 'sudo chown <user>:<group> <file>', explain: 'chown user:group sets both at once. user: with nothing after the colon means "and that user\'s own group".' })]] },
  ],
};

// ---------------------------------------------------------------- Boss: the Root Troll
const BOSS: Level = {
  id: 'w3-boss', name: 'The Root Troll', subtitle: 'Boss: three rounds, several commands on one timer', seconds: 5, boss: true,
  vary: { 'peak.conf': ['peak.conf', 'gate.conf', 'pass.conf'] },
  fs: {
    ...BASE,
    '/opt/peak': { dir: true, owner: 'root' },
    '/opt/peak/deploy.sh': { content: '#!/bin/bash\n# raise the summit flag\necho "summit reached by:"\nwhoami\n', owner: 'nobody', mode: 0o600 },
    '/etc/peak.conf': { content: 'gate=closed\n', owner: 'op', mode: 0o666 },
  },
  cwd: '/home/op',
  pickups: [{ before: 0, kind: 'coffee' }],
  enemies: [
    {
      kind: 'w3-troll', name: 'The Root Troll', blurb: 'It grabbed root\'s keys and scrambled every lock on the summit.',
      rounds: [
        [
          ch({ id: 'w3-boss-chown', tier: 3, prompt: 'Make the user deploy and the group deploy own /opt/peak/deploy.sh', answers: ['sudo chown deploy:deploy /opt/peak/deploy.sh', 'sudo chown deploy: /opt/peak/deploy.sh', 'sudo chown -v deploy:deploy /opt/peak/deploy.sh'], goal: { output: 'none' }, pattern: 'sudo chown <user>:<group> <file>', explain: 'The deploy script belongs to deploy now, not to nobody.' }),
          ch({ id: 'w3-boss-chmod', tier: 4, prompt: 'Its owner may read, write and run it; its group may read and run it; others get nothing', answers: ['sudo chmod 750 /opt/peak/deploy.sh', 'sudo chmod 0750 /opt/peak/deploy.sh', 'sudo chmod u=rwx,g=rx,o= /opt/peak/deploy.sh'], goal: { output: 'none' }, pattern: 'sudo chmod <mode> <file>', explain: 'rwx r-x --- is 7 5 0. You aren\'t the owner, so chmod needs sudo too.' }),
        ],
        [
          ch({ id: 'w3-boss-conf-chown', tier: 3, prompt: 'Anyone may write /etc/peak.conf! First give it to user root and group root', answers: ['sudo chown root:root /etc/peak.conf', 'sudo chown root: /etc/peak.conf', 'sudo chown root /etc/peak.conf && sudo chgrp root /etc/peak.conf'], goal: { output: 'none' }, pattern: 'sudo chown <user>:<group> <file>', explain: 'System settings belong to root.' }),
          ch({ id: 'w3-boss-conf-chmod', tier: 4, prompt: 'Now only its owner may write it, and everyone may still read it', answers: ['sudo chmod 644 /etc/peak.conf', 'sudo chmod go-w /etc/peak.conf', 'sudo chmod u=rw,go=r /etc/peak.conf'], goal: { output: 'none' }, pattern: 'sudo chmod 644 <file>', explain: 'rw-r--r-- (644): the usual mode for a settings file.' }),
          ch({ id: 'w3-boss-conf-tee', tier: 4, prompt: 'Add the line gate=open to the end of it', answers: ['echo gate=open | sudo tee -a /etc/peak.conf', 'echo "gate=open" | sudo tee -a /etc/peak.conf', 'echo gate=open | sudo tee --append /etc/peak.conf > /dev/null'], goal: { output: 'none' }, pattern: 'echo <text> | sudo tee -a <file>', explain: 'Only root may write it now, so the line goes in through sudo tee -a.' }),
        ],
        [
          ch({ id: 'w3-boss-ls', tier: 3, prompt: 'Check the locks: list /opt/peak in long format', answers: ['ls -l /opt/peak', 'ls -l /opt/peak/', 'ls -lh /opt/peak', 'ls -la /opt/peak'], goal: { output: 'list', long: true }, pattern: 'ls -l <folder>', explain: '-rwxr-x--- 1 deploy deploy: the right owner and the right lock.' }),
          ch({ id: 'w3-boss-run', tier: 4, prompt: 'Run /opt/peak/deploy.sh as the user deploy', answers: ['sudo -u deploy /opt/peak/deploy.sh', 'sudo -u deploy -- /opt/peak/deploy.sh', 'cd /opt/peak && sudo -u deploy ./deploy.sh'], goal: { output: 'text', match: 'exact' }, pattern: 'sudo -u <user> <command>', explain: 'sudo -u runs a command as any user, not just root; the script\'s whoami says deploy. Next, in Seeker\'s Woods: find files anywhere with find and grep -r.' }),
        ],
      ],
    },
  ],
};

export const WORLD3: WorldDef = {
  n: 3, id: 'w3', name: 'Permission Peak', skill: 'users and permissions: whoami, id, ls -l, chmod, chown, chgrp, sudo',
  tagline: 'Read the rwx locks and decide who may do what.',
  levels: [LEVEL1, LEVEL2, LEVEL3, BOSS], man: MAN,
  learn: ['Read who may do what: whoami, id, ls -l and its permission letters', 'Change permissions with chmod, in octal (600, 755) and symbolic (u+x, go-w) forms', 'Use sudo carefully: chown, chgrp and sudo tee for files root owns'],
  canNow: [
    { cmds: ['whoami', 'id', 'ls'], text: 'read a file\'s owner, group and permission letters with ls -l, and your own groups with id' },
    { cmds: ['chmod'], text: 'change permissions with chmod, in octal (600, 755) or symbolic (u+x, go-w) form, and run a script with ./' },
    { cmds: ['sudo', 'chown', 'chgrp', 'tee'], text: 'borrow root with sudo to change an owner (chown, chgrp) or write a root file with sudo tee' },
  ],
  cheat: [
    ['whoami · id · id -Gn', 'your user · user, groups and numbers · just your group names'],
    ['ls -l <file> · ls -ld <folder>', 'owner, group and permissions · of the folder itself'],
    ['rwx = 4+2+1', 'read, write, run; one digit each for owner, group, others'],
    ['chmod 600 <file> · chmod 755 <file>', 'only you read and write · everyone reads and runs, only you write'],
    ['chmod u+x · go-w · a+r', 'you may run · group and others can\'t write · everyone may read'],
    ['./script.sh', 'run a script from this folder (it needs the x bit)'],
    ['sudo <cmd> · sudo -u <user> <cmd>', 'run as root · run as another user'],
    ['sudo chown <user>:<group> <file>', 'give a file to a user and group'],
    ['echo <text> | sudo tee -a <file>', 'add a line to a file root owns (sudo echo > would fail)'],
  ],
  clear: { title: '0. Permission Peak is secured.', text: 'The Root Troll handed back root\'s keys. You read locks with ls -l and id, changed them with chmod, gave files away with chown and chgrp, and wrote root\'s files the right way with sudo tee. Next: Seeker\'s Woods, where find and grep -r track down any file.' },
  free: { hint: 'Try anything: `ls -l`, `id`, `chmod +x deploy.sh`, `./deploy.sh`, `sudo cat /srv/summit/flag.txt`, `sudo chown web notes.txt`…', note: 'A fresh copy of Permission Peak\'s trailhead files. Pick a challenge on the left any time.' },
};
