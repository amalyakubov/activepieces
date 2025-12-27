import { createAction, Property } from '@activepieces/pieces-framework';
import { gmailAuth } from '../../';
import { google } from 'googleapis';
import { OAuth2Client } from 'googleapis-common';

export const gmailDeleteEmailAction = createAction({
  auth: gmailAuth,
  name: 'gmail_delete_email',
  description: 'Move an email to Trash',
  displayName: 'Delete Email',
  props: {
    message_id: Property.ShortText({
      displayName: 'Message ID',
      description: 'The ID of the email message to delete',
      required: true,
    }),
    permanent: Property.Checkbox({
      displayName: 'Permanent Delete',
      description: 'If checked, permanently deletes the email instead of moving to Trash. This cannot be undone!',
      required: false,
      defaultValue: false,
    }),
  },
  async run(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    if (context.propsValue.permanent) {
      // Permanently delete the message
      await gmail.users.messages.delete({
        userId: 'me',
        id: context.propsValue.message_id,
      });

      return {
        messageId: context.propsValue.message_id,
        deleted: true,
        permanent: true,
      };
    } else {
      // Move to trash
      const response = await gmail.users.messages.trash({
        userId: 'me',
        id: context.propsValue.message_id,
      });

      return {
        ...response.data,
        deleted: true,
        permanent: false,
        movedToTrash: true,
      };
    }
  },
});
