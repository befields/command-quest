// Unit tests for what the real-bash differential tests can't run here: users and sudo, chown,
// services and packages, and the judge's new goals and typing feedback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { judge, tokenHit } from '../src/shell/judge.ts';

const sh = () => Shell.fromSpec({
  '/home/op/app.log': 'INFO a\nERROR b\nERROR c\n', '/home/op/deploy.sh': 'echo deployed\n',
  '/srv/vault': { dir: true, mode: 0o700, owner: 'root' }, '/srv/vault/key.txt': { content: 'k\n', mode: 0o600, owner: 'root' },
  '/etc/motd': { content: 'hi\n', owner: 'root' }, '/etc': { dir: true, owner: 'root' },
}, '/home/op', { installed: ['httpd'] });

test('sudo runs one command as root; the redirection is still yours', () => {
  const s = sh();
  assert.equal(s.run('cat /srv/vault/key.txt').stderr, 'cat: /srv/vault/key.txt: Permission denied');
  assert.equal(s.run('sudo cat /srv/vault/key.txt').stdout, 'k');
  assert.equal(s.run('whoami').stdout, 'op'); assert.equal(s.run('sudo whoami').stdout, 'root');
  assert.equal(s.run('sudo echo x > /etc/new').stderr, 'bash: /etc/new: Permission denied');
  // an existing file the login user can't write: the shell refuses before sudo runs
  assert.equal(s.run('sudo echo x > /etc/motd').stderr, 'bash: /etc/motd: Permission denied');
  assert.equal(s.run('cat /etc/motd').stdout, 'hi');
  assert.equal(s.run('echo x | sudo tee /etc/new').code, 0);
  assert.equal(s.fs.get(['etc', 'new'])?.owner, 'root');
  assert.equal(s.run('sudo cd /srv').stderr, 'sudo: cd: command not found');
  assert.match(s.run('sudo').stderr, /^usage: sudo/);
  assert.equal(s.run('sudo -u nobody whoami').stdout, 'nobody');
});

test('chown needs root; chmod needs the owner', () => {
  const s = sh();
  assert.equal(s.run('chown root app.log').stderr, "chown: changing ownership of 'app.log': Operation not permitted");
  assert.equal(s.run('chmod 600 /etc/motd').stderr, "chmod: changing permissions of '/etc/motd': Operation not permitted");
  assert.equal(s.run('sudo chown web:web app.log').code, 0);
  assert.equal(s.fs.get(['home', 'op', 'app.log'])?.owner, 'web');
  assert.equal(s.run('chown bob app.log').stderr, "chown: invalid user: 'bob'");
  assert.equal(s.run('ls -l app.log').stdout.slice(0, 22), '-rw-r--r-- 1 web web  ');
});

test('scripts run only when executable', () => {
  const s = sh();
  assert.equal(s.run('./deploy.sh').stderr, 'bash: ./deploy.sh: Permission denied');
  assert.equal(s.run('./deploy.sh').code, 126);
  assert.equal(s.run('chmod u+x deploy.sh && ./deploy.sh').stdout, 'deployed');
  assert.equal(s.run('./nope.sh').code, 127);
});

test('systemctl: status codes, root for changes, enable --now', () => {
  const s = sh();
  assert.equal(s.run('systemctl status sshd').code, 0);
  assert.equal(s.run('systemctl status httpd').code, 3);
  assert.equal(s.run('systemctl status nope').code, 4);
  assert.equal(s.run('systemctl is-active httpd').stdout, 'inactive');
  assert.equal(s.run('systemctl is-active httpd').code, 3);
  assert.equal(s.run('systemctl start httpd').code, 1);
  assert.match(s.run('systemctl start httpd').stderr, /Interactive authentication required/);
  assert.equal(s.run('sudo systemctl start nope').code, 5);
  assert.equal(s.run('sudo systemctl enable --now httpd.service').code, 0);
  assert.equal(s.run('systemctl is-active httpd').stdout, 'active');
  assert.equal(s.run('systemctl is-enabled httpd').stdout, 'enabled');
  assert.equal(s.run('sudo systemctl stop httpd && systemctl is-active httpd').stdout, 'inactive');
});

test('dnf and rpm', () => {
  const s = sh();
  assert.match(s.run('dnf install nginx').stderr, /superuser privileges/);
  assert.equal(s.run('rpm -q nginx').stdout, 'package nginx is not installed');
  assert.equal(s.run('rpm -q nginx').code, 1);
  assert.equal(s.run('sudo dnf install -y nginx').code, 0);
  assert.equal(s.run('rpm -q nginx').code, 0);
  assert.ok(s.fs.get(['etc', 'nginx', 'nginx.conf']));
  assert.equal(s.run('systemctl is-enabled nginx').stdout, 'disabled');
  assert.match(s.run('sudo dnf install -y nginx').stdout, /already installed/);
  assert.equal(s.run('sudo dnf install -y nosuchpkg').code, 1);
  assert.equal(s.run('sudo dnf remove -y nginx').code, 0);
  assert.equal(s.sys.services.has('nginx'), false);
  assert.equal(s.run('dnf list --installed httpd').code, 0);
});

test('judge: text goals, query goals, mode and service reasons', () => {
  const s = sh();
  assert.ok(judge(s, 'grep -c ERROR app.log', { output: 'text', match: 'number' }, 'grep ERROR app.log | wc -l').win);
  assert.ok(judge(s, 'grep -c ERROR app.log', { output: 'text', match: 'number' }, 'wc -l app.log').win === false);
  assert.ok(judge(s, 'grep ERROR app.log', { output: 'text' }, 'cat app.log | grep ERROR').win);
  assert.match(judge(s, 'grep ERROR app.log', { output: 'text' }, 'grep INFO app.log').reason, /missing a line/);
  assert.ok(judge(s, 'systemctl status httpd', { output: 'query', codes: [0, 3] }, 'systemctl is-active httpd').win);
  assert.match(judge(s, 'chmod 755 deploy.sh', { output: 'none' }, 'chmod 744 deploy.sh').reason, /mode 755 \(rwxr-xr-x\), but it has 744/);
  assert.match(judge(s, 'sudo systemctl start httpd', { output: 'none' }, 'true').reason, /httpd should be active/);
  assert.match(judge(s, 'sudo dnf install -y nginx', { output: 'none' }, 'true').reason, /nginx should be installed/);
});

test('typing feedback: pipes, sudo, patterns, units', () => {
  const s = sh();
  assert.ok(tokenHit(s, ['grep', 'wc'], 'grep'));
  assert.ok(tokenHit(s, ['grep', 'wc'], 'grep ERROR'));
  assert.ok(tokenHit(s, ['grep', 'wc'], 'grep ERROR app.log | wc'));
  assert.ok(tokenHit(s, ['grep', 'wc'], 'grep ERROR app.log | wc -l'));
  assert.ok(tokenHit(s, ['sudo', 'systemctl'], 'sudo'));
  assert.ok(tokenHit(s, ['sudo', 'systemctl'], 'sudo systemctl'));
  assert.ok(tokenHit(s, ['sudo', 'systemctl'], 'sudo systemctl start'));
  assert.ok(tokenHit(s, ['sudo', 'systemctl'], 'sudo systemctl start httpd'));
  assert.ok(!tokenHit(s, ['sudo', 'systemctl'], 'sudo systemctl start nosuch'));
  assert.ok(tokenHit(s, ['chmod'], 'chmod u+x'));
  assert.ok(tokenHit(s, ['grep'], 'grep ERROR app.log > out.txt'));
});
