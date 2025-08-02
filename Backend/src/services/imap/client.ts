import {ImapFlow} from 'imapflow'
import { google } from 'googleapis'
import { getRefreshToken } from '../../utils/tokenStorage'
import dotenv from 'dotenv'

dotenv.config()

const getUserAccessToken = async (userEmail : string): Promise<string> => {
    const refreshToken = await getRefreshToken(userEmail) // NOW ASYNC
    if(!refreshToken){
        throw new Error(`NO refresh token found for ${userEmail}. Please re-authenticate.`)
    }

    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URL,
    )

    oauth2Client.setCredentials({refresh_token : refreshToken})

    try{
        const { credentials } = await oauth2Client.refreshAccessToken()
        return credentials.access_token!
    } catch(err: any){
        console.error(`Failed to refresh token for ${userEmail}:`, err.message)
        throw new Error(`Failed to refresh access token: ${err.message}`)
    }
}

export const createClientWithOAuth = async (userEmail: string) => {
    const accessToken = await getUserAccessToken(userEmail);
    
    return new ImapFlow({
        host: 'imap.gmail.com',
        port: 993,
        secure: true,
        auth: {
            user: userEmail,
            accessToken,
        },
        logger: false
    });
};