export type Role = "USER" | "MANAGER" | "ADMIN";

export function getAuth(): { loggedIn: boolean; role: Role } {
  return {
    loggedIn: localStorage.getItem('sm_loggedIn') === 'true',
    role: (localStorage.getItem('sm_role') as Role) || 'USER',
  };
}

export function setAuth(role: Role): void {
  localStorage.setItem('sm_loggedIn', 'true');
  localStorage.setItem('sm_role', role);
}

export function clearAuth(): void {
  localStorage.removeItem('sm_loggedIn');
  localStorage.removeItem('sm_role');
}

export function getDark(): boolean {
  return localStorage.getItem('sm_dark') === 'true';
}

export function setDark(val: boolean): void {
  localStorage.setItem('sm_dark', String(val));
}
