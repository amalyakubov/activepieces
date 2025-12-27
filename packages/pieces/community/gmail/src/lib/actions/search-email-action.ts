import { createAction, Property } from '@activepieces/pieces-framework';
import { GmailRequests } from '../common/data';
import { GmailLabel } from '../common/models';
import { GmailProps } from '../common/props';
import { gmailAuth } from '../../';

export const gmailSearchMail = createAction({
  auth: gmailAuth,
  name: 'gmail_search_mail',
  description: 'Find emails in your Gmail account using filters or search query',
  displayName: 'Find Email',
  props: {
    search_query: Property.ShortText({
      displayName: 'Search Query',
      description:
        'Free-form Gmail search query (e.g., "has:attachment larger:5M", "is:unread", "newer_than:2d"). This is combined with the filters below.',
      required: false,
    }),
    subject: GmailProps.subject,
    from: GmailProps.from,
    to: GmailProps.to,
    label: GmailProps.label,
    category: GmailProps.category,
    max_results: Property.Number({
      displayName: 'Max Results',
      description: 'Maximum number of emails to return (default: 10)',
      required: false,
      defaultValue: 10,
    }),
  },
  run: async ({
    auth,
    propsValue: { from, to, subject, label, category, search_query, max_results },
  }) =>
    await GmailRequests.searchMail({
      access_token: auth.access_token,
      from: from as string,
      to: to as string,
      subject: subject as string,
      label: label as GmailLabel,
      category: category as string,
      search_query: search_query as string,
      max_results: max_results as number,
    }),
});
