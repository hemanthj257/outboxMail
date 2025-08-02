import { esClient } from "../services/elasticSearch/elastic.client";

export const getIndexedUIDs = async (
  account: string,
  folder: string,
  uids: number[]
): Promise<Set<number>> => {
  const mustQueries = uids.map((uid) => ({
    bool: {
      must: [
        { term: { account: account.toLowerCase() } },
        { term: { folder } },
        { term: { uid } }
      ]
    }
  }));

  const response = await esClient.search({
    index: 'emails',
    size: 1000,
    query: {
      bool: {
        should: mustQueries
      }
    },
    _source: ['uid']
  });

  const hits = response.hits.hits;
  const existingUIDs = new Set<number>();

  for (const hit of hits) {
    const uid = (hit._source as any)?.uid;
    if (typeof uid === 'number') existingUIDs.add(uid);
  }

  return existingUIDs;
};