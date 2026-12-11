import { canAssignLeads } from '../../constants/leads.js';
import { ROLES } from '../../constants/roles.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useUsers } from '../users/users.hooks.js';

/** Assignable reps for Admins (every active rep) and Sales Managers (their team); null for reps. */
export function useAssignableReps() {
  const { user } = useAuth();
  const canAssign = canAssignLeads(user.role);
  const query = useUsers(
    { role: ROLES.SALES_REP, isActive: 'true', limit: 100 },
    { enabled: canAssign },
  );
  return canAssign ? (query.data?.items ?? []) : null;
}
