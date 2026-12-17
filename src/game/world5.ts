// World 5, "Service Harbor": systemctl, dnf, rpm and sudo. Three levels and a boss, the last world
// of the game. Every enemy is a challenge judged by src/shell/judge.ts against the pretend machine in
// src/shell/system.ts (services and packages). The state carries from enemy to enemy inside a level,
// and a death restarts the level from its starting services, packages and files.

import type { FsSpec } from '../shell/fs.ts';
import { challengeMaker, type Level, type WorldDef } from './types.ts';
import { isRhel } from '../shell/system.ts';

/** The Red Hat edition's harbor runs RHEL 10 (DNF 4); the general edition's runs Fedora (dnf5). */
const OS = isRhel() ? 'RHEL' : 'Fedora';

export const MAN: Record<string, string> = {
  systemctl: 'systemctl - Control the systemd system and service manager',
  dnf: isRhel() ? 'dnf - DNF Command Reference' : 'dnf5 - DNF5 Package Management Utility',
  rpm: 'rpm - RPM Package Manager',
  sudo: 'sudo, sudoedit - execute a command as another user',
};

const HARBOR_FS: FsSpec = {
  '/etc/hostname': 'service-harbor\n',
  '/tmp': null,
  '/home/op/harbor-notes.txt': 'Service Harbor notes\n- the lighthouse is sshd: keep it lit\n- chronyd keeps the tide clock right\n- crond rings the bells on time\n',
  '/home/op/cargo/manifest.txt': 'jq\nnginx\nhttpd\n',
};

const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w5-l1', name: 'Lighthouse Watch', subtitle: 'Which services are running?', seconds: 9,
  shuffle: [[0, 1], [2, 3], [4, 5]],
  fs: HARBOR_FS, cwd: '/home/op',
  system: { installed: ['httpd', 'firewalld'], services: [{ name: 'firewalld', active: 'active', enabled: true }, { name: 'crond', active: 'failed' }] },
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }],
  enemies: [
    { kind: 'w5buoy', name: 'Blinker Buoy', blurb: 'Flashes a light, but is anyone home on the other end?', rounds: [[ch({ id: 'w5-status-sshd', tier: 1, prompt: 'Type: systemctl status sshd', answers: ['systemctl status sshd', 'systemctl status sshd.service', 'systemctl status --no-pager sshd', 'systemctl --no-pager status sshd.service'], goal: { output: 'query' }, pattern: 'systemctl status <service>', explain: 'systemctl status shows a service\'s state: loaded, enabled at boot or not, and active (running) or not. The .service ending is optional.' })]] },
    { kind: 'w5clam', name: 'Tick-Tock Clam', blurb: 'Snaps shut whenever you ask the time.', rounds: [[ch({ id: 'w5-is-active-chronyd', tier: 1, prompt: 'Type: systemctl is-active chronyd', answers: ['systemctl is-active chronyd', 'systemctl is-active chronyd.service', 'systemctl status chronyd'], goal: { output: 'query' }, pattern: 'systemctl is-active <service>', explain: 'is-active prints one word (active, inactive or failed) and exits 0 only when the service is running. Scripts love it.' })]] },
    { kind: 'w5tug', name: 'Stalled Tug', blurb: 'No smoke from the funnel. Is its engine even on?', rounds: [[ch({ id: 'w5-is-active-httpd', tier: 2, prompt: 'systemctl: is httpd running?', answers: ['systemctl is-active httpd', 'systemctl is-active httpd.service', 'systemctl status httpd', 'systemctl status httpd.service'], goal: { output: 'query', codes: [3] }, pattern: 'systemctl is-active <service>', explain: 'httpd is inactive, so is-active and status exit with status 3. Here a non-zero exit is the answer, not a mistake.' })]] },
    { kind: 'w5barnacle', name: 'Boot Barnacle', blurb: 'Clings to the boot and decides who wakes up with the harbor.', rounds: [[ch({ id: 'w5-is-enabled', tier: 2, prompt: 'systemctl: will firewalld start at boot?', answers: ['systemctl is-enabled firewalld', 'systemctl is-enabled firewalld.service', 'systemctl status firewalld'], goal: { output: 'query' }, pattern: 'systemctl is-enabled <service>', explain: 'is-enabled answers "does it start at boot?" Enabled and running are separate questions: a service can be one without the other.' })]] },
    { kind: 'w5gull', name: 'Manifest Gull', blurb: 'Drops the passenger list into the sea if nobody reads it.', rounds: [[ch({ id: 'w5-list-units', tier: 3, prompt: 'List the service units that are loaded and active', answers: ['systemctl list-units --type=service', 'systemctl list-units --type service', 'systemctl --type=service', 'systemctl list-units --type=service --no-pager'], goal: { output: 'text' }, pattern: 'systemctl list-units --type=service', explain: 'list-units shows the units systemd has loaded and active; --type=service keeps it to services. Add --all to see the inactive ones too.' })]] },
    { kind: 'w5rustcrab', name: 'Rust Crab', blurb: 'Something broke in the night and the crab is hiding it.', rounds: [[ch({ id: 'w5-failed', tier: 3, prompt: 'A service crashed in the night. List only the failed units', answers: ['systemctl --failed', 'systemctl list-units --failed', 'systemctl list-units --state=failed', 'systemctl list-units --state=failed --type=service'], goal: { output: 'text' }, pattern: 'systemctl --failed', explain: '--failed is short for --state=failed. A failed unit gets a red dot in the listing: crond needs looking after.' })]] },
  ],
};

