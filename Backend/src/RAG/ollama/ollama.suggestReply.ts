    import { esClient } from "../../services/elasticSearch/elastic.client";
    import { getEmbeddings } from "./ollama.embed";
    import { Ollama } from '@langchain/ollama'

    export const suggestReply = async(emailBody: string): Promise<string> => {
        const emailVector = await getEmbeddings(emailBody)

        const searchResults = await esClient.search({
            index : 'mailbox-rag',
            knn: {
                field : 'email_vector',
                query_vector : emailVector,
                k : 2,
                num_candidates: 10
            },
            _source: ['email_text', 'reply_text']
        })

        const retrievedExample = searchResults.hits.hits.map( hit =>
            hit._score as unknown as {email_text: string, reply_text: string})

        if (retrievedExample.length === 0) {
        return "I couldn't find a similar enough past email to suggest a reply.";
        }

        const prompt = `
        You are an AI assistant for a venture capital firm. Your task is to help draft a reply to an incoming email.
        
        INCOMING EMAIL:
        ---
        ${emailBody}
        ---
        
        For context, here is a similar email we received in the past and the successful reply we sent:
        
        PAST SIMILAR EMAIL:
        ---
        ${retrievedExample[0].email_text}
        ---
        OUR SUCCESSFUL REPLY TO IT:
        ---
        ${retrievedExample[0].reply_text}
        ---

        Based on the past example, please draft a professional, concise reply for the NEW incoming email.
        Just give only the reply...you don't try to explain or tell anything...just the REPLY
        
        Suggested Reply:
    `;

    const llm = new Ollama({
        model : 'llama3.2:latest',
        baseUrl : 'http://localhost:11434',
        headers : {
            'Content-Type' : 'application/json'
        }
    })
    
    const start = performance.now()
    const answer = await llm.invoke(prompt)
    const timeTaken = performance.now() - start

    // ?console.log("FINAL ANSWER : _________________")
    console.log(`time taken to suggest reply : ${timeTaken} ms`)
    return answer
    }