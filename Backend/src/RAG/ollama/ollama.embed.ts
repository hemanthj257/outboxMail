const OLLAMA_URL: string = 'http://localhost:11434/api/embeddings'

export async function getEmbeddings(text: string): Promise<number[]> {
    const response = await fetch(OLLAMA_URL, {
        method : 'POST',
        headers : { 'Content-Type' : 'application/json'},
        body : JSON.stringify({
            model : 'nomic-embed-text:v1.5',
            prompt : text
        })
    })

    if(!response.ok) {
        throw new Error(`Ollama failed to embed : ${await response.text()}`)
    }
    const data = await response.json()
    return data.embedding
}