const LEVEL2: Level = {
  id: 'w5-l2', name: 'Engine Room', subtitle: 'Start, stop, enable: with sudo', seconds: 8,
  shuffle: [[2, 4]],
  fs: HARBOR_FS, cwd: '/home/op',
  system: { installed: ['httpd', 'firewalld', 'mariadb-server'], services: [{ name: 'mariadb', active: 'active', enabled: true }, { name: 'crond', active: 'failed' }] },
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'sudo' }, { before: 5, kind: 'coffee' }],
  enemies: [
    { kind: 'w5lantern', name: 'Dim Lantern', blurb: 'A harbor light nobody switched on.', rounds: [[ch({ id: 'w5-start', tier: 1, prompt: 'Type: sudo systemctl start httpd', answers: ['sudo systemctl start httpd', 'sudo systemctl start httpd.service', 'sudo systemctl restart httpd'], goal: { output: 'none' }, pattern: 'sudo systemctl start <service>', explain: 'Changing a service needs root, so sudo goes in front. Without it, systemctl asks polkit: in a terminal you may get an admin password prompt; in a script it fails with "Interactive authentication required".' })]] },
    { kind: 'w5winch', name: 'Churning Winch', blurb: 'Spins and spins, hauling nothing.', rounds: [[ch({ id: 'w5-stop', tier: 2, prompt: 'systemctl: stop the mariadb service', answers: ['sudo systemctl stop mariadb', 'sudo systemctl stop mariadb.service', 'sudo -u root systemctl stop mariadb'], goal: { output: 'none' }, pattern: 'sudo systemctl stop <service>', explain: 'stop ends the service now. It still starts at the next boot if it is enabled.' })]] },
    { kind: 'w5clock', name: 'Tide Clock', blurb: 'Fell over and stopped ringing the hours.', rounds: [[ch({ id: 'w5-restart', tier: 3, prompt: 'crond has failed. Get it running again', answers: ['sudo systemctl restart crond', 'sudo systemctl restart crond.service', 'sudo systemctl start crond'], goal: { output: 'none' }, pattern: 'sudo systemctl restart <service>', explain: 'restart stops a service and starts it again; on a stopped or failed service it simply starts it.' })]] },
    { kind: 'w5bollard', name: 'Loose Bollard', blurb: 'Nothing is tied to it, so it all drifts away at night.', rounds: [[ch({ id: 'w5-enable', tier: 3, prompt: 'httpd runs now, but not after a reboot. Make it start at boot', answers: ['sudo systemctl enable httpd', 'sudo systemctl enable httpd.service', 'sudo systemctl enable --now httpd'], goal: { output: 'none' }, pattern: 'sudo systemctl enable <service>', explain: 'enable makes a link so the service starts at boot. It doesn\'t start it now: that is start, or enable --now.' })]] },
    { kind: 'w5seawall', name: 'Gap Wall', blurb: 'A seawall with a hole that lets anything in.', rounds: [[ch({ id: 'w5-enable-now', tier: 3, prompt: 'Start firewalld now and at every boot, in one command', answers: ['sudo systemctl enable --now firewalld', 'sudo systemctl enable firewalld --now', 'sudo systemctl --now enable firewalld.service', 'sudo systemctl enable firewalld && sudo systemctl start firewalld'], goal: { output: 'none' }, pattern: 'sudo systemctl enable --now <service>', explain: 'enable --now does both jobs: start at boot, and start right now.' })]] },
    { kind: 'w5minnow', name: 'Wind-up Minnow', blurb: 'Winds itself up every morning, wanted or not.', rounds: [[ch({ id: 'w5-disable', tier: 3, prompt: 'mariadb is stopped. Keep it from starting at boot', answers: ['sudo systemctl disable mariadb', 'sudo systemctl disable mariadb.service', 'sudo systemctl disable --now mariadb'], goal: { output: 'none' }, pattern: 'sudo systemctl disable <service>', explain: 'disable removes the boot link. With --now it would also stop the service.' })]] },
  ],
};

