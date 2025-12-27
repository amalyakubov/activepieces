import {
  createTrigger,
  TriggerStrategy,
} from '@activepieces/pieces-framework';
import { gmailAuth } from '../../';
import { google } from 'googleapis';
import { OAuth2Client } from 'googleapis-common';

export const gmailNewLabelCreatedTrigger = createTrigger({
  auth: gmailAuth,
  name: 'gmail_new_label_created',
  displayName: 'New Label',
  description: 'Triggers when a new label is created in Gmail',
  props: {},
  sampleData: {
    id: 'Label_123',
    name: 'My New Label',
    type: 'user',
    messageListVisibility: 'show',
    labelListVisibility: 'labelShow',
  },
  type: TriggerStrategy.POLLING,
  async onEnable(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    const labelsResponse = await gmail.users.labels.list({
      userId: 'me',
    });

    const labelIds = (labelsResponse.data.labels || [])
      .filter((label) => label.type === 'user')
      .map((label) => label.id);

    await context.store.put('knownLabels', labelIds);
  },
  async onDisable(context) {
    await context.store.delete('knownLabels');
  },
  async run(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    const knownLabels = (await context.store.get<string[]>('knownLabels')) ?? [];

    const labelsResponse = await gmail.users.labels.list({
      userId: 'me',
    });

    const currentLabels = (labelsResponse.data.labels || []).filter(
      (label) => label.type === 'user'
    );

    const newLabels = currentLabels.filter(
      (label) => !knownLabels.includes(label.id!)
    );

    // Update known labels
    const currentLabelIds = currentLabels.map((label) => label.id);
    await context.store.put('knownLabels', currentLabelIds);

    // Fetch full details for new labels
    const results = [];
    for (const label of newLabels) {
      const labelDetails = await gmail.users.labels.get({
        userId: 'me',
        id: label.id!,
      });
      results.push(labelDetails.data);
    }

    return results;
  },
  async test(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    const labelsResponse = await gmail.users.labels.list({
      userId: 'me',
    });

    const userLabels = (labelsResponse.data.labels || []).filter(
      (label) => label.type === 'user'
    );

    // Return up to 5 user labels for testing
    const results = [];
    for (const label of userLabels.slice(0, 5)) {
      const labelDetails = await gmail.users.labels.get({
        userId: 'me',
        id: label.id!,
      });
      results.push(labelDetails.data);
    }

    return results;
  },
});
