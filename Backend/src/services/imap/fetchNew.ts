import { ImapFlow } from "imapflow";
import axios from 'axios';
import { Emaildata, extractor } from "./dataUtils";
import { esClient } from "../elasticSearch/elastic.client";
import { pushEmailToClients } from "../../sockets/server";
import { htmlToText } from "html-to-text";
import { simpleParser } from 'mailparser';
import { createClientWithOAuth } from "./client";
import { getRefreshToken } from "../../utils/tokenStorage";
import { classifyEmails } from "../../classifier/classifier";

const monitoringClients: Record<string, ImapFlow> = {};
export const monitoringStatus: Record<string, boolean> = {};
const reconnecting: Record<string, boolean> = {};

export const monitoringMode = async (user: string, folder = 'INBOX'): Promise<Emaildata[]> => {
  let newEmail: Emaildata[] = [];

  if (monitoringStatus[user]) {
    console.log(`[${user}] already monitoring.`);
    return newEmail;
  }

  const refreshToken = await getRefreshToken(user);
  if (!refreshToken) {
    throw new Error(`NO refresh token found for ${user}. Re-authenticate.`);
  }

  const client = await createClientWithOAuth(user);
  await client.connect();
  await client.mailboxOpen(folder);

  monitoringClients[user] = client;

  let curr = (await client.status(folder, { messages: true })).messages || 0;

  client.on('exists', async (data) => {
    const updatecurr = data.count;
    const newRange = `${curr + 1}:${updatecurr}`;

    if (data.count > curr) {
      console.log(`[${user}] New email found. Count: ${data.count}`);

      for await (const msg of client.fetch(newRange, {
        uid: true,
        envelope: true,
        source: true,
        size: true,
        labels: true,
        flags: true
      })) {
        const raw = await msg.source?.toString();
        const parsed = raw ? await simpleParser(raw) : undefined;

        const cleanText = parsed?.html
          ? htmlToText(parsed.html, {
              wordwrap: 130,
              selectors: [
                { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
                { selector: 'img', format: 'skip' }
              ]
            })
          : undefined;

        const subject = msg.envelope?.subject || '';
        const plainText = cleanText ?? parsed?.text ?? '';
        const label = await classifyEmails(subject, plainText);

        const email: Emaildata = {
          uid: msg.uid,
          account: user,
          date: msg.envelope?.date,
          subject,
          from: extractor(msg.envelope?.from),
          to: extractor(msg.envelope?.to),
          cc: extractor(msg.envelope?.cc),
          bcc: extractor(msg.envelope?.bcc),
          body: {
            text: plainText,
            html: parsed?.html || undefined
          },
          label,
          size: msg.size
        };

        // 1️⃣ Push via WebSocket
        pushEmailToClients({
          ...email,
          account: user,
          folder
        });

        // 2️⃣ Webhook if Interested
        if (label.trim().toLowerCase() === 'interested') {
          axios
            .post('https://webhook.site/5935ee91-09c9-4d6c-8fba-8fe4086f7b1c', {
              subject,
              date: msg.envelope?.date,
              from: msg.envelope?.from,
              to: msg.envelope?.to,
              cc: msg.envelope?.cc,
              bcc: msg.envelope?.bcc,
              body: plainText,
              label
            })
            .then((res) => console.log('webhook sent', res.status))
            .catch((err) =>
              console.error('failed to send webhook........ERROR:', err)
            );
        }

        // 3️⃣ Index to Elasticsearch
        await esClient.index({
          index: 'emails',
          id: `${user}:${folder}:${email.uid}`,
          document: {
            uid: email.uid,
            subject: email.subject,
            account: user,
            folder,
            from_name: email.from?.[0]?.name,
            from_address: email.from?.[0]?.address,
            body_text: email.body?.text,
            date: email.date,
            label: email.label
          }
        });

        newEmail.push(email);
      }

      curr = updatecurr;
    }
  });

  client.on('error', async (err: Error & { code?: string }) => {
    console.error(`[${user}] IMAP error:`, err);
    monitoringStatus[user] = false;

    if (
      (err.code === 'ETIMEOUT' || err.code === 'ECONNRESET') &&
      !reconnecting[user]
    ) {
      reconnecting[user] = true;
      console.log(`[${user}] Attempting reconnect after socket error...`);

      // Clean up existing client
      if (monitoringClients[user]) {
        try {
          await monitoringClients[user].logout();
        } catch (e) {
          console.warn(`[${user}] Error during logout:`, e);
        }
        delete monitoringClients[user];
      }

      setTimeout(async () => {
        try {
          await monitoringMode(user);
        } catch (e) {
          console.error(`[${user}] reconnection failed`);
        } finally {
          reconnecting[user] = false;
        }
      }, 5000);
    }
  });

  client.on('close', () => {
    console.log(`[${user}] IMAP connection closed`);
    monitoringStatus[user] = false;
    delete monitoringClients[user];
  });

  // ✅ Set as active monitor ONLY after success
  monitoringStatus[user] = true;
  console.log(`[${user}] Monitoring started.`);

  // 🔁 Keep Alive
  const keepAlive = async () => {
    while (monitoringStatus[user] && client) {
      try {
        if (client.enabled && client.authenticated) {
          await client.noop();
        }
      } catch (err) {
        console.error(`[${user}] keepAlive error:`, err);
      }
      await new Promise((r) => setTimeout(r, 60000));
    }
  };

  keepAlive();

  return newEmail;
};