const LEVEL3: Level = {
  id: 'w5-l3', name: 'Cargo Docks', subtitle: 'Find, install and remove packages', seconds: 7,
  shuffle: [[0, 1], [2, 6]],
  fs: HARBOR_FS, cwd: '/home/op',
  system: { installed: ['cowsay'] },
  pickups: [{ before: 0, kind: 'man' }, { before: 2, kind: 'coffee' }, { before: 4, kind: 'sudo' }, { before: 6, kind: 'tab' }],
  enemies: [
    { kind: 'w5eel', name: 'Periscope Eel', blurb: 'Pops up from the water and asks what you are looking for.', rounds: [[ch({ id: 'w5-search', tier: 2, prompt: 'dnf: search the repositories for "json"', answers: ['dnf search json', 'dnf search JSON', "dnf search 'json'"], goal: { output: 'text' }, pattern: 'dnf search <word>', explain: 'dnf search looks for your words in package names and summaries, ignoring case. No root needed: it only reads.' })]] },
    { kind: 'w5hermit', name: 'Label Hermit', blurb: 'Carries a shell with a label nobody has read.', rounds: [[ch({ id: 'w5-info', tier: 2, prompt: 'dnf: show the details of the jq package', answers: ['dnf info jq', 'dnf list jq', 'dnf -q info jq'], goal: { output: 'query' }, pattern: 'dnf info <package>', explain: 'dnf info shows a package\'s version, repository and summary, installed or not.' })]] },
    { kind: 'w5crate', name: 'Empty Crate', blurb: 'Rattles because there is nothing inside.', rounds: [[ch({ id: 'w5-install-jq', tier: 2, prompt: 'dnf: install jq without being asked to confirm', answers: ['sudo dnf install -y jq', 'sudo dnf install jq -y', 'sudo dnf -y install jq', 'sudo dnf install --assumeyes jq'], goal: { output: 'none' }, pattern: 'sudo dnf install -y <package>', explain: 'Installing changes the system, so it needs sudo. -y (--assumeyes) answers yes to "Is this ok [y/N]".' })]] },
    { kind: 'w5crane', name: 'Hungry Crane', blurb: 'Its hook swings empty: there is a web server to unload.', rounds: [[ch({ id: 'w5-install-nginx', tier: 3, prompt: 'Install the nginx web server, answering yes for you', answers: ['sudo dnf install -y nginx', 'sudo dnf install nginx -y', 'sudo dnf -y install nginx', 'sudo dnf install --assumeyes nginx'], goal: { output: 'none' }, pattern: 'sudo dnf install -y <package>', explain: `On ${OS} a package that brings a service, like nginx, installs it stopped and disabled. You decide when it runs.` })]] },
    { kind: 'w5puffer', name: 'Packing-List Puffer', blurb: 'Puffs up when nobody checks what came off the boat.', rounds: [[ch({ id: 'w5-rpm-ql', tier: 3, prompt: 'List the files the nginx package installed, with rpm', answers: ['rpm -ql nginx', 'rpm -q -l nginx', 'rpm --query --list nginx', 'rpm -lq nginx'], goal: { output: 'text' }, pattern: 'rpm -ql <package>', explain: 'rpm -q asks the package database; -l lists the files that package put on the disk, like /etc/nginx/nginx.conf.' })]] },
    { kind: 'w5ferry', name: 'Snoozing Ferry', blurb: 'Tied up at the dock, engine cold, passengers waiting.', rounds: [[ch({ id: 'w5-nginx-now', tier: 4, prompt: 'Get nginx running now and after every reboot', answers: ['sudo systemctl enable --now nginx', 'sudo systemctl enable nginx --now', 'sudo systemctl enable --now nginx.service', 'sudo systemctl enable nginx && sudo systemctl start nginx'], goal: { output: 'none' }, pattern: 'sudo systemctl enable --now <service>', explain: 'Install with dnf, then run with systemctl: the two halves of putting software to work.' })]] },
    { kind: 'w5calf', name: 'Stowaway Calf', blurb: 'Snuck aboard in a crate and only says "moo".', rounds: [[ch({ id: 'w5-remove', tier: 3, prompt: 'The cowsay package isn\'t needed. Remove it, answering yes for you', answers: ['sudo dnf remove -y cowsay', 'sudo dnf remove cowsay -y', 'sudo dnf -y remove cowsay', 'sudo dnf remove --assumeyes cowsay'], goal: { output: 'none' }, pattern: 'sudo dnf remove -y <package>', explain: 'dnf remove uninstalls a package and the files it brought. Like install, it needs sudo and takes -y.' })]] },
  ],
};

