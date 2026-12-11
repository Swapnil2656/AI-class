import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canAssignTasks } from '../../constants/tasks.js';
import { ROLES } from '../../constants/roles.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useUsers } from '../users/users.hooks.js';
import * as tasksApi from './tasks.api.js';

const tasksKey = ['tasks'];

export function useTasks(params) {
  return useQuery({
    queryKey: [...tasksKey, 'list', params],
    queryFn: () => tasksApi.listTasks(params),
    placeholderData: keepPreviousData,
  });
}

function useTasksMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey }),
  });
}

export const useCreateTask = () => useTasksMutation((body) => tasksApi.createTask(body));
export const useUpdateTask = () =>
  useTasksMutation(({ id, ...body }) => tasksApi.updateTask(id, body));
export const useDeleteTask = () => useTasksMutation((id) => tasksApi.deleteTask(id));

/**
 * People the user may assign tasks to: an Admin every active user, a Sales Manager themselves
 * and their team (GET /users returns only the team to a manager); null for everyone else, whose
 * tasks are always their own.
 */
export function useTaskAssignees() {
  const { user } = useAuth();
  const canAssign = canAssignTasks(user.role);
  const isManager = user.role === ROLES.SALES_MANAGER;
  const query = useUsers(
    { isActive: 'true', limit: 100, ...(isManager && { role: ROLES.SALES_REP }) },
    { enabled: canAssign },
  );
  if (!canAssign) return null;
  const people = query.data?.items ?? [];
  return isManager ? [user, ...people.filter((p) => p._id !== user._id)] : people;
}
