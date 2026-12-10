import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ROLES } from '../../constants/roles.js';
import { CompanyPicker } from '../../features/companies/components/CompanyPicker.jsx';
import { useCompany } from '../../features/companies/companies.hooks.js';
import { ContactsList } from '../../features/contacts/components/ContactsList.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';

export default function ContactsPage() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams();
  // The URL only holds the id; the name for the filter chip comes from the company itself.
  const filterCompany = useCompany(params.companyId);
  const selected = params.companyId
    ? {
        _id: params.companyId,
        name: filterCompany.isError ? 'Unknown company' : (filterCompany.data?.name ?? 'Loading…'),
      }
    : null;

  return (
    <>
      <PageHeader
        title="Contacts"
        description={
          user.role === ROLES.SALES_REP
            ? 'People at the companies assigned to you.'
            : 'Decision-makers and influencers at your target accounts.'
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex w-full flex-col gap-1 text-xs font-medium text-slate-600 sm:w-72">
          <label htmlFor="contacts-company-filter">Company</label>
          <CompanyPicker
            id="contacts-company-filter"
            value={selected}
            onChange={(company) => setParams({ companyId: company?._id })}
            placeholder="All companies — type to filter"
          />
        </div>
        {params.companyId && (
          <Button variant="ghost" size="sm" onClick={() => setParams({ companyId: '' })}>
            Show all companies
          </Button>
        )}
      </div>
      <ContactsList params={params} setParams={setParams} />
    </>
  );
}
