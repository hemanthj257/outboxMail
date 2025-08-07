import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { saveRefreshToken } from "../utils/tokenStorage";
import dotenv from 'dotenv'
dotenv.config()

let GP = passport

GP.use(new GoogleStrategy({
    clientID : process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    callbackURL: process.env.GOOGLE_REDIRECT_URL,
    passReqToCallback: true
},async( req, accessToken, refreshToken, profile, done) => {
    try {
        const email = profile.emails?.[0]?.value;
        if(!email){
            console.error('Google profile missing email', profile)
            return done (new Error('No email found'), false)
        }

        console.log('OAuth for:', email)
        console.log('Name:', profile.displayName)

        if(refreshToken){
            await saveRefreshToken(email, refreshToken, profile.displayName, profile.id)
            console.log('Refresh token saved to MongoDB')
        } else {
            console.log("No refresh token received")
        }

        return done(null, {
            id: profile.id, 
            email, 
            name: profile.displayName
        })
    } catch(err) {
        console.error('OAuth error:', err)
        return done( err as Error, false)
    }   
}))

GP.serializeUser( (user: any, done) => {
    done(null, user.email)
})

GP.deserializeUser( async(email: string, done) => {
    const user = {id: email, email : email}
    done(null, user)
})

export default GP