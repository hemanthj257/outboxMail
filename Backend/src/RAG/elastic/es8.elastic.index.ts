import { es8Client } from "./es8.elastic.client";

export const createIndex = async (INDEX_NAME: string) => {
    const indexExists = await es8Client.indices.exists( {index : INDEX_NAME} )
    if(indexExists){
        console.log(`index ${INDEX_NAME} already exists. skipping creation`)
        return
    }

    console.log('creating new index')
    await es8Client.indices.create({
        index : INDEX_NAME,
        mappings : {
            properties : {
                email_vector : {
                    type : 'dense_vector',
                    dims : 768,
                    index : true,
                    similarity : 'cosine'
                },
                email_text : {
                    type : 'text'
                },
                reply_text : {
                    type : 'text'
                }
            }
        }
    })

    console.log('created new index successfully')
}