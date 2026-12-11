/** Criteria in a few words, e.g. "Jewellery · India · Medium, Large · intent ≥ 60". */
export function describeTarget(campaign) {
  const parts = [
    campaign.targetIndustries?.join(', '),
    campaign.targetLocations?.join(', '),
    campaign.targetSizes?.join(', '),
    campaign.minIntentScore > 0 && `intent ≥ ${campaign.minIntentScore}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'All companies';
}
