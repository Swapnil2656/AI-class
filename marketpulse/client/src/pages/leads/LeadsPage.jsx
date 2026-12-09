import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ROLES } from '../../constants/roles.js';
import { LeadsList } from '../../features/leads/components/LeadsList.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';

const DESCRIPTIONS = {
  [ROLES.SALES_REP]: 'Leads assigned to you. Keep their status, value and follow-up dates current.',
  [ROLES.SALES_MANAGER]: 'Your team’s leads and unassigned leads waiting for an owner.',
  [ROLES.ADMIN]: 'Every lead in the pipeline.',
};

export default function LeadsPage() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams();
  return (
    <>
      <PageHeader
        title={user.role === ROLES.SALES_REP ? 'My leads' : 'Leads'}
        description={DESCRIPTIONS[user.role]}
      />
      <LeadsList params={params} setParams={setParams} />
    </>
  );
}
