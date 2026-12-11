import {
  CLIENT_EVENT_TYPES,
  EVENT_TYPE_VALUES,
  EVENT_TYPES,
  LEAD_STATUSES,
  SCORE_WEIGHTS,
} from '../../src/utils/constants.js';

describe('constants', () => {
  it('has a score weight for every event type, matching Spec Module 5', () => {
    expect(Object.keys(SCORE_WEIGHTS).sort()).toEqual([...EVENT_TYPE_VALUES].sort());
    expect(SCORE_WEIGHTS).toEqual({
      homepage_visit: 5,
      product_page_visit: 10,
      pricing_page_visit: 20,
      brochure_download: 15,
      contact_form_submission: 30,
      repeat_visit: 10,
      page_view: 0,
    });
  });

  it('never lets the tracker send repeat_visit', () => {
    expect(CLIENT_EVENT_TYPES).not.toContain(EVENT_TYPES.REPEAT_VISIT);
    expect(CLIENT_EVENT_TYPES).toHaveLength(EVENT_TYPE_VALUES.length - 1);
  });

  it('has the seven lead stages in pipeline order', () => {
    expect(LEAD_STATUSES).toEqual([
      'New',
      'Contacted',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Converted',
      'Lost',
    ]);
  });
});
