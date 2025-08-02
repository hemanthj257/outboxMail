import {Router, Request, Response} from 'express';
import { esClient } from '../services/elasticSearch/elastic.client';

const searchRouter = Router();

searchRouter.get('/emails', async (req : Request, res : Response) => {
    const {q, folder, account, page=1, size=10} = req.query

    const must : any[] = []

    if(q){
        must.push({
            multi_match : {
                query : String(q),
                fields : ['subject' , 'from_name', 'from_address', 'body_text'],
                fuzziness : 1
            }
        })
    }

    if(folder){
        must.push({
            term : {['folder.keyword'] : folder}
        })
    }

    if(account){
        must.push({
            term : { ['account.keyword']: account }
        })
    }

    const from = (Number(page)-1) * Number(size)

    try{
        const result = await esClient.search({
            index : "emails",
            from,
            size : Number(size),
            sort : [{
                date : {
                    order : 'desc'
                }
            }],
            query : {
                bool : { must }
            }
        })

        //collect the hits
        const hits = result.hits.hits.map((hit: any) => ({
            id : hit._id,
            ...hit._source
        }))

        res.json({
            total : result.hits.total,
            results : hits
        })
    } catch (err) {
        console.error("Search error :", err)
        res.status(500).json({
            message : "search failed"
        })
    }
})

export default searchRouter;