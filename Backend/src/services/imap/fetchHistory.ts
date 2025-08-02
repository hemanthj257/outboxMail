import { Emaildata, extractor } from './dataUtils';
import axios from 'axios';
import { simpleParser } from "mailparser";
import { htmlToText } from 'html-to-text';
import { createClientWithOAuth } from "./client";
import { getRefreshToken } from "../../utils/tokenStorage";
import { classifyEmails } from '../../classifier/classifier';
import { esClient } from '../elasticSearch/elastic.client';

async function isEmailIndexed(account: string, folder: string, uid: number): Promise<boolean> {
    const docId = `${account}:${folder}:${uid}`;
    try {
        const exists = await esClient.exists({
            index: 'emails',
            id: docId
        });
        return !!exists;
    } catch (err) {
        console.error(`❌ Error checking index for ${docId}:`, err);
        return false;
    }
}

export const fetchHistory = async (user: string, folder = 'INBOX'): Promise<Emaildata[]> => {
    let emails: Emaildata[] = [];

    const refreshToken = getRefreshToken(user);
    if (!refreshToken) throw new Error(`NO refresh token found for ${user}. Re-authenticate.`);

    const client = await createClientWithOAuth(user);
    await client.connect();
    console.log("✅ IMAP Connected");

    const lock = await client.getMailboxLock(folder);
    try {
        const since = new Date();
        since.setDate(since.getDate() - 30);

        const uids = await client.search({ since });

        if (!Array.isArray(uids) || !uids.length) {
            console.log("📭 No emails found in the last 30 days");
            return emails;
        }

        console.log(`🆕 ${uids.length} recent emails to check for ${user}`);

        for await (let msg of client.fetch(uids, {
            uid: true,
            envelope: true,
            source: true,
            size: true,
            labels: true,
            flags: true
        })) {
            const alreadyIndexed = await isEmailIndexed(user, folder, msg.uid);
            if (alreadyIndexed) {
                console.warn(`⚠️ Skipping already indexed email ${msg.uid} for ${user}`);
                continue;
            }

            const raw = await msg.source?.toString();
            const parsed = raw ? await simpleParser(raw) : undefined;

            const cleanText = parsed?.html ? htmlToText(parsed.html, {
                wordwrap: 130,
                selectors: [
                    { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
                    { selector: 'img', format: 'skip' }
                ]
            }) : undefined;

            const subject = msg.envelope?.subject || " ";
            const plaintext = cleanText ?? parsed?.text ?? " ";

            const start = performance.now();
            const labels = await classifyEmails(subject, plaintext);
            const timeTaken = performance.now() - start;
            console.log(`🧠 Classification time: ${timeTaken.toFixed(2)} ms`);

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
                    text: plaintext,
                    html: parsed?.html || undefined
                },
                label: labels,
                size: msg.size
            };

            emails.push(email);

            if (labels.trim().toLowerCase() === 'interested') {
                axios.post('https://webhook.site/5935ee91-09c9-4d6c-8fba-8fe4086f7b1c', {
                    subject,
                    account: user,
                    date: msg.envelope?.date,
                    from: msg.envelope?.from,
                    to: msg.envelope?.to,
                    cc: msg.envelope?.cc,
                    bcc: msg.envelope?.bcc,
                    body: plaintext,
                    label: labels,
                })
                    .then(res => console.log("📨 Webhook sent", res.status))
                    .catch(err => console.log(`❌ Webhook failed: ${err}`));
            }
        }

        console.log(`📥 Total fetched: ${emails.length} from ${user}`);
    } catch (err) {
        console.error("⛔ Fetch error:", err);
    } finally {
        lock.release();
        await client.logout();
    }

    return emails;
};
