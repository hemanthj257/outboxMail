import { performance } from "perf_hooks";

export async function classifyEmails(subject: string, body: string): Promise<string> {
    const startTime = performance.now() 

    const prompt = `
        You are a professional email assistant trained to categorize incoming emails based on the sender’s intent and context. Analyze the content of the email carefully — think about the tone, timing, and any implicit meaning.

        Given an email, classify it into one of the following categories:

        1. Interested - The sender shows clear interest in your proposal, product, or collaboration.
        2. Meeting Booked - A time or meeting is confirmed, or a calendar invite is mentioned.
        3. Not Interested - The sender declines politely or says they are not pursuing it.
        4. Spam - Unsolicited or mass-marketed content, phishing, or irrelevant offers.
        5. Out of Office - The sender is away, auto-reply, or explicitly says they’ll respond later.

        only give one of the keyword
        for example, if its 'interested', give the output as interested.
        don't give any explaination
        Examples:
        ---
        Subject: Proposal for Marketing Services  
        Body: Hi, thanks for reaching out. We’re not looking for services currently.  
        Label: Not Interested

        Subject: Let’s connect this week  
        Body: Thursday 3PM works. Sent a calendar invite.  
        Label: Meeting Booked

        Subject: Partnership Opportunity  
        Body: I’m swamped, let’s revisit later this quarter.  
        Label: Out of Office

        Subject: Web Hosting Deals  
        Body: 80% off for limited time. Upgrade now!  
        Label: Spam

        Subject: Away from office  
        Body: I’ll return on August 5th. Contact my assistant meanwhile.  
        Label: Out of Office

        ---
        Now classify this email:

        Subject: ${subject}  
        Body: ${body}  
        Label:
        `

    const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: 'llama3.2:latest',
            prompt,
            stream : false
        }),
    });

    const endTime = performance.now()
    const timeTaken = endTime - startTime

    if(!response.ok){
        const err = await response.text()
        throw new Error(`ollama error : ${err}`)
    }

    const data = await response.json()
    console.log(`Time taken : ${timeTaken.toFixed(2)} ms`)
    return data.response.trim();
}
    