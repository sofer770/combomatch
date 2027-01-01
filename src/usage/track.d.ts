export interface SignedUser { sub: string; name: string; email: string; pic: string; at: number }
export const CV: {
  CFG: { GOOGLE_CLIENT_ID: string; STATS_URL: string; LOGIN: string };
  st: { get<T>(k: string, d?: T): T; set(k: string, v: unknown): void; del(k: string): void };
  signInOn(): boolean;
  gateOn(): boolean;
  needLogin(): boolean;
  user(): SignedUser | null;
  isAdminDevice(): boolean;
  setAdminDevice(on: boolean): void;
  log(type: string, a?: string, b?: string, c?: string): void;
  rememberSource(): void;
  visit(): void;
  installed(): void;
  act(name: string): void;
  logout(): void;
};