const BOSS: Level = {
  id: 'w5-boss', name: 'The Fog Kraken', subtitle: 'Boss: three rounds, several commands on one timer', seconds: 6, boss: true,
  fs: HARBOR_FS, cwd: '/home/op',
  system: { installed: ['nginx', 'cowsay'], services: [{ name: 'nginx', active: 'active', enabled: true }] },
  pickups: [{ before: 0, kind: 'coffee' }],
  enemies: [
    {
      kind: 'w5kraken', name: 'The Fog Kraken', blurb: 'Rose out of the fog and grabbed the harbor\'s web server.',
      rounds: [
        [
          ch({ id: 'w5-boss-disable', tier: 3, prompt: 'The kraken\'s nginx holds the berth. Stop it now and at boot, in one command', answers: ['sudo systemctl disable --now nginx', 'sudo systemctl disable nginx --now', 'sudo systemctl disable --now nginx.service', 'sudo systemctl stop nginx && sudo systemctl disable nginx'], goal: { output: 'none' }, pattern: 'sudo systemctl disable --now <service>', explain: 'disable --now is enable --now in reverse: stopped now, and stays stopped after a reboot.' }),
          ch({ id: 'w5-boss-remove', tier: 3, prompt: 'Remove the nginx package, answering yes for you', answers: ['sudo dnf remove -y nginx', 'sudo dnf remove nginx -y', 'sudo dnf -y remove nginx', 'sudo dnf remove --assumeyes nginx'], goal: { output: 'none' }, pattern: 'sudo dnf remove -y <package>', explain: 'Stop the service before you remove its package.' }),
        ],
        [
          ch({ id: 'w5-boss-install', tier: 3, prompt: 'Install the Apache web server, httpd, answering yes for you', answers: ['sudo dnf install -y httpd', 'sudo dnf install httpd -y', 'sudo dnf -y install httpd', 'sudo dnf install --assumeyes httpd'], goal: { output: 'none' }, pattern: 'sudo dnf install -y <package>', explain: 'The right ship for the berth.' }),
          ch({ id: 'w5-boss-enable', tier: 4, prompt: 'Make httpd run now and after every reboot', answers: ['sudo systemctl enable --now httpd', 'sudo systemctl enable httpd --now', 'sudo systemctl enable --now httpd.service', 'sudo systemctl enable httpd && sudo systemctl start httpd'], goal: { output: 'none' }, pattern: 'sudo systemctl enable --now <service>', explain: 'Installed, enabled, started.' }),
          ch({ id: 'w5-boss-check', tier: 3, prompt: 'Check that httpd is active', answers: ['systemctl is-active httpd', 'systemctl is-active httpd.service', 'systemctl status httpd'], goal: { output: 'query' }, pattern: 'systemctl is-active <service>', explain: 'Always check: "active" means it really is running.' }),
        ],
        [
          ch({ id: 'w5-boss-cowsay', tier: 3, prompt: 'Remove the stowaway package cowsay, answering yes for you', answers: ['sudo dnf remove -y cowsay', 'sudo dnf remove cowsay -y', 'sudo dnf -y remove cowsay', 'sudo dnf remove --assumeyes cowsay'], goal: { output: 'none' }, pattern: 'sudo dnf remove -y <package>', explain: 'Fewer packages, fewer things to patch.' }),
          ch({ id: 'w5-boss-gone', tier: 4, prompt: 'Prove cowsay is gone by asking the package database', answers: ['rpm -q cowsay', 'rpm --query cowsay', 'rpm -qi cowsay', 'dnf list --installed cowsay'], goal: { output: 'query', codes: [1] }, pattern: 'rpm -q <package>', explain: '"package cowsay is not installed", exit status 1: this time a failure is exactly the proof you wanted.' }),
        ],
      ],
    },
  ],
};

