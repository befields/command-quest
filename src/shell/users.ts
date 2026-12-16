// The users and groups of the pretend machine (what /etc/passwd and /etc/group would list).

export interface User { uid: number; group: string; groups: string[]; home: string }
export const USERS: Record<string, User> = {
  root: { uid: 0, group: 'root', groups: ['root'], home: '/root' },
  op: { uid: 1000, group: 'op', groups: ['op', 'wheel'], home: '/home/op' },
  deploy: { uid: 1001, group: 'deploy', groups: ['deploy'], home: '/home/deploy' },
  web: { uid: 1002, group: 'web', groups: ['web'], home: '/home/web' },
  apache: { uid: 48, group: 'apache', groups: ['apache'], home: '/usr/share/httpd' },
  nginx: { uid: 990, group: 'nginx', groups: ['nginx'], home: '/var/lib/nginx' },
  nobody: { uid: 65534, group: 'nobody', groups: ['nobody'], home: '/' },
};
export const GROUPS: Record<string, number> = { root: 0, wheel: 10, op: 1000, deploy: 1001, web: 1002, apache: 48, nginx: 990, nobody: 65534, staff: 50 };

