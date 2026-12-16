declare module 'virtual:operator-glb' {
  const base64: string;
  export default base64;
}
declare module '*.svg?logo' {
  const uri: string;
  export default uri;
}
declare module '*.otf?font' {
  const uri: string;
  export default uri;
}
/** `redhat` (official logo, Red Hat fonts) or `open` (neither), fixed at build time. */
declare const __EDITION__: 'redhat' | 'open';
