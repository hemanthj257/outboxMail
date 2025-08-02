import { ImapFlow } from "imapflow";
import { Emaildata } from "./EmailData";
import { createClientWithOAuth } from "./client";
import { getRefreshToken } from "../../utils/tokenStorage";

let isMonitoring: boolean = false;
let monitoringClient: ImapFlow | null = null;

export const monitoringMode = async (user: string, folder = 'INBOX'): Promise<Emaildata[]> => {
    let newEmail: Emaildata[] = [] //reusing the interface
    
    const refreshToken = getRefreshToken(user)
    if(!refreshToken){
        throw new Error(`NO refresh token found for ${user}. re-authenticate`)
    }

    if(isMonitoring){
        console.log(user," already Running")
        return newEmail
    }
    
    monitoringClient = await createClientWithOAuth(user);

    try {
        await monitoringClient.connect();
        await monitoringClient.mailboxOpen('INBOX')

        isMonitoring = true;
        console.log("EMAIL MONITORING STARTED")

        let curr: number = 0;
        let updatecurr: number = 0;
        let newRange: string = ''; 

        const mailBoxInfo = await monitoringClient.status('INBOX', {messages : true})
        curr = mailBoxInfo.messages || 0;

        monitoringClient.on('exists', async (data) => {
            if (data.count > curr) console.log("new email found. Total message count : ", data.count)
            newRange = `${curr+1}:${data.count}`;
            updatecurr = data.count;

            if (!monitoringClient) return;
        
            for await ( let msg of monitoringClient.fetch(newRange, {
                uid : true,
                envelope : true
            })) {
                newEmail.push({
                    uid : msg.uid,
                    subject : msg.envelope?.subject,
                    date : msg.envelope?.date
                }) 
            }
     curr = updatecurr;
    })
    // Handle connection error
    monitoringClient.on('error', (error) => {
        console.error("connetion error : ", error)
        isMonitoring = false
    })

    monitoringClient.on('close', () => {
        console.log("connection closed")
        isMonitoring = false
    })

    // keep conncection alive
    const keepAlive = async() => {
        while(isMonitoring && monitoringClient){
            try{
                if(monitoringClient.enabled){
                    await monitoringClient.noop(); //connection alive
                }
            } catch (err) {
                console.error("failed to keep it alive : ", err)
            }

            // giving some time gap before next keepAlive initiates
            await new Promise(resolve => setTimeout(resolve, 60000)); // 1 min gap
        }
    }

    keepAlive();
 
    } catch(err){
        console.error("monitoring error : ", err);
        isMonitoring = false;
        throw err;
    }

  return newEmail;
}

export const stopMonitoring = async (): Promise<void> => {
    if (monitoringClient && isMonitoring) {
        try {
            await monitoringClient.logout();
            console.log("Monitoring stopped and client logged out.");
        } catch (err) {
            console.error("Error during logout:", err);
        }
    }
    isMonitoring = false;
    monitoringClient = null;
};



..fetch new promises

const fetchPromises = accounts.map(async (account) => {
        const { email } = account;
        try {
            console.log("fetching history for email:", email);
            const oldEmails = await fetchHistory(email);

            console.log("monitoring new emails for", email);
            const newEmails = await monitoringMode(email);

            return { email, emails: [...oldEmails, ...newEmails], error: null };
        } catch (err) {
            console.error(`Error fetching for ${email}`, err);
            return {
                email,
                emails: [],
                error: (err as Error).message
            };
        }
    });

    const results = await Promise.allSettled(fetchPromises);

    for (const result of results) {
        if (result.status === 'fulfilled') {
            const { email, emails, error } = result.value;
            if (error) {
                console.warn(`account ${email} has errors: ${error}`);
            }
            allEmails.push(...emails);
        } else {
            console.error("unexpected rejection in Promise.allSettled:", result.reason);
        }
    }