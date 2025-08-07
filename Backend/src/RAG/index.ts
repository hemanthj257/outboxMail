import path from 'path';
import fs from 'fs/promises'
import {RecursiveCharacterTextSplitter} from 'langchain/text_splitter'
import { getEmbeddings } from './ollama/ollama.embed';
import { es8Client } from './elastic/es8.elastic.client';
import { createIndex } from './elastic/es8.elastic.index';

const FILE_PATH = path.join(__dirname, 'data', 'data.json')
// console.log(FILE_PATH)
const INDEX_NAME: string = 'mailbox-rag'
const OLLAMA_URL: string = 'http://localhost:11434'

interface TrainingPair {
    email : string;
    reply : string
}

async function main() {
    await createIndex(INDEX_NAME)

    const fileContent = await fs.readFile(FILE_PATH, 'utf-8')
    const jsonData = JSON.parse(fileContent)
    // console.log("parsed json", jsonData)

    const trainingData: TrainingPair[] = jsonData
    console.log(`found ${trainingData.length} pairs to train`)

    for( const pair of trainingData){
        try{
            console.log(`embedding emails : ${pair.email.substring(0,50)}...`)
            const vector = await getEmbeddings(pair.email)

            await es8Client.index({
                index : INDEX_NAME,
                document : {
                    email_vector : vector,
                    email_text : pair.email,
                    reply_text : pair.reply,
                }
            })

            console.log('index success')

        } catch(err) {
            console.error('failed to index', err)
        }
    }

    console.log('___________________finished indexing all the training data___________________')
}

main().catch(console.error)