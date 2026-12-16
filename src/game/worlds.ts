// The worlds of Command Quest: one place per skill. World 1 is built; the rest are the plan.
export const WORLDS = [
  { n: 1, name: 'Shell Street', skill: 'files and folders: pwd, ls, cd, cat, cp, mv, mkdir, rm', built: true },
  { n: 2, name: 'Pipe Works', skill: 'pipes and text: |, grep, head, sort, wc', built: false },
  { n: 3, name: 'Permission Peak', skill: 'permissions: chmod, chown, sudo', built: false },
  { n: 4, name: "Seeker's Woods", skill: 'finding things: find, grep -r', built: false },
  { n: 5, name: 'Service Harbor', skill: 'services and packages: systemctl, dnf', built: false },
] as const;
