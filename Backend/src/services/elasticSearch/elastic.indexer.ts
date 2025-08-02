import { esClient } from './elastic.client';
import { Emaildata } from '../imap/dataUtils';

export async function indexEmailToES(email: Emaildata & { folder: string }, account: string) {
  const documentId = `${account}:${email.folder}:${email.uid}`;

  try {
    // 🔍 Check if document already exists in Elasticsearch
    const exists = await esClient.exists({
      index: 'emails',
      id: documentId
    });

    if (exists) {
      console.log(`⚠️ Skipping already indexed email ${email.uid} for ${account}`);
      return; 
    }

    const document = {
      account: account.toLowerCase(), // ENSURE LOWERCASE
      folder: email.folder,
      uid: email.uid,
      date: email.date,
      subject: email.subject || '',
      from_name: email.from?.[0]?.name || '',
      from_address: email.from?.[0]?.address || '',
      body_text: email.body?.text || '',
      body_html: email.body?.html || '',
      label: email.label || '',
      size: email.size || 0,
      indexed_at: new Date().toISOString()
    };

    await esClient.index({
      index: 'emails',
      id: documentId,
      document
    });

    console.log(`✅ Indexed email ${email.uid} for ${account}`);
  } catch (error) {
    console.error(`❌ Error indexing email ${email.uid}:`, error);
    throw error;
  }
}
