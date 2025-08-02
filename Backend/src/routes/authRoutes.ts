import {Router, Request, Response, NextFunction} from 'express';
import passport from 'passport';
import dotenv from 'dotenv'

const authRouter = Router();
const FRONTEND_URL = process.env.FRONTEND_URL

authRouter.get('/login', passport.authenticate( 'google', {
    scope : [
  'https://mail.google.com/',
  'openid',
  'email',
  'profile'
],
    prompt : 'consent',
    accessType: 'offline'
}
))

authRouter.get('/callback', passport.authenticate('google', {
    failureRedirect : '/auth/failure',}),
    async (req : Request, res : Response) => {
        const user = req.user as any;
        res.redirect(`${FRONTEND_URL}/dashboard`)
    }
);

authRouter.get('/user', (req: Request, res: Response) => {
    if (req.isAuthenticated()) {
        res.json({
            user: req.user,
            authenticated: true
        });
    } else {
        res.status(401).json({
            authenticated: false
        });
    }
});

// UPDATED TO USE ASYNC MONGODB CALLS
authRouter.get('/accounts/count', async (req: Request, res: Response) => {
    try {
        const { readAccounts } = await import('../utils/tokenStorage');
        const { esClient } = await import('../services/elasticSearch/elastic.client');
        const accounts = await readAccounts(); // NOW ASYNC
        
        // Get email count for each account from Elasticsearch
        const accountsWithCounts = await Promise.all(
            accounts.map(async (acc) => {
                try {
                    const response = await esClient.search({
                        index: 'emails',
                        size: 0,
                        query: {
                            match: { account: acc.email }
                        }
                    });
                    
                    const total = typeof response.hits.total === 'number' 
                        ? response.hits.total 
                        : response.hits.total?.value || 0;
                        
                    return {
                        email: acc.email,
                        name: acc.name,
                        emailCount: total,
                        createdAt: acc.createdAt
                    };
                } catch (error) {
                    return {
                        email: acc.email,
                        name: acc.name,
                        emailCount: 0,
                        createdAt: acc.createdAt
                    };
                }
            })
        );
        
        res.json({
            count: accounts.length,
            accounts: accountsWithCounts
        });
    } catch (error) {
        console.error('❌ Error getting accounts:', error);
        res.status(500).json({ error: 'Failed to get accounts' });
    }
});

authRouter.get('/failure', (req: Request, res: Response) => {
    console.log('Authentication failed');
    console.log('Query params:', req.query);
    res.json({
        message: 'Authentication failed',
        error: req.query.error || 'Unknown error',
        errorDescription: req.query.error_description || 'No description'
    });
});

authRouter.get('/success', (req : Request, res: Response) => {
    if(req.user) {
        res.json({
            message : 'Auth sucess for email :',
            user : req.user
        })
    } else {
        res.status(401).json({
            message : "not authenticated"
        })
    }
})


export default authRouter;