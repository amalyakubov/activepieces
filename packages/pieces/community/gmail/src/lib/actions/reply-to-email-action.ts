import { ApFile, createAction, Property } from '@activepieces/pieces-framework';
import mime from 'mime-types';
import MailComposer from 'nodemailer/lib/mail-composer';
import Mail, { Attachment } from 'nodemailer/lib/mailer';
import { gmailAuth } from '../../';
import { google } from 'googleapis';
import { OAuth2Client } from 'googleapis-common';

export const gmailReplyToEmailAction = createAction({
  auth: gmailAuth,
  name: 'gmail_reply_to_email',
  description: 'Reply to an email within an existing thread, maintaining context',
  displayName: 'Reply to Email',
  props: {
    message_id: Property.ShortText({
      displayName: 'Message ID',
      description: 'The ID of the message to reply to',
      required: true,
    }),
    body_type: Property.StaticDropdown({
      displayName: 'Body Type',
      required: true,
      defaultValue: 'plain_text',
      options: {
        disabled: false,
        options: [
          { label: 'Plain Text', value: 'plain_text' },
          { label: 'HTML', value: 'html' },
        ],
      },
    }),
    body: Property.LongText({
      displayName: 'Reply Body',
      description: 'The content of your reply',
      required: true,
    }),
    cc: Property.Array({
      displayName: 'CC Email',
      description: 'Additional recipients to CC',
      required: false,
    }),
    bcc: Property.Array({
      displayName: 'BCC Email',
      description: 'Additional recipients to BCC',
      required: false,
    }),
    reply_all: Property.Checkbox({
      displayName: 'Reply All',
      description: 'Reply to all recipients of the original email',
      required: false,
      defaultValue: false,
    }),
    attachments: Property.Array({
      displayName: 'Attachments',
      required: false,
      properties: {
        file: Property.File({
          displayName: 'File',
          description: 'File to attach to the reply',
          required: true,
        }),
        name: Property.ShortText({
          displayName: 'Attachment Name',
          description: 'Optional custom name for the attachment',
          required: false,
        }),
      },
    }),
  },
  async run(context) {
    const authClient = new OAuth2Client();
    authClient.setCredentials(context.auth);
    const gmail = google.gmail({ version: 'v1', auth: authClient });

    // Get the original message
    const originalMessage = await gmail.users.messages.get({
      userId: 'me',
      id: context.propsValue.message_id,
      format: 'full',
    });

    const headers = originalMessage.data.payload?.headers || [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    const originalFrom = getHeader('From');
    const originalTo = getHeader('To');
    const originalCc = getHeader('Cc');
    const originalSubject = getHeader('Subject');
    const originalMessageId = getHeader('Message-ID');
    const threadId = originalMessage.data.threadId;

    // Get current user's email
    const userInfo = await google.oauth2({ version: 'v2', auth: authClient }).userinfo.get();
    const currentUserEmail = userInfo.data.email || '';

    // Determine recipients
    let toRecipients: string[] = [];
    if (context.propsValue.reply_all) {
      // Reply all: include original sender and all To/Cc recipients except current user
      const allRecipients = [originalFrom, originalTo, originalCc]
        .filter(Boolean)
        .join(', ')
        .split(',')
        .map((email) => email.trim())
        .filter((email) => email && !email.toLowerCase().includes(currentUserEmail.toLowerCase()));
      toRecipients = [...new Set(allRecipients)];
    } else {
      // Simple reply: only to the original sender
      toRecipients = [originalFrom];
    }

    // Build subject with Re: prefix if not already present
    const replySubject = originalSubject.toLowerCase().startsWith('re:')
      ? originalSubject
      : `Re: ${originalSubject}`;

    const subjectBase64 = Buffer.from(replySubject).toString('base64');
    const attachments = context.propsValue.attachments as {
      file: ApFile;
      name: string | undefined;
    }[];
    const cc = context.propsValue.cc?.filter((email) => email !== '') || [];
    const bcc = context.propsValue.bcc?.filter((email) => email !== '') || [];

    const mailOptions: Mail.Options = {
      to: toRecipients.join(', '),
      cc: cc.length > 0 ? cc.join(', ') : undefined,
      bcc: bcc.length > 0 ? bcc.join(', ') : undefined,
      subject: `=?UTF-8?B?${subjectBase64}?=`,
      from: currentUserEmail,
      text: context.propsValue.body_type === 'plain_text' ? context.propsValue.body : undefined,
      html: context.propsValue.body_type === 'html' ? context.propsValue.body : undefined,
      headers: [
        { key: 'References', value: originalMessageId },
        { key: 'In-Reply-To', value: originalMessageId },
      ],
      attachments: [],
    };

    if (attachments && attachments.length > 0) {
      const attachmentOptions: Attachment[] = attachments.map(({ file, name }) => {
        const lookupResult = mime.lookup(file.extension ? file.extension : '');
        return {
          filename: name ?? file.filename,
          content: file?.base64,
          contentType: lookupResult ? lookupResult : undefined,
          encoding: 'base64',
        };
      });
      mailOptions.attachments = attachmentOptions;
    }

    const mail: any = new MailComposer(mailOptions).compile();
    mail.keepBcc = true;
    const mailBody = await mail.build();

    const encodedPayload = Buffer.from(mailBody)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        threadId,
        raw: encodedPayload,
      },
    });

    return {
      ...response.data,
      originalMessageId: context.propsValue.message_id,
      repliedTo: toRecipients,
      subject: replySubject,
    };
  },
});
