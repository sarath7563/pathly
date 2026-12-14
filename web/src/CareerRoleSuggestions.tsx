import { useEffect, useState } from 'react';
import { api } from './api';

type RoleItem = { title: string; category: string; aliases?: string[] };
let cachedRoles: RoleItem[] | null = null;

export default function CareerRoleSuggestions() {
  const [roles, setRoles] = useState<RoleItem[]>(cachedRoles ?? []);
  useEffect(() => {
    if (cachedRoles) return;
    let active = true;
    api<{ roles: RoleItem[] }>('/career/roles')
      .then((result) => { cachedRoles = result.roles; if (active) setRoles(result.roles); })
      .catch(() => { /* Free-text role entry remains available if suggestions cannot load. */ });
    return () => { active = false; };
  }, []);
  return <datalist id="pathly-it-role-suggestions">{roles.map((role) => <option key={role.title} value={role.title}>{role.category}</option>)}</datalist>;
}