export const WORLD5: WorldDef = {
  n: 5, id: 'w5', name: 'Service Harbor', skill: 'services and packages: systemctl, dnf, rpm, sudo',
  tagline: 'Keep the harbor\'s services running and its software shipshape.',
  levels: [LEVEL1, LEVEL2, LEVEL3, BOSS], man: MAN,
  learn: ['Check services with systemctl: status, is-active, is-enabled, --failed', 'Start, stop, restart, enable and disable services with sudo systemctl', 'Search, inspect, install and remove packages with dnf, and ask the package database with rpm -q'],
  canNow: [
    { cmds: ['systemctl'], text: 'check a service (status, is-active, is-enabled, --failed) and start, stop, enable or disable it' },
    { cmds: ['sudo'], text: 'tell which commands change the system and need sudo, and which only read and don\'t' },
    { cmds: ['dnf', 'rpm'], text: 'search, inspect, install and remove packages with dnf, and check what is installed with rpm -q' },
  ],
  cheat: [
    ['systemctl status <service>', 'loaded? enabled at boot? running?'],
    ['systemctl is-active · is-enabled <service>', 'one word each; exit 0 only for active / enabled'],
    ['systemctl --failed', 'the units that failed'],
    ['sudo systemctl start · stop · restart <service>', 'now, for this boot'],
    ['sudo systemctl enable --now <service>', 'start at every boot, and start right now'],
    ['sudo systemctl disable --now <service>', 'stop now, and stay stopped after a reboot'],
    ['dnf search <word> · dnf info <package>', 'find a package · its version, repository and summary'],
    ['sudo dnf install -y · remove -y <package>', 'install · remove, answering yes'],
    ['rpm -q <package> · rpm -ql <package>', 'installed? · the files it installed'],
  ],
  clear: {
    title: '0. Every world is running.',
    text: 'The Fog Kraken sank back into the sea and the lighthouse is lit. From Shell Street to Service Harbor you found your way around files, piped text, set permissions, searched with find and grep, and ran services and packages with systemctl, dnf and sudo. That is a real Linux toolkit, and it is yours now. Go and use it on a real machine.',
  },
  free: {
    hint: 'Try anything: `systemctl status sshd`, `systemctl list-units --type=service`, `systemctl --failed`, `dnf search web`, `sudo dnf install -y tree`, `rpm -q bash`…',
    note: 'A fresh copy of the harbor: httpd is installed but stopped, crond has failed, and the repository has a few packages to try. Pick a challenge on the left any time.',
  },
};
