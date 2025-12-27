import { createAction, Property } from '@activepieces/pieces-framework';
import { gmailAuth } from '../../';
import { google } from 'googleapis';
import { OAuth2Client } from 'googleapis-common';

export const gmailCreateLabelAction = createAction({
  auth: gmailAuth,
  name: 'gmail_create_label',
  description: 'Create a new user label in Gmail',
  displayName: 'Create Label',
  props: {
    name: Property.ShortText({
      displayName: 'Label Name',
      description: 'The name of the new label. Use "/" for nested labels (e.g., "Parent/Child")',
      required: true,
    }),
    label_list_visibility: Property.StaticDropdown({
      displayName: 'Label List Visibility',
      description: 'The visibility of the label in the label list',
      required: false,
      defaultValue: 'labelShow',
      options: {
        disabled: false,
        options: [
          { label: 'Show', value: 'labelShow' },
          { label: 'Show if Unread', value: 'labelShowIfUnread' },
          { label: 'Hide', value: 'labelHide' },
        ],
      },
    }),
    message_list_visibility: Property.StaticDropdown({
      displayName: 'Message List Visibility',
      description: 'The visibility of messages with this label in the message list',
      required: false,
      defaultValue: 'show',
      options: {
        disabled: false,
        options: [
          { label: 'Show', value: 'show' },
          { label: 'Hide', value: 'hide' },
        ],
      },
    }),
    background_color: Property.ShortText({
      displayName: 'Background Color',
      description: 'The background color as hex code (e.g., #16a765)',
      required: false,
    }),
    text_color: Property.ShortText({
      displayName: 'Text Color',
      description: 'The text color as hex code (e.g., #ffffff)',
      required: false,
    }),
  },
  async run(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    const requestBody: {
      name: string;
      labelListVisibility?: string;
      messageListVisibility?: string;
      color?: {
        backgroundColor?: string;
        textColor?: string;
      };
    } = {
      name: context.propsValue.name,
    };

    if (context.propsValue.label_list_visibility) {
      requestBody.labelListVisibility = context.propsValue.label_list_visibility;
    }

    if (context.propsValue.message_list_visibility) {
      requestBody.messageListVisibility = context.propsValue.message_list_visibility;
    }

    if (context.propsValue.background_color || context.propsValue.text_color) {
      requestBody.color = {};
      if (context.propsValue.background_color) {
        requestBody.color.backgroundColor = context.propsValue.background_color;
      }
      if (context.propsValue.text_color) {
        requestBody.color.textColor = context.propsValue.text_color;
      }
    }

    const response = await gmail.users.labels.create({
      userId: 'me',
      requestBody,
    });

    return response.data;
  },
});